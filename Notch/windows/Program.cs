using System.Diagnostics;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Lyra.Notch;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        using var instance = new Mutex(true, @"Local\LyraCampusNotch", out var first);
        if (!first) return;
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new NotchWindow());
    }
}

internal sealed class NotchWindow : Form
{
    private const string Origin = "https://lyra.local/";
    private const int HotkeyId = 71;
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private readonly WebView2 view = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(15, 19, 25) };
    private readonly WindowsControls controls = new();
    private readonly VoiceCommands voice = new();
    private readonly LocalAssistant localAssistant = new();
    private readonly LyraAccount account = new();
    private readonly string dataPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LyraCampus", "Notch");
    private int panelWidth;
    private int panelHeight;
    private int pillWidth = 156;
    private int pillHeight = 30;
    private int gap = 7;
    private int inset;
    private int offset;
    private string monitorId = "";
    private bool dockBottom;
    private bool hotkeyActive;
    private bool keepAbove = true;
    private bool layoutReady;
    private bool clipboardWatching;
    private CoreWebView2Environment? environment;
    private readonly System.Windows.Forms.Timer startupTimeout = new() { Interval = 20000 };

    public NotchWindow()
    {
        Text = "Lyra Notch";
        ShowInTaskbar = false;
        FormBorderStyle = FormBorderStyle.None;
        TopMost = true;
        AutoScaleMode = AutoScaleMode.None;
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.FromArgb(15, 19, 25);
        Opacity = 0;
        Controls.Add(view);
        startupTimeout.Tick += (_, _) =>
        {
            startupTimeout.Stop();
            MessageBox.Show("El panel de Lyra no terminó de cargar. Reinicia la aplicación y verifica WebView2.", "Lyra Notch", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        };
        voice.Recognized += phrase => BeginInvoke(() => Send("voice-command", phrase));
        voice.Stopped += message => BeginInvoke(() => Send("voice-stopped", message));
        Shown += async (_, _) => await InitializeWebView();
        DpiChanged += (_, _) => BeginInvoke(ApplyBounds);
        FormClosed += (_, _) =>
        {
            Microsoft.Win32.SystemEvents.DisplaySettingsChanged -= OnDisplayChanged;
            startupTimeout.Dispose();
            if (clipboardWatching && IsHandleCreated) ClipboardHistory.Watch(Handle, false);
            voice.Dispose();
            controls.Dispose();
            account.Dispose();
            localAssistant.Dispose();
        };
        Microsoft.Win32.SystemEvents.DisplaySettingsChanged += OnDisplayChanged;
    }

    private void OnDisplayChanged(object? sender, EventArgs e)
    {
        if (!IsDisposed && IsHandleCreated) BeginInvoke(ApplyBounds);
    }

    protected override bool ShowWithoutActivation => true;

    protected override CreateParams CreateParams
    {
        get
        {
            var parameters = base.CreateParams;
            parameters.ExStyle |= 0x80; // WS_EX_TOOLWINDOW
            return parameters;
        }
    }

    private async Task InitializeWebView()
    {
        try
        {
            Directory.CreateDirectory(dataPath);
            ApplyBounds();
            environment = await CoreWebView2Environment.CreateAsync(userDataFolder: Path.Combine(dataPath, "WebView2"));
            await view.EnsureCoreWebView2Async(environment);
            var core = view.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.SetVirtualHostNameToFolderMapping("lyra.local", Path.Combine(AppContext.BaseDirectory, "app"), CoreWebView2HostResourceAccessKind.DenyCors);
            core.NavigationStarting += (_, args) => args.Cancel = !args.Uri.Equals(Origin + "index.html", StringComparison.Ordinal);
            core.NewWindowRequested += (_, args) =>
            {
                args.Handled = true;
                if (Uri.TryCreate(args.Uri, UriKind.Absolute, out var uri) && uri.Scheme == "https" && uri.Host == "l-esan.vercel.app")
                    Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
            };
            core.PermissionRequested += (_, args) =>
            {
                args.SavesInProfile = false;
                args.State = args.PermissionKind == CoreWebView2PermissionKind.Microphone &&
                    args.IsUserInitiated && Uri.TryCreate(args.Uri, UriKind.Absolute, out var origin) &&
                    origin.GetLeftPart(UriPartial.Authority) + "/" == Origin
                    ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
            };
            core.DownloadStarting += (_, args) =>
            {
                using var save = new SaveFileDialog { FileName = Path.GetFileName(args.ResultFilePath), Title = "Guardar archivo de Lyra" };
                if (save.ShowDialog(this) != DialogResult.OK) args.Cancel = true;
                else args.ResultFilePath = save.FileName;
                args.Handled = true;
            };
            core.WebMessageReceived += OnMessage;
            string assistantScript = await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "app", "assistant.js"));
            string desktopScript = await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "app", "desktop.js"));
            await core.AddScriptToExecuteOnDocumentCreatedAsync("window.lyraNativeHost = true;\n" + assistantScript + "\n" + desktopScript);
            startupTimeout.Start();
            core.Navigate(Origin + "index.html");
        }
        catch (Exception ex)
        {
            MessageBox.Show("Lyra necesita Microsoft Edge WebView2 Runtime.\n\n" + ex.Message, "Lyra Notch", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    private async void OnMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        if (args.Source != Origin + "index.html") return;
        int id = 0;
        try
        {
            using var msg = JsonDocument.Parse(args.WebMessageAsJson);
            var request = msg.RootElement;
            id = request.GetProperty("id").GetInt32();
            var name = request.GetProperty("command").GetString();
            var input = request.GetProperty("args");
            object? result;
            switch (name)
            {
                case "layout":
                    panelWidth = Clamp(input, "width", 0, 1120);
                    panelHeight = Clamp(input, "height", 0, 720);
                    pillWidth = Clamp(input, "pillWidth", 72, 260);
                    pillHeight = Clamp(input, "pillHeight", 6, 45);
                    inset = Clamp(input, "inset", 0, 24);
                    offset = Clamp(input, "offset", -5760, 5760);
                    dockBottom = input.GetProperty("bottom").GetBoolean();
                    keepAbove = input.GetProperty("alwaysOnTop").GetBoolean();
                    monitorId = input.GetProperty("monitor").GetString() ?? "";
                    ApplyBounds();
                    if (!layoutReady)
                    {
                        layoutReady = true;
                        startupTimeout.Stop();
                        Opacity = 1;
                    }
                    result = null;
                    break;
                case "monitors":
                    result = Screen.AllScreens.Select((s, i) => new { id = s.DeviceName, label = $"Pantalla {i + 1} · {s.Bounds.Width}×{s.Bounds.Height}", primary = s.Primary }).ToArray();
                    break;
                case "hotkey":
                    result = ConfigureHotkey(input.GetProperty("enabled").GetBoolean());
                    break;
                case "media":
                    result = await controls.Media();
                    break;
                case "media-action":
                    result = await controls.MediaAction(input.GetProperty("action").GetString());
                    break;
                case "volume":
                    result = controls.Volume(input.TryGetProperty("level", out var level) ? level.GetInt32() : null, input.TryGetProperty("mute", out var mute) && mute.GetBoolean());
                    break;
                case "brightness":
                    int? brightness = input.TryGetProperty("level", out var value) ? value.GetInt32() : null;
                    var win = Handle;
                    result = await Task.Run(() => WindowsControls.Brightness(win, brightness));
                    break;
                case "utility":
                    string utility = input.GetProperty("name").GetString() switch
                    {
                        "calculator" => Path.Combine(Environment.SystemDirectory, "calc.exe"),
                        "explorer" => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe"),
                        "task-manager" => Path.Combine(Environment.SystemDirectory, "Taskmgr.exe"),
                        "snip" => "ms-screenclip:",
                        _ => throw new InvalidOperationException("Herramienta de Windows no válida.")
                    };
                    Process.Start(new ProcessStartInfo(utility) { UseShellExecute = true });
                    result = null;
                    break;
                case "notification-settings":
                    Process.Start(new ProcessStartInfo("ms-settings:notifications") { UseShellExecute = true });
                    result = null;
                    break;
                case "clipboard-watch":
                    bool watch = input.GetProperty("enabled").GetBoolean();
                    if (watch != clipboardWatching && !ClipboardHistory.Watch(Handle, watch))
                        throw new InvalidOperationException("No se pudo cambiar el historial del portapapeles.");
                    clipboardWatching = watch;
                    result = watch ? ClipboardHistory.Read() : null;
                    break;
                case "clipboard-write":
                    ClipboardHistory.Write(input.TryGetProperty("text", out var text) ? text.GetString() : null,
                        input.TryGetProperty("png", out var png) ? png.GetString() : null);
                    result = null;
                    break;
                case "optimize-memory":
                    view.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low;
                    GC.Collect(2, GCCollectionMode.Optimized, blocking: false);
                    result = null;
                    break;
                case "stats":
                    var pids = environment?.GetProcessInfos().Select(process => process.ProcessId).ToArray() ?? [];
                    result = controls.Stats(pids);
                    break;
                case "voice":
                    result = voice.Configure(input.GetProperty("mode").GetString() ?? "off");
                    break;
                case "assistant-local-status":
                    result = await localAssistant.Status();
                    break;
                case "assistant-local-pull":
                    result = await localAssistant.StartDownload();
                    break;
                case "assistant-local-chat":
                    result = await localAssistant.Chat(input);
                    break;
                case "assistant-settings":
                case "assistant-chat":
                    result = await account.Assistant(name == "assistant-chat", input);
                    break;
                case "account-info":
                    result = await account.Info();
                    break;
                case "account-login":
                    result = await account.Login(input.GetProperty("email").GetString() ?? "", input.GetProperty("password").GetString() ?? "", input.GetProperty("remember").GetBoolean());
                    break;
                case "account-curriculum":
                    result = await account.Curriculum();
                    break;
                case "account-logout":
                    await account.Logout();
                    result = null;
                    break;
                case "close":
                    ConfigureHotkey(false);
                    Close();
                    return;
                default:
                    throw new InvalidOperationException("Función no disponible.");
            }
            coreReply(id, result, null);
        }
        catch (Exception ex)
        {
            coreReply(id, null, ex.Message);
        }
    }

    private static int Clamp(JsonElement input, string key, int minimum, int maximum) =>
        Math.Clamp(input.GetProperty(key).GetInt32(), minimum, maximum);

    private void coreReply(int id, object? result, string? error) =>
        view.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(new { id, result, error }, Json));

    private void Send(string name, object value) =>
        view.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(new { evt = name, value }, Json));

    private void ApplyBounds()
    {
        if (IsDisposed) return;
        Screen screen = Screen.AllScreens.FirstOrDefault(s => s.DeviceName == monitorId) ?? Screen.PrimaryScreen!;
        double scale = DeviceDpi / 96d;
        int Px(int value) => (int)Math.Round(value * scale);
        int stripWidth = Math.Min(Px(pillWidth), screen.WorkingArea.Width);
        int stripHeight = Px(pillHeight);
        int panel = Math.Min(Px(panelWidth), screen.WorkingArea.Width);
        int height = Math.Min(Px(panelHeight), Math.Max(0, screen.WorkingArea.Height - stripHeight - Px(gap + inset)));
        int width = Math.Max(stripWidth, panel);
        int totalHeight = stripHeight + (height > 0 ? Px(gap) + height : 0);
        var area = screen.WorkingArea;
        int x = Math.Clamp(area.Left + (area.Width - width) / 2 + Px(offset), area.Left, area.Right - width);
        int y = dockBottom ? area.Bottom - totalHeight - Px(inset) : area.Top + Px(inset);
        TopMost = keepAbove;
        var bounds = new Rectangle(x, y, width, totalHeight);
        if (Bounds != bounds) Bounds = bounds;

        var previous = Region;
        using var shape = Rounded((width - stripWidth) / 2, dockBottom ? totalHeight - stripHeight : 0, stripWidth, stripHeight, Px(pillHeight < 10 ? 4 : 13));
        if (height > 0)
        {
            using var popup = Rounded((width - panel) / 2, dockBottom ? 0 : stripHeight + Px(gap), panel, height, Px(16));
            shape.AddPath(popup, false);
        }
        Region = new Region(shape);
        previous?.Dispose();
    }

    private static GraphicsPath Rounded(int x, int y, int w, int h, int radius)
    {
        var path = new GraphicsPath();
        int d = Math.Max(2, Math.Min(radius * 2, Math.Min(w, h)));
        path.AddArc(x, y, d, d, 180, 90);
        path.AddArc(x + w - d, y, d, d, 270, 90);
        path.AddArc(x + w - d, y + h - d, d, d, 0, 90);
        path.AddArc(x, y + h - d, d, d, 90, 90);
        path.CloseFigure();
        return path;
    }

    private bool ConfigureHotkey(bool enabled)
    {
        if (!enabled && hotkeyActive)
        {
            UnregisterHotKey(Handle, HotkeyId);
            hotkeyActive = false;
        }
        else if (enabled && !hotkeyActive)
            hotkeyActive = RegisterHotKey(Handle, HotkeyId, 0x4001, 0x4C); // MOD_ALT | MOD_NOREPEAT, L
        return !enabled || hotkeyActive;
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x0312 && m.WParam == HotkeyId)
        {
            Send("hotkey", "");
            return;
        }
        if (m.Msg == ClipboardHistory.UpdateMessage && clipboardWatching)
        {
            var item = ClipboardHistory.Read();
            if (item is not null) Send("clipboard-update", item);
        }
        base.WndProc(ref m);
    }

    [DllImport("user32.dll")] private static extern bool RegisterHotKey(IntPtr hwnd, int id, uint modifiers, uint key);
    [DllImport("user32.dll")] private static extern bool UnregisterHotKey(IntPtr hwnd, int id);
}
