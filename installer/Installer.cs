using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;

[assembly: AssemblyTitle("Antigravity Language Installer")]
[assembly: AssemblyProduct("antigravityLang")]
[assembly: AssemblyDescription("Install interface languages for Antigravity Desktop")]
[assembly: AssemblyVersion("1.2.0.0")]
[assembly: AssemblyFileVersion("1.2.0.0")]
[assembly: AssemblyInformationalVersion("1.2.0")]

internal enum SetupAction
{
    Inspect,
    Install,
    Remove
}

internal static class Installer
{
    [DllImport("kernel32.dll")]
    private static extern bool AttachConsole(int processId);

    [STAThread]
    private static int Main(string[] arguments)
    {
        if (arguments.Length == 0)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using (var window = new InstallerWindow())
            {
                Application.Run(window);
            }
            return 0;
        }

        AttachConsole(-1);
        bool checkOnly = arguments.Length == 1 &&
            string.Equals(arguments[0], "-CheckOnly", StringComparison.OrdinalIgnoreCase);
        if (!checkOnly)
        {
            Console.Error.WriteLine("Usage: antigravityLang-Setup.exe [-CheckOnly]");
            return 2;
        }

        try
        {
            return RunSetup(SetupAction.Inspect, Console.WriteLine);
        }
        catch (Exception error)
        {
            Console.Error.WriteLine("  Stopped      " + error.Message);
            return 1;
        }
    }

    internal static int RunSetup(SetupAction action, Action<string> writeLine)
    {
        string powershell = Path.Combine(Environment.SystemDirectory,
            @"WindowsPowerShell\v1.0\powershell.exe");
        string stage = Path.Combine(Path.GetTempPath(), "antigravityLang-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(stage);
        try
        {
            string files = Path.Combine(stage, "files");
            ExtractPortableFiles(files, action);

            string script = Path.Combine(files, @"portable\setup.ps1");
            string arguments = "-NoLogo -NoProfile -ExecutionPolicy Bypass -File \"" + script + "\" -Action " + action;
            return Run(StartInfo(powershell, arguments), action != SetupAction.Inspect, writeLine);
        }
        finally
        {
            try
            {
                Directory.Delete(stage, true);
            }
            catch (IOException error)
            {
                writeLine("  Cleanup      " + error.Message);
            }
            catch (UnauthorizedAccessException error)
            {
                writeLine("  Cleanup      " + error.Message);
            }
        }
    }

    private static void ExtractPortableFiles(string files, SetupAction action)
    {
        using (Stream resource = Assembly.GetExecutingAssembly().GetManifestResourceStream("package.zip"))
        {
            if (resource == null) throw new InvalidOperationException("The setup package is missing.");
            using (var zip = new ZipArchive(resource, ZipArchiveMode.Read))
            {
                string root = Path.GetFullPath(files) + Path.DirectorySeparatorChar;
                foreach (var entry in zip.Entries)
                {
                    string name = entry.FullName.Replace('\\', '/');
                    if (!name.StartsWith("portable/", StringComparison.Ordinal) || name.EndsWith("/", StringComparison.Ordinal)) continue;
                    if (action != SetupAction.Install && name.StartsWith("portable/patches/", StringComparison.Ordinal) &&
                        !name.EndsWith(".json", StringComparison.Ordinal)) continue;
                    string destination = Path.GetFullPath(Path.Combine(root, name));
                    if (!destination.StartsWith(root, StringComparison.OrdinalIgnoreCase))
                        throw new InvalidOperationException("The setup package contains an invalid path.");
                    Directory.CreateDirectory(Path.GetDirectoryName(destination));
                    using (var source = entry.Open())
                    using (var target = File.Open(destination, FileMode.CreateNew))
                        source.CopyTo(target);
                }
            }
        }
    }


    private static ProcessStartInfo StartInfo(string executable, string arguments)
    {
        return new ProcessStartInfo(executable, arguments)
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true
        };
    }

    private static int Run(ProcessStartInfo configuration, bool confirmed, Action<string> writeLine)
    {
        using (var process = new Process { StartInfo = configuration })
        {
            process.OutputDataReceived += delegate(object sender, DataReceivedEventArgs eventArgs)
            {
                if (eventArgs.Data != null) writeLine(eventArgs.Data);
            };
            process.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs eventArgs)
            {
                if (eventArgs.Data != null) writeLine(eventArgs.Data);
            };
            process.Start();
            process.BeginOutputReadLine();
            process.BeginErrorReadLine();
            using (StreamWriter input = process.StandardInput)
            {
                if (confirmed) input.WriteLine("y");
            }
            process.WaitForExit();
            return process.ExitCode;
        }
    }
}
