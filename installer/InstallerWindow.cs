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
    private const int WindowWidth = 640;
    private const int ClosedHeight = 386;
    private const int OpenHeight = 593;

    private static readonly Color Background = Color.FromArgb(22, 23, 33);
    private static readonly Color Surface = Color.FromArgb(31, 33, 47);
    private static readonly Color Border = Color.FromArgb(53, 56, 77);
    private static readonly Color ConsoleBackground = Color.FromArgb(14, 15, 23);
    private static readonly Color Ink = Color.FromArgb(242, 243, 252);
    private static readonly Color Muted = Color.FromArgb(172, 177, 200);
    private static readonly Color Accent = Color.FromArgb(188, 176, 255);
    private static readonly Color AccentInk = Color.FromArgb(33, 25, 65);
    private static readonly Color Success = Color.FromArgb(135, 225, 180);
    private static readonly Color Warning = Color.FromArgb(248, 192, 130);

    private readonly Label status;
    private readonly Label details;
    private readonly Label version;
    private readonly Label stateMarker;
    private readonly Button check;
    private readonly Button install;
    private readonly Button revealOutput;
    private readonly ListBox operationLog;
    private readonly Panel console;
    private readonly Bitmap branding;
    private readonly Timer outputAnimation = new Timer { Interval = 15 };
    private readonly Stopwatch outputClock = new Stopwatch();
    private SetupAction availableAction;
    private bool busy;
    private bool completed;
    private bool outputOpen;
    private int outputFromHeight;
    private int outputToHeight;
    private int outputFromTop;
    private int outputToTop;
    private int outputFrameMargin;
    private int outputPadding;

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr window, uint attribute, ref int value, int size);

    internal InstallerWindow()
    {
        Text = "Antigravity Language Installer";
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

        Controls.Add(new PictureBox
        {
            Image = branding,
            SizeMode = PictureBoxSizeMode.Zoom,
            Bounds = new Rectangle(28, 31, 64, 64)
        });
        Controls.Add(TextLabel("Language Setup", 26F, Ink, true, 112, 23, 496, 51));
        Controls.Add(TextLabel("Turkish, German, Spanish, and French for Antigravity.", 10F, Muted, false, 115, 79, 490, 25));
        Controls.Add(new Panel { Bounds = new Rectangle(28, 123, 584, 1), BackColor = Border });

        var card = new Panel { Bounds = new Rectangle(28, 146, 584, 112), BackColor = Background };
        card.Paint += delegate(object sender, PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            using (var shape = Outline(card.ClientSize.Width - 1, card.ClientSize.Height - 1, 12))
            using (var fill = new SolidBrush(Surface))
            using (var border = new Pen(Border))
            {
                e.Graphics.FillPath(fill, shape);
                e.Graphics.DrawPath(border, shape);
            }
        };
        stateMarker = TextLabel("●", 10F, Accent, true, 19, 22, 18, 24);
        status = TextLabel("Checking compatibility", 14F, Ink, true, 40, 17, 362, 32);
        details = TextLabel("Looking for your Antigravity installation.", 10F, Muted, false, 42, 54, 360, 48);
        version = TextLabel("—", 15F, Ink, true, 437, 50, 126, 35);
        card.Controls.Add(stateMarker);
        card.Controls.Add(status);
        card.Controls.Add(details);
        card.Controls.Add(new Panel { Bounds = new Rectangle(421, 24, 1, 64), BackColor = Border });
        card.Controls.Add(TextLabel("Installed version", 9F, Muted, false, 438, 27, 125, 22));
        card.Controls.Add(version);
        Controls.Add(card);

        Controls.Add(TextLabel("Installer v1.0.1", 9F, Muted, false, 28, 298, 156, 24));
        check = ActionButton("Check again", new Rectangle(338, 280, 122, 44), false);
        install = ActionButton("Install patch", new Rectangle(472, 280, 140, 44), true);
        check.Click += async delegate { await RunOperation(SetupAction.Inspect); };
        install.Click += async delegate
        {
            if (completed) Close();
            else if (availableAction != SetupAction.Inspect) await RunOperation(availableAction);
        };
        Controls.Add(check);
        Controls.Add(install);
        AcceptButton = install;

        revealOutput = ActionButton("Show setup output", new Rectangle(28, 344, 584, 31), false);
        revealOutput.FlatAppearance.BorderColor = Border;
        revealOutput.TextAlign = ContentAlignment.MiddleLeft;
        revealOutput.Padding = new Padding(10, 0, 0, 0);
        revealOutput.Click += delegate { SetOutputVisible(!outputOpen); };
        Controls.Add(revealOutput);

        console = new Panel
        {
            Bounds = new Rectangle(28, 377, 584, 192),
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
        outputAnimation.Tick += AnimateOutput;
        SetBusy();
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        int enabled = 1;
        DwmSetWindowAttribute(Handle, 20, ref enabled, sizeof(int));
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
            outputAnimation.Dispose();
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
        status.ForeColor = Ink;
        stateMarker.ForeColor = Accent;
        status.Text = inspecting ? "Checking compatibility" : removing ? "Restoring original interface" : "Installing language patch";
        details.Text = inspecting ? "Verifying the installed version and archive."
            : removing ? "Restoring Antigravity from the verified backup."
            : "Preparing a backup and applying the language patch.";
        if (inspecting)
        {
            availableAction = SetupAction.Inspect;
            install.Text = "Install patch";
            version.Text = "—";
        }

        var lines = new List<string>();
        IProgress<string> reporter = new Progress<string>(line =>
        {
            string installed = StatusValue(line, "Desktop");
            if (installed != null) version.Text = installed;
            AppendOutput(line);
        });

        try
        {
            int exitCode = await Task.Run(() => Installer.RunSetup(action, line =>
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

            stateMarker.ForeColor = Success;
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
                    : "The original archive will be backed up before the patch is applied.";
                install.Text = installed ? "Remove patch" : "Install patch";
                install.BackColor = installed ? Warning : Accent;
                install.FlatAppearance.MouseOverBackColor = installed
                    ? Color.FromArgb(255, 218, 172)
                    : Color.FromArgb(207, 199, 255);
                install.Enabled = true;
                return;
            }

            status.Text = removing ? "Original interface restored" : "Patch installed";
            status.ForeColor = Success;
            details.Text = removing ? "Open Antigravity to use its original interface."
                : "Open Antigravity and choose your language under Settings → General.";
            completed = true;
            install.Text = "Close";
            install.BackColor = Accent;
            install.FlatAppearance.MouseOverBackColor = Color.FromArgb(207, 199, 255);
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
        if (operationLog.Items.Count != 0)
        {
            operationLog.TopIndex = Math.Max(0, operationLog.Items.Count
                - Math.Max(1, operationLog.ClientSize.Height / operationLog.ItemHeight));
        }
    }

    private void SetOutputVisible(bool show)
    {
        outputOpen = show;
        float scale = ClientSize.Width / (float)WindowWidth;
        revealOutput.Text = show ? "Hide setup output" : "Show setup output";
        var area = Screen.FromControl(this).WorkingArea;
        outputFromHeight = ClientSize.Height;
        outputFromTop = Top;
        outputFrameMargin = Height - ClientSize.Height;
        outputPadding = (int)Math.Round(24 * scale);
        outputToHeight = Math.Min((int)Math.Round((show ? OpenHeight : ClosedHeight) * scale),
            area.Height - outputFrameMargin);
        outputToTop = Math.Max(area.Top, Math.Min(Top, area.Bottom - outputToHeight - outputFrameMargin));
        if (show) console.Visible = true;
        if (!SystemInformation.IsMenuAnimationEnabled || outputFromHeight == outputToHeight)
        {
            FinishOutputTransition();
            return;
        }
        outputClock.Restart();
        outputAnimation.Start();
    }

    private void AnimateOutput(object sender, EventArgs e)
    {
        double elapsed = Math.Min(1, outputClock.Elapsed.TotalMilliseconds / (outputOpen ? 245.0 : 190.0));
        double eased = 1 - Math.Pow(1 - elapsed, 3);
        ResizeOutput(outputFromHeight + (int)Math.Round((outputToHeight - outputFromHeight) * eased),
            outputFromTop + (int)Math.Round((outputToTop - outputFromTop) * eased));
        if (elapsed >= 1) FinishOutputTransition();
    }

    private void FinishOutputTransition()
    {
        outputAnimation.Stop();
        outputClock.Stop();
        ResizeOutput(outputToHeight, outputToTop);
        console.Visible = outputOpen;
        if (outputOpen) ScrollOutput();
    }

    private void ResizeOutput(int clientHeight, int top)
    {
        SetBounds(0, top, 0, clientHeight + outputFrameMargin, BoundsSpecified.Y | BoundsSpecified.Height);
        console.Height = Math.Max(1, clientHeight - console.Top - outputPadding);
    }

    private void ShowStopped(string error)
    {
        bool isRunning = error.StartsWith("Antigravity is running.", StringComparison.Ordinal);
        status.Text = isRunning ? "Antigravity is open" : "Setup stopped";
        status.ForeColor = Warning;
        stateMarker.ForeColor = Warning;
        details.Text = isRunning ? "Quit Antigravity from the system tray, then select Check again." : error;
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

    private static Button ActionButton(string text, Rectangle bounds, bool primary)
    {
        var button = new InstallerButton
        {
            Text = text,
            Font = new Font("Segoe UI", 10F, FontStyle.Bold),
            Bounds = bounds,
            FlatStyle = FlatStyle.Flat,
            Cursor = Cursors.Hand,
            BackColor = primary ? Accent : Surface,
            ForeColor = primary ? AccentInk : Ink,
            UseVisualStyleBackColor = false
        };
        button.FlatAppearance.BorderColor = primary ? Accent : Border;
        button.FlatAppearance.MouseOverBackColor = primary ? Color.FromArgb(207, 199, 255) : Color.FromArgb(42, 45, 62);
        button.EnabledChanged += delegate
        {
            if (!button.Enabled || !primary) button.BackColor = Surface;
            button.ForeColor = button.Enabled && primary ? AccentInk : button.Enabled ? Ink : Muted;
            button.FlatAppearance.BorderColor = button.Enabled && primary ? button.BackColor : Border;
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

    private sealed class InstallerButton : Button
    {
        private readonly Timer hoverAnimation = new Timer { Interval = 15 };
        private readonly Stopwatch hoverClock = new Stopwatch();
        private double hoverFrom;
        private double hoverTo;
        private double hoverAmount;

        internal InstallerButton()
        {
            hoverAnimation.Tick += AnimateHover;
        }

        protected override void OnPaintBackground(PaintEventArgs e)
        {
            e.Graphics.Clear(Parent == null ? Background : Parent.BackColor);
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            double amount = Enabled ? hoverAmount : 0;
            Color color = Blend(BackColor, FlatAppearance.MouseOverBackColor, amount);
            int radius = Math.Min(12, (int)Math.Round(ClientSize.Height * 0.19));
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            using (var shape = Outline(ClientSize.Width - 1, ClientSize.Height - 1, radius))
            using (var fill = new SolidBrush(color))
            using (var border = new Pen(Focused && ShowFocusCues ? Ink : FlatAppearance.BorderColor))
            {
                e.Graphics.FillPath(fill, shape);
                e.Graphics.DrawPath(border, shape);
            }
            bool left = TextAlign == ContentAlignment.MiddleLeft;
            var bounds = left ? Rectangle.Inflate(ClientRectangle, -Padding.Left, 0) : ClientRectangle;
            var flags = TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix |
                (left ? TextFormatFlags.Left : TextFormatFlags.HorizontalCenter);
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
            if (!Enabled || !SystemInformation.IsMenuAnimationEnabled)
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

        private static Color Blend(Color start, Color finish, double ratio)
        {
            return Color.FromArgb(
                (int)Math.Round(start.R + (finish.R - start.R) * ratio),
                (int)Math.Round(start.G + (finish.G - start.G) * ratio),
                (int)Math.Round(start.B + (finish.B - start.B) * ratio));
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) hoverAnimation.Dispose();
            base.Dispose(disposing);
        }
    }
}
