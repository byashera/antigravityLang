using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;

internal sealed class InstallerWindow : Form
{
    private const int WindowWidth = 740;
    private const int ContentHeight = 313;
    private const int ClosedHeight = 381;
    private const int OpenHeight = 610;
    private const uint DwmBorderColor = 34;
    private const uint DwmCaptionColor = 35;
    private const uint DwmTextColor = 36;
    private const uint GetClientAreaAnimation = 0x1042;
    private const double StatusDuration = 160;
    private const double CheckDuration = 145;
    private const double SecondCheckDelay = 70;

    private static readonly Color Background = Color.FromArgb(33, 40, 53);
    private static readonly Color Surface = Color.FromArgb(45, 54, 72);
    private static readonly Color Footer = Color.FromArgb(34, 41, 54);
    private static readonly Color Border = Color.FromArgb(64, 76, 96);
    private static readonly Color ConsoleBackground = Color.FromArgb(20, 24, 33);
    private static readonly Color Ink = Color.FromArgb(244, 247, 253);
    private static readonly Color Muted = Color.FromArgb(183, 194, 213);
    private static readonly Color Accent = Color.FromArgb(11, 87, 224);
    private static readonly Color AccentInk = Color.FromArgb(255, 255, 255);
    private static readonly Color Success = Color.FromArgb(135, 225, 180);
    private static readonly Color Warning = Color.FromArgb(248, 192, 130);

    private readonly Label status;
    private readonly Label details;
    private readonly Label version;
    private readonly Label languageCount;
    private readonly Func<SetupAction, Action<string>, int> setupRunner;
    private readonly StatusIndicator stateMarker;
    private readonly Label compatibility;
    private readonly StatusIndicator archiveMarker;
    private readonly Label archiveStatus;
    private readonly Button check;
    private readonly Button install;
    private readonly InstallerButton revealOutput;
    private readonly ListBox operationLog;
    private readonly Panel console;
    private readonly Bitmap branding;
    private readonly Timer transitionTimer = new Timer { Interval = 15 };
    private readonly Stopwatch outputClock = new Stopwatch();
    private readonly Stopwatch statusClock = new Stopwatch();
    private readonly GlassSurface bodySurface = new GlassSurface(Background, Color.FromArgb(27, 32, 44));
    private Color statusColor = Ink;
    private bool drawingChecks;
    private SetupAction availableAction;
    private bool busy;
    private bool completed;
    private bool outputOpen;
    private int outputFromHeight;
    private int outputToHeight;
    private int outputFromTop;
    private int outputToTop;
    private int outputFrameMargin;


    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr window, uint attribute, ref int value, int size);

    [DllImport("user32.dll", EntryPoint = "SystemParametersInfoW")]
    private static extern bool SystemParametersInfo(uint action, uint parameter, out int value, uint flags);

    private static bool MotionEnabled()
    {
        int enabled;
        return SystemParametersInfo(GetClientAreaAnimation, 0, out enabled, 0)
            ? enabled != 0
            : SystemInformation.IsMenuAnimationEnabled;
    }

    internal InstallerWindow() : this(Installer.RunSetup) { }

    internal InstallerWindow(Func<SetupAction, Action<string>, int> runSetup)
    {
        setupRunner = runSetup;
        Text = "Language Setup";
        Font = new Font("Segoe UI", 10F);
        AutoScaleDimensions = new SizeF(96, 96);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(WindowWidth, ClosedHeight);
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        BackColor = Background;
        ForeColor = Ink;
        MaximizeBox = false;

        using (Stream iconData = Assembly.GetExecutingAssembly().GetManifestResourceStream("branding.ico"))
        using (var icon = new Icon(iconData, 48, 48)) Icon = (Icon)icon.Clone();
        using (Stream imageData = Assembly.GetExecutingAssembly().GetManifestResourceStream("branding.png"))
        using (var image = new Bitmap(imageData)) branding = new Bitmap(image);

        var summary = new GlassPanel() { Bounds = new Rectangle(0, 0, 219, ContentHeight), BackColor = Surface };
        summary.Controls.Add(new PictureBox
        {
            Image = branding, SizeMode = PictureBoxSizeMode.Zoom, Bounds = new Rectangle(31, 47, 51, 51),
            AccessibleName = "AntigravityLang"
        });
        summary.Controls.Add(TextLabel("Available", 12F, Muted, false, 29, 118, 170, 24));
        languageCount = TextLabel("30", 41F, Ink, true, 25, 134, 165, 76);
        summary.Controls.Add(languageCount);
        summary.Controls.Add(TextLabel("interface languages", 12F, Muted, false, 29, 210, 186, 30));
        summary.Controls.Add(new Panel { Bounds = new Rectangle(32, 246, 159, 1), BackColor = Border });
        version = TextLabel("Antigravity  —", 11.5F, Muted, false, 29, 259, 183, 29);
        summary.Controls.Add(version);
        Controls.Add(summary);

        Controls.Add(new Panel { Bounds = new Rectangle(219, 0, 1, ContentHeight), BackColor = Border });
        status = TextLabel("Checking compatibility", 22F, Ink, true, 249, 43, 468, 49);
        details = TextLabel("Looking for your Antigravity installation.", 12F, Muted, false, 251, 91, 456, 57);
        stateMarker = new StatusIndicator { Bounds = new Rectangle(256, 149, 25, 25) };
        compatibility = TextLabel("Checking installed version", 12.5F, Ink, false, 297, 148, 410, 32);
        archiveMarker = new StatusIndicator { Bounds = new Rectangle(256, 193, 25, 25) };
        archiveStatus = TextLabel("Waiting for archive check", 12.5F, Ink, false, 297, 192, 410, 32);
        Controls.AddRange(new Control[] {status, details, stateMarker, compatibility, archiveMarker, archiveStatus});
        var footer = new Panel
        {
            Bounds = new Rectangle(0, ContentHeight, WindowWidth, ClosedHeight - ContentHeight),
            BackColor = Footer
        };
        footer.Controls.Add(new Panel { Bounds = new Rectangle(0, 0, WindowWidth, 1), BackColor = Border });
        Controls.Add(footer);
        var captionDivider = new Panel { Bounds = new Rectangle(0, 0, WindowWidth, 1), BackColor = Border };
        Controls.Add(captionDivider);
        captionDivider.BringToFront();

        check = ActionButton("Check again", new Rectangle(456, 16, 126, 35), false);
        install = ActionButton("Install patch", new Rectangle(595, 16, 133, 35), true);
        check.Click += async delegate { await RunOperation(SetupAction.Inspect); };
        install.Click += async delegate
        {
            if (completed) Close();
            else if (availableAction != SetupAction.Inspect) await RunOperation(availableAction);
        };
        footer.Controls.Add(check);
        footer.Controls.Add(install);
        AcceptButton = install;

        revealOutput = ActionButton("Setup log", new Rectangle(20, 16, 146, 35), false);
        revealOutput.Name = "setupLogToggle";
        revealOutput.IsDisclosure = true;
        revealOutput.AccessibleDescription = "Shows or hides installation details.";
        revealOutput.Click += delegate { SetOutputVisible(!outputOpen); };
        footer.Controls.Add(revealOutput);

        console = new Panel
        {
            Bounds = new Rectangle(24, ClosedHeight + 2, 690, 182),
            BackColor = Border,
            Padding = new Padding(1),
            Visible = false
        };
        operationLog = new ListBox
        {
            BackColor = ConsoleBackground,
            ForeColor = Ink,
            BorderStyle = BorderStyle.None,
            Dock = DockStyle.Fill,
            DrawMode = DrawMode.OwnerDrawFixed,
            Font = new Font("Consolas", 9.5F),
            IntegralHeight = false,
            ItemHeight = 22,
            HorizontalScrollbar = true,
            SelectionMode = SelectionMode.MultiExtended,
            AccessibleName = "Setup output"
        };
        operationLog.DrawItem += DrawOutputLine;
        operationLog.KeyDown += delegate(object sender, KeyEventArgs e)
        {
            if (e.Control && e.KeyCode == Keys.C && operationLog.SelectedItems.Count > 0)
            {
                try { Clipboard.SetText(string.Join(Environment.NewLine, operationLog.SelectedItems.Cast<string>())); }
                catch (ExternalException) { }
                e.SuppressKeyPress = true;
            }
        };
        console.Controls.Add(operationLog);
        Controls.Add(console);
        transitionTimer.Tick += AnimateTransitions;
        SetBusy();
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        int enabled = 1;
        DwmSetWindowAttribute(Handle, 20, ref enabled, sizeof(int));
        int round = 2;
        DwmSetWindowAttribute(Handle, 33, ref round, sizeof(int));
        ApplyFrameColor(DwmBorderColor, Border);
        ApplyFrameColor(DwmCaptionColor, Background);
        ApplyFrameColor(DwmTextColor, Ink);
    }

    private void ApplyFrameColor(uint attribute, Color color)
    {
        int colorRef = ColorTranslator.ToWin32(color);
        DwmSetWindowAttribute(Handle, attribute, ref colorRef, sizeof(int));
    }

    protected override void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        operationLog.ItemHeight = Math.Max(22, operationLog.Font.Height + 8);
    }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        await RunOperation(SetupAction.Inspect);
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (busy && e.CloseReason == CloseReason.UserClosing) e.Cancel = true;
        base.OnFormClosing(e);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            branding.Dispose();
            Icon.Dispose();
            transitionTimer.Dispose();
            bodySurface.Dispose();
        }
        base.Dispose(disposing);
    }

    private async Task RunOperation(SetupAction action)
    {
        if (completed) return;
        bool inspecting = action == SetupAction.Inspect;
        bool removing = action == SetupAction.Remove;
        SetBusy();
        operationLog.Items.Clear();
        operationLog.HorizontalExtent = 0;
        if (!inspecting) SetOutputVisible(true);
        stateMarker.SetState(IndicatorState.Pending);
        archiveMarker.SetState(IndicatorState.Pending);
        compatibility.Text = inspecting ? "Checking installed version" : "Compatible version";
        archiveStatus.Text = "Verifying archive…";
        status.Text = inspecting ? "Checking compatibility" : removing ? "Restoring original interface" : "Installing language patch";
        details.Text = inspecting ? "Verifying the installed version and archive."
            : removing ? "Restoring Antigravity from the verified backup."
            : "Preparing a backup and applying the language patch.";
        AnimateStatus(Ink);
        if (inspecting)
        {
            availableAction = SetupAction.Inspect;
            install.Text = "Install patch";
            version.Text = "Antigravity  —";
        }

        var lines = new List<string>();
        IProgress<string> reporter = new Progress<string>(line =>
        {
            string installed = StatusValue(line, "Desktop");
            if (installed != null)
            {
                version.Text = "Antigravity " + installed;
                languageCount.Text = installed == "2.43.0" ? "30" :
                    installed.StartsWith("2.36.", StringComparison.Ordinal) || installed.StartsWith("2.37.", StringComparison.Ordinal) ? "15" : "22";
            }
            AppendOutput(line);
        });

        try
        {
            int exitCode = await Task.Run(() => setupRunner(action, line =>
            {
                lock (lines) lines.Add(line);
                reporter.Report(line);
            }));
            string error = lines.Select(line => StatusValue(line, "Stopped")).LastOrDefault(value => value != null);
            string expected = inspecting ? "Ready" : "Complete";
            if (exitCode != 0 || !lines.Any(line => StatusValue(line, expected) != null))
            {
                ShowStopped(error ?? "Setup stopped unexpectedly. Check again to retry.");
                return;
            }

            compatibility.Text = "Compatible version";
            archiveStatus.Text = "Original archive verified";
            if (inspecting)
            {
                string mode = lines.Select(line => StatusValue(line, "Mode")).LastOrDefault(value => value != null);
                if (mode != "Install" && mode != "Remove")
                {
                    ShowStopped("The installed archive could not be identified.");
                    return;
                }
                availableAction = mode == "Remove" ? SetupAction.Remove : SetupAction.Install;
                bool installed = availableAction == SetupAction.Remove;
                status.Text = installed ? "Patch installed" : "Ready to install";
                details.Text = installed
                    ? "A verified backup is available for restoring the original interface."
                    : "Your original files will be backed up.";
                AnimateStatus(Ink, true);
                install.Text = installed ? "Remove patch" : "Install patch";
                install.BackColor = installed ? Warning : Accent;
                install.FlatAppearance.MouseOverBackColor = installed
                    ? Color.FromArgb(255, 218, 172)
                    : Color.FromArgb(42, 111, 238);
                install.Enabled = true;
                return;
            }

            status.Text = removing ? "Patch removed" : "Patch installed";
            details.Text = removing ? "Open Antigravity to use its original interface."
                : "Open Antigravity and choose your language under Settings → General.";
            AnimateStatus(Success, true);
            completed = true;
            install.Text = "Close";
            install.BackColor = Accent;
            install.FlatAppearance.MouseOverBackColor = Color.FromArgb(42, 111, 238);
            install.Enabled = true;
        }
        catch (Exception error)
        {
            AppendOutput("Stopped      " + error.Message);
            ShowStopped(error.Message);
        }
        finally
        {
            busy = false;
            check.Enabled = !completed;
        }
    }

    private void AppendOutput(string line)
    {
        string message = line.Trim();
        if (message.Length == 0 || message.StartsWith("---", StringComparison.Ordinal) ||
            message == "ANTIGRAVITY LOCALIZATION" || message == "y") return;

        string row = DateTime.Now.ToString("HH:mm:ss", CultureInfo.InvariantCulture) + "  " + message;
        operationLog.Items.Add(row);
        operationLog.HorizontalExtent = Math.Max(operationLog.HorizontalExtent,
            TextRenderer.MeasureText(row, operationLog.Font).Width + 28);
        if (console.Visible && operationLog.SelectedIndices.Count == 0) ScrollOutput();
    }

    private void DrawOutputLine(object sender, DrawItemEventArgs e)
    {
        bool selected = (e.State & DrawItemState.Selected) != 0;
        using (var fill = new SolidBrush(selected ? Surface : ConsoleBackground)) e.Graphics.FillRectangle(fill, e.Bounds);
        if (e.Index < 0) return;
        var row = (string)operationLog.Items[e.Index];
        string message = row.Substring(10);
        Color color = StatusValue(message, "Stopped") != null ? Warning
            : StatusValue(message, "Complete") != null || StatusValue(message, "Ready") != null ? Success : Ink;
        var flags = TextFormatFlags.NoPadding | TextFormatFlags.NoPrefix | TextFormatFlags.SingleLine;
        var textPoint = new Point(e.Bounds.Left + 12, e.Bounds.Top + (e.Bounds.Height - operationLog.Font.Height) / 2);
        TextRenderer.DrawText(e.Graphics, row.Substring(0, 8), operationLog.Font, textPoint, Muted, flags);
        textPoint.X += TextRenderer.MeasureText("88:88:88  ", operationLog.Font,
            Size.Empty, flags).Width;
        TextRenderer.DrawText(e.Graphics, message, operationLog.Font, textPoint, color, flags);
        if ((e.State & DrawItemState.Focus) != 0) e.DrawFocusRectangle();
    }

    private void ScrollOutput()
    {
        if (operationLog.Items.Count == 0) return;

        int index = Math.Max(0, operationLog.Items.Count
            - Math.Max(1, operationLog.ClientSize.Height / operationLog.ItemHeight));
        if (operationLog.TopIndex != index) operationLog.TopIndex = index;
    }

    private void SetOutputVisible(bool show)
    {
        outputOpen = show;
        float scale = ClientSize.Width / (float)WindowWidth;
        revealOutput.Expanded = show;
        revealOutput.Invalidate();
        var area = Screen.FromControl(this).WorkingArea;
        outputFromHeight = ClientSize.Height;
        outputFromTop = Top;
        outputFrameMargin = Height - ClientSize.Height;
        outputToHeight = Math.Min((int)Math.Round((show ? OpenHeight : ClosedHeight) * scale),
            area.Height - outputFrameMargin);
        outputToTop = Math.Max(area.Top, Math.Min(Top, area.Bottom - outputToHeight - outputFrameMargin));
        if (show)
        {
            // Size the native list once; the window clips it as the lower edge moves.
            int padding = (int)Math.Round(24 * scale);
            console.Height = Math.Max(1, outputToHeight - console.Top - padding);
            console.Visible = true;
            if (operationLog.SelectedIndices.Count == 0) ScrollOutput();
        }
        if (!MotionEnabled() || outputFromHeight == outputToHeight)
        {
            FinishOutputTransition();
            return;
        }
        outputClock.Restart();
        transitionTimer.Start();
    }

    private void AnimateTransitions(object sender, EventArgs e)
    {
        if (outputClock.IsRunning)
        {
            double elapsed = Math.Min(1, outputClock.Elapsed.TotalMilliseconds / (outputOpen ? 180.0 : 155.0));
            double eased = 1 - (1 - elapsed) * (1 - elapsed);
            SetOutputBounds(outputFromHeight + (int)Math.Round((outputToHeight - outputFromHeight) * eased),
                outputFromTop + (int)Math.Round((outputToTop - outputFromTop) * eased));
            if (elapsed >= 1) FinishOutputTransition();
        }

        if (statusClock.IsRunning)
        {
            double milliseconds = statusClock.Elapsed.TotalMilliseconds;
            double elapsed = Math.Min(1, milliseconds / StatusDuration);
            ApplyStatusTone(1 - (1 - elapsed) * (1 - elapsed));
            if (drawingChecks)
            {
                stateMarker.SetCheckProgress(Math.Min(1, milliseconds / CheckDuration));
                archiveMarker.SetCheckProgress(Math.Max(0, Math.Min(1, (milliseconds - SecondCheckDelay) / CheckDuration)));
            }

            double duration = drawingChecks ? Math.Max(StatusDuration, CheckDuration + SecondCheckDelay) : StatusDuration;
            if (milliseconds >= duration) statusClock.Stop();
        }

        if (!outputClock.IsRunning && !statusClock.IsRunning) transitionTimer.Stop();
    }

    private void FinishOutputTransition()
    {
        outputClock.Stop();
        SetOutputBounds(outputToHeight, outputToTop);
        console.Visible = outputOpen;
    }

    private void SetOutputBounds(int clientHeight, int top)
    {
        int height = clientHeight + outputFrameMargin;
        if (height == Height && top == Top) return;

        int oldHeight = ClientSize.Height;
        SetBounds(0, top, 0, height, BoundsSpecified.Y | BoundsSpecified.Height);
        int newHeight = ClientSize.Height;
        if (newHeight > oldHeight)
            Invalidate(new Rectangle(0, oldHeight, ClientSize.Width, newHeight - oldHeight));
    }

    private void AnimateStatus(Color color, bool verified = false)
    {
        statusColor = color;
        bool motion = MotionEnabled();
        drawingChecks = verified && motion;
        if (verified)
        {
            double progress = drawingChecks ? 0 : 1;
            stateMarker.SetState(IndicatorState.Verified, progress);
            archiveMarker.SetState(IndicatorState.Verified, progress);
        }

        if (!motion)
        {
            statusClock.Stop();
            ApplyStatusTone(1);
            return;
        }

        ApplyStatusTone(0);
        statusClock.Restart();
        transitionTimer.Start();
    }

    private void ApplyStatusTone(double progress)
    {
        double amount = 0.75 + progress * 0.25;
        status.ForeColor = Blend(Background, statusColor, amount);
        details.ForeColor = Blend(Background, Muted, amount);
    }

    private void ShowStopped(string error)
    {
        bool isRunning = error.StartsWith("Antigravity is running.", StringComparison.Ordinal);
        status.Text = isRunning ? "Antigravity is open" : "Setup stopped";
        stateMarker.SetState(IndicatorState.Warning);
        archiveMarker.SetState(IndicatorState.Warning);
        compatibility.Text = "Compatibility check incomplete";
        archiveStatus.Text = "Check the setup log for details";
        details.Text = isRunning ? "Quit Antigravity from the system tray, then select Check again." : error;
        AnimateStatus(Warning);
    }

    private void SetBusy()
    {
        busy = true;
        check.Enabled = false;
        install.Enabled = false;
    }

    private static string StatusValue(string line, string label)
    {
        line = line.TrimStart();
        return line.StartsWith(label + " ", StringComparison.Ordinal)
            ? line.Substring(label.Length).Trim()
            : null;
    }

    private static Label TextLabel(string text, float size, Color color, bool bold, int x, int y, int width, int height)
    {
        return new Label
        {
            Text = text,
            Font = new Font("Segoe UI", size, bold ? FontStyle.Bold : FontStyle.Regular),
            ForeColor = color,
            BackColor = Color.Transparent,
            Bounds = new Rectangle(x, y, width, height),
            AutoEllipsis = true,
            UseMnemonic = false
        };
    }

    private static InstallerButton ActionButton(string text, Rectangle bounds, bool primary)
    {
        var button = new InstallerButton
        {
            Text = text,
            Font = new Font("Segoe UI", 11.5F),
            Bounds = bounds,
            FlatStyle = FlatStyle.Flat,
            Cursor = Cursors.Hand,
            BackColor = primary ? Accent : Color.FromArgb(56, 63, 80),
            ForeColor = primary ? AccentInk : Ink,
            UseVisualStyleBackColor = false
        };
        button.FlatAppearance.BorderColor = primary ? Color.FromArgb(23, 105, 237) : Color.FromArgb(117, 126, 142);
        button.FlatAppearance.MouseOverBackColor = primary ? Color.FromArgb(42, 111, 238) : Color.FromArgb(68, 77, 96);
        button.EnabledChanged += delegate
        {
            button.ForeColor = button.Enabled && primary ? (button.BackColor == Warning ? Background : AccentInk) : button.Enabled ? Ink : Muted;
            button.FlatAppearance.BorderColor = !button.Enabled ? Border
                : !primary ? Color.FromArgb(117, 126, 142)
                : button.BackColor == Warning ? Warning : Color.FromArgb(23, 105, 237);
            button.Cursor = button.Enabled ? Cursors.Hand : Cursors.Default;
        };
        return button;
    }

    private static GraphicsPath Outline(int width, int height, int radius)
    {
        var path = new GraphicsPath();
        int diameter = radius * 2;
        path.AddArc(0, 0, diameter, diameter, 180, 90);
        path.AddArc(width - diameter, 0, diameter, diameter, 270, 90);
        path.AddArc(width - diameter, height - diameter, diameter, diameter, 0, 90);
        path.AddArc(0, height - diameter, diameter, diameter, 90, 90);
        path.CloseFigure();
        return path;
    }

    private enum IndicatorState { Pending, Verified, Warning }

    private sealed class StatusIndicator : Control
    {
        private static readonly Color VerifiedFill = Color.FromArgb(61, 151, 42);
        private IndicatorState state;
        private double checkProgress = 1;

        internal StatusIndicator()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint |
                ControlStyles.OptimizedDoubleBuffer | ControlStyles.SupportsTransparentBackColor, true);
            BackColor = Color.Transparent;
            TabStop = false;
        }

        internal void SetState(IndicatorState value, double progress = 1)
        {
            state = value;
            checkProgress = progress;
            Invalidate();
        }

        internal void SetCheckProgress(double progress)
        {
            if (checkProgress == progress) return;
            checkProgress = progress;
            Invalidate();
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            float size = Math.Min(ClientSize.Width, ClientSize.Height);
            float x = (ClientSize.Width - size) / 2;
            float y = (ClientSize.Height - size) / 2;
            Color fillColor = state == IndicatorState.Verified ? VerifiedFill
                : state == IndicatorState.Warning ? Warning : Border;
            var disc = new RectangleF(x + 1, y + 1, size - 2, size - 2);
            Color shadow = state == IndicatorState.Verified ? Color.FromArgb(47, 127, 27) : fillColor;
            double green = Math.Min(1, checkProgress * 2);
            using (var fill = new LinearGradientBrush(disc, Blend(Border, fillColor, green),
                Blend(Border, shadow, green), 60F))
                e.Graphics.FillEllipse(fill, disc);

            if (state == IndicatorState.Verified)
            {
                if (checkProgress > 0) DrawCheck(e.Graphics, x, y, size);
                return;
            }

            if (state == IndicatorState.Warning)
            {
                using (var pen = new Pen(Background, size * 0.08F))
                    e.Graphics.DrawLine(pen, x + size * 0.5F, y + size * 0.28F, x + size * 0.5F, y + size * 0.53F);
            }
            using (var dot = new SolidBrush(state == IndicatorState.Warning ? Background : Muted))
            {
                float centerY = state == IndicatorState.Warning ? 0.68F : 0.5F;
                e.Graphics.FillEllipse(dot, x + size * 0.45F, y + size * (centerY - 0.05F), size * 0.1F, size * 0.1F);
            }
        }

        private void DrawCheck(Graphics graphics, float x, float y, float size)
        {
            const double ShortStrokeShare = 0.34;
            var start = new PointF(x + size * 0.29F, y + size * 0.51F);
            var bend = new PointF(x + size * 0.44F, y + size * 0.65F);
            var finish = new PointF(x + size * 0.72F, y + size * 0.36F);

            using (var pen = new Pen(AccentInk, size * 0.095F))
            {
                pen.StartCap = pen.EndCap = LineCap.Round;
                pen.LineJoin = LineJoin.Round;
                if (checkProgress < ShortStrokeShare)
                    graphics.DrawLine(pen, start, Interpolate(start, bend, checkProgress / ShortStrokeShare));
                else
                    graphics.DrawLines(pen, new[] { start, bend,
                        Interpolate(bend, finish, (checkProgress - ShortStrokeShare) / (1 - ShortStrokeShare)) });
            }
        }

        private static PointF Interpolate(PointF from, PointF to, double progress)
        {
            return new PointF(from.X + (to.X - from.X) * (float)progress, from.Y + (to.Y - from.Y) * (float)progress);
        }
    }

    protected override void OnPaintBackground(PaintEventArgs e)
    {
        int paneHeight = console == null ? ClientSize.Height : console.Top;
        var pane = new Rectangle(0, 0, ClientSize.Width, paneHeight);
        bodySurface.Paint(e, pane.Size);
        var belowPane = Rectangle.Intersect(e.ClipRectangle, Rectangle.FromLTRB(0, pane.Bottom, pane.Right,
            Math.Max(pane.Bottom, ClientSize.Height)));
        if (!belowPane.IsEmpty)
        {
            using (var fill = new SolidBrush(Background))
                e.Graphics.FillRectangle(fill, belowPane);
        }
    }

    private static void PaintGlass(Graphics graphics, Rectangle bounds, Color start, Color end)
    {
        if (bounds.Width <= 0 || bounds.Height <= 0) return;
        using (var glass = new LinearGradientBrush(bounds, start, end, 26F))
            graphics.FillRectangle(glass, bounds);

        using (var path = new GraphicsPath())
        {
            path.AddEllipse(bounds.X - bounds.Width * 0.38F, bounds.Y - bounds.Height * 0.6F,
                bounds.Width * 1.43F, bounds.Height * 1.85F);
            using (var reflection = new PathGradientBrush(path))
            {
                reflection.CenterColor = Color.FromArgb(38, 99, 124, 160);
                reflection.SurroundColors = new[] { Color.FromArgb(0, 99, 124, 160) };
                graphics.FillRectangle(reflection, bounds);
            }
        }
    }

    private sealed class GlassSurface : IDisposable
    {
        private readonly Color start;
        private readonly Color shade;
        private Bitmap image;

        internal GlassSurface(Color start, Color shade)
        {
            this.start = start;
            this.shade = shade;
        }

        internal void Paint(PaintEventArgs e, Size size)
        {
            var bounds = new Rectangle(Point.Empty, size);
            var clip = Rectangle.Intersect(bounds, e.ClipRectangle);
            if (clip.Width <= 0 || clip.Height <= 0) return;

            if (image == null || image.Size != size)
            {
                var next = new Bitmap(size.Width, size.Height);
                using (var graphics = Graphics.FromImage(next))
                    PaintGlass(graphics, bounds, start, shade);
                Dispose();
                image = next;
            }

            e.Graphics.DrawImage(image, clip, clip, GraphicsUnit.Pixel);
        }

        public void Dispose()
        {
            if (image == null) return;
            image.Dispose();
            image = null;
        }
    }

    private sealed class GlassPanel : Panel
    {
        private readonly GlassSurface surface = new GlassSurface(Surface, Color.FromArgb(34, 41, 55));

        protected override void OnPaintBackground(PaintEventArgs e)
        {
            surface.Paint(e, ClientSize);
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) surface.Dispose();
            base.Dispose(disposing);
        }
    }

    private static Color Blend(Color start, Color finish, double ratio)
    {
        return Color.FromArgb(
            (int)Math.Round(start.R + (finish.R - start.R) * ratio),
            (int)Math.Round(start.G + (finish.G - start.G) * ratio),
            (int)Math.Round(start.B + (finish.B - start.B) * ratio));
    }

    private sealed class InstallerButton : Button
    {
        private readonly Timer hoverAnimation = new Timer { Interval = 15 };
        private readonly Stopwatch hoverClock = new Stopwatch();
        private double hoverFrom;
        private double hoverTo;
        private double hoverAmount;
        internal bool IsDisclosure { get; set; }
        internal bool Expanded { get; set; }

        internal InstallerButton()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer, true);
            hoverAnimation.Tick += AnimateHover;
        }

        protected override void OnPaintBackground(PaintEventArgs e)
        {
            e.Graphics.Clear(Parent == null ? Background : Parent.BackColor);
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.Clear(Parent == null ? Background : Parent.BackColor);
            double amount = Enabled ? hoverAmount : 0;
            int radius = Math.Max(1, (int)Math.Round(ClientSize.Height * 0.18));
            bool showFocus = Focused && ShowFocusCues;
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            if (!IsDisclosure || amount > 0 || showFocus)
            {
                Color color = Enabled ? Blend(BackColor, FlatAppearance.MouseOverBackColor, amount) : Surface;
                if (IsDisclosure) color = Color.FromArgb((int)(amount * 96), color);
                using (var shape = Outline(ClientSize.Width - 1, ClientSize.Height - 1, radius))
                using (var fill = new SolidBrush(color))
                using (var border = new Pen(showFocus ? Ink : FlatAppearance.BorderColor))
                {
                    e.Graphics.FillPath(fill, shape);
                    if (!IsDisclosure || showFocus) e.Graphics.DrawPath(border, shape);
                }
            }

            var bounds = ClientRectangle;
            var flags = TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix | TextFormatFlags.HorizontalCenter;
            if (IsDisclosure)
            {
                float scale = ClientSize.Height / 35F;
                float middle = ClientSize.Height / 2F;
                float offset = (Expanded ? -2.5F : 2.5F) * scale;
                using (var pen = new Pen(Ink, 1.4F * scale))
                {
                    pen.StartCap = pen.EndCap = LineCap.Round;
                    pen.LineJoin = LineJoin.Round;
                    e.Graphics.DrawLines(pen, new[]
                    {
                        new PointF(5 * scale, middle - offset),
                        new PointF(10 * scale, middle + offset),
                        new PointF(15 * scale, middle - offset)
                    });
                }
                int inset = (int)Math.Round(25 * scale);
                bounds = new Rectangle(inset, 0, ClientSize.Width - inset, ClientSize.Height);
                flags = TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix | TextFormatFlags.Left;
            }
            TextRenderer.DrawText(e.Graphics, Text, Font, bounds, ForeColor, flags);
        }

        protected override void OnMouseEnter(EventArgs e)
        {
            base.OnMouseEnter(e);
            StartHoverTransition(1);
        }

        protected override void OnMouseLeave(EventArgs e)
        {
            base.OnMouseLeave(e);
            StartHoverTransition(0);
        }

        private void StartHoverTransition(double target)
        {
            hoverFrom = hoverAmount;
            hoverTo = target;
            if (!Enabled || !MotionEnabled())
            {
                hoverAnimation.Stop();
                hoverAmount = target;
                Invalidate();
                return;
            }
            hoverClock.Restart();
            hoverAnimation.Start();
        }

        private void AnimateHover(object sender, EventArgs e)
        {
            double elapsed = Math.Min(1, hoverClock.Elapsed.TotalMilliseconds / 125.0);
            hoverAmount = hoverFrom + (hoverTo - hoverFrom) * (1 - (1 - elapsed) * (1 - elapsed));
            if (elapsed >= 1)
            {
                hoverAnimation.Stop();
                hoverClock.Stop();
            }
            Invalidate();
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) hoverAnimation.Dispose();
            base.Dispose(disposing);
        }
    }
}
