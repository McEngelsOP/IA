using System.Diagnostics;
using System.Management;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using Windows.Media.Control;

namespace Lyra.Notch;

internal sealed class WindowsControls : IDisposable
{
    private GlobalSystemMediaTransportControlsSessionManager? media;
    private ulong lastIdle;
    private ulong lastBusy;
    private TimeSpan lastProcessTime;
    private long lastSample;
    private bool lastSampleValid;
    private long lastReadBytes;
    private long lastSentBytes;

    private async Task<GlobalSystemMediaTransportControlsSession?> Session() =>
        (media ??= await GlobalSystemMediaTransportControlsSessionManager.RequestAsync()).GetCurrentSession();

    public async Task<object> Media()
    {
        var session = await Session();
        if (session is null) return new { available = false };
        var playback = session.GetPlaybackInfo();
        var properties = await session.TryGetMediaPropertiesAsync();
        return new
        {
            available = true, title = properties?.Title ?? "", artist = properties?.Artist ?? "",
            playing = playback?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing,
            canPlay = playback?.Controls?.IsPlayEnabled == true,
            canPause = playback?.Controls?.IsPauseEnabled == true,
            canNext = playback?.Controls?.IsNextEnabled == true,
            canPrevious = playback?.Controls?.IsPreviousEnabled == true
        };
    }

    public async Task<object> MediaAction(string? action)
    {
        var session = await Session() ?? throw new InvalidOperationException("Windows no detectó una sesión multimedia.");
        bool changed = action switch
        {
            "play" => await session.TryPlayAsync(),
            "pause" => await session.TryPauseAsync(),
            "next" => await session.TrySkipNextAsync(),
            "previous" => await session.TrySkipPreviousAsync(),
            _ => throw new InvalidOperationException("Acción multimedia no válida.")
        };
        if (!changed) throw new InvalidOperationException("La aplicación multimedia no admite esa acción.");
        return await Media();
    }

    public object Volume(int? value, bool toggleMute)
    {
        var enumerator = (IDeviceEnumerator)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E"))!)!;
        IAudioDevice? device = null;
        object? instance = null;
        try
        {
            enumerator.GetDefaultAudioEndpoint(0, 1, out device);
            Guid iid = typeof(IAudioVolume).GUID;
            device.Activate(ref iid, 23, IntPtr.Zero, out instance);
            var endpoint = (IAudioVolume)instance;
            endpoint.GetMute(out bool muted);
            Guid context = Guid.Empty;
            if (value.HasValue) endpoint.SetMasterVolumeLevelScalar(Math.Clamp(value.Value, 0, 100) / 100f, ref context);
            if (toggleMute) endpoint.SetMute(!muted, ref context);
            endpoint.GetMasterVolumeLevelScalar(out float level);
            endpoint.GetMute(out muted);
            return new { level = (int)Math.Round(level * 100), muted };
        }
        finally
        {
            if (instance is not null) Marshal.ReleaseComObject(instance);
            if (device is not null) Marshal.ReleaseComObject(device);
            Marshal.ReleaseComObject(enumerator);
        }
    }

    public static object Brightness(IntPtr window, int? next)
    {
        IntPtr handle = MonitorFromWindow(window, 2);
        if (GetNumberOfPhysicalMonitorsFromHMONITOR(handle, out uint count) && count == 1)
        {
            var monitors = new PhysicalMonitor[count];
            if (GetPhysicalMonitorsFromHMONITOR(handle, count, monitors))
            {
                try
                {
                    IntPtr monitor = monitors[0].Handle;
                    if (GetMonitorBrightness(monitor, out uint min, out uint current, out uint max) && max > min)
                    {
                        if (next.HasValue)
                        {
                            current = min + (uint)Math.Round((max - min) * Math.Clamp(next.Value, 0, 100) / 100d);
                            if (!SetMonitorBrightness(monitor, current)) throw new InvalidOperationException("El monitor no aceptó el brillo.");
                        }
                        return new { level = (int)Math.Round((current - min) * 100d / (max - min)), display = "Monitor DDC/CI" };
                    }
                }
                finally { DestroyPhysicalMonitors(count, monitors); }
            }
        }

        // WMI reports internal displays, independently of the position of the notch.
        using var query = new ManagementObjectSearcher(@"root\WMI", "SELECT InstanceName, CurrentBrightness FROM WmiMonitorBrightness WHERE Active = TRUE");
        using var results = query.Get();
        using var adapter = results.Cast<ManagementObject>().FirstOrDefault();
        if (adapter is null) throw new InvalidOperationException("Windows no ofrece control de brillo para esta pantalla.");
        int level = Convert.ToInt32(adapter["CurrentBrightness"]);
        if (next.HasValue)
        {
            using var methods = new ManagementObjectSearcher(@"root\WMI", "SELECT * FROM WmiMonitorBrightnessMethods WHERE Active = TRUE");
            using var found = methods.Get();
            using var target = found.Cast<ManagementObject>().FirstOrDefault(item => Equals(item["InstanceName"], adapter["InstanceName"]));
            if (target is null) throw new InvalidOperationException("La pantalla integrada no admite cambios de brillo.");
            level = Math.Clamp(next.Value, 0, 100);
            var result = target.InvokeMethod("WmiSetBrightness", [1u, (byte)level]);
            if (Convert.ToUInt32(result) != 0) throw new InvalidOperationException("Windows no aplicó el cambio de brillo.");
        }
        return new { level, display = "Pantalla integrada" };
    }

    public object Stats(IEnumerable<int> webViewProcesses)
    {
        double? cpu = null;
        if (GetSystemTimes(out ulong idle, out ulong kernel, out ulong user))
        {
            ulong total = kernel + user;
            if (total > lastBusy && lastBusy > 0 && idle >= lastIdle)
                cpu = Math.Round(Math.Clamp(100d * (1d - (idle - lastIdle) / (double)(total - lastBusy)), 0, 100), 1);
            lastIdle = idle;
            lastBusy = total;
        }

        const double mb = 1024d * 1024;
        var mem = new MemoryStatus { Size = (uint)Marshal.SizeOf<MemoryStatus>() };
        bool memoryRead = GlobalMemoryStatusEx(ref mem);
        long working = 0, privateBytes = 0;
        TimeSpan processTime = TimeSpan.Zero;
        foreach (int id in webViewProcesses.Append(Environment.ProcessId).Distinct())
        {
            try
            {
                using var process = Process.GetProcessById(id);
                working += process.WorkingSet64;
                privateBytes += process.PrivateMemorySize64;
                processTime += process.TotalProcessorTime;
            }
            catch (ArgumentException) { /* a WebView renderer may have exited */ }
            catch (InvalidOperationException) { }
            catch (System.ComponentModel.Win32Exception) { }
        }

        long timestamp = Stopwatch.GetTimestamp();
        double? ownCpu = null;
        if (lastSampleValid && processTime >= lastProcessTime)
        {
            double elapsed = Stopwatch.GetElapsedTime(lastSample, timestamp).TotalSeconds;
            if (elapsed > 0)
                ownCpu = Math.Round(Math.Clamp((processTime - lastProcessTime).TotalSeconds * 100 / (elapsed * Environment.ProcessorCount), 0, 100), 1);
        }
        lastProcessTime = processTime;
        long received = 0, sent = 0;
        foreach (var adapter in NetworkInterface.GetAllNetworkInterfaces()
            .Where(item => item.OperationalStatus == OperationalStatus.Up && item.NetworkInterfaceType != NetworkInterfaceType.Loopback))
        {
            try
            {
                var stats = adapter.GetIPStatistics();
                received += stats.BytesReceived;
                sent += stats.BytesSent;
            }
            catch (NetworkInformationException) { }
        }
        double seconds = lastSample == 0 ? 0 : Stopwatch.GetElapsedTime(lastSample, timestamp).TotalSeconds;
        double? NetworkRate(long current, long previous) =>
            seconds > 0 && current >= previous ? Math.Round((current - previous) / (seconds * 1024), 1) : null;
        var downloadKb = NetworkRate(received, lastReadBytes);
        var uploadKb = NetworkRate(sent, lastSentBytes);
        lastReadBytes = received;
        lastSentBytes = sent;
        lastSample = timestamp;
        lastSampleValid = true;

        int? diskFreeGb = null, diskTotalGb = null;
        try
        {
            var root = Path.GetPathRoot(Environment.GetFolderPath(Environment.SpecialFolder.Windows));
            if (root is not null)
            {
                var disk = new DriveInfo(root);
                diskFreeGb = (int)Math.Round(disk.AvailableFreeSpace / (mb * 1024));
                diskTotalGb = (int)Math.Round(disk.TotalSize / (mb * 1024));
            }
        }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }

        var status = SystemInformation.PowerStatus;
        bool hasBattery = status.BatteryChargeStatus is not BatteryChargeStatus.NoSystemBattery and not BatteryChargeStatus.Unknown;
        return new
        {
            cpu, ownCpu, networkKb = downloadKb + uploadKb, downloadKb, uploadKb, diskFreeGb, diskTotalGb,
            uptimeSeconds = Environment.TickCount64 / 1000,
            workingSetMb = (int)Math.Round(working / mb),
            privateMb = (int)Math.Round(privateBytes / mb),
            ramUsedMb = memoryRead ? (int?)Math.Round((mem.TotalPhysical - mem.AvailablePhysical) / mb) : null,
            ramTotalMb = memoryRead ? (int?)Math.Round(mem.TotalPhysical / mb) : null,
            battery = hasBattery ? (int?)Math.Round(status.BatteryLifePercent * 100) : null,
            charging = status.PowerLineStatus == PowerLineStatus.Online
        };
    }

    public void Dispose() => media = null;

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct PhysicalMonitor
    {
        public IntPtr Handle;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string Description;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MemoryStatus
    {
        public uint Size, Load;
        public ulong TotalPhysical, AvailablePhysical, TotalPage, AvailablePage, TotalVirtual, AvailableVirtual, AvailableExtended;
    }

    [DllImport("user32.dll")] private static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint flags);
    [DllImport("dxva2.dll")] private static extern bool GetNumberOfPhysicalMonitorsFromHMONITOR(IntPtr monitor, out uint count);
    [DllImport("dxva2.dll")] private static extern bool GetPhysicalMonitorsFromHMONITOR(IntPtr monitor, uint count, [Out] PhysicalMonitor[] monitors);
    [DllImport("dxva2.dll")] private static extern bool DestroyPhysicalMonitors(uint count, PhysicalMonitor[] monitors);
    [DllImport("dxva2.dll")] private static extern bool GetMonitorBrightness(IntPtr monitor, out uint min, out uint value, out uint max);
    [DllImport("dxva2.dll")] private static extern bool SetMonitorBrightness(IntPtr monitor, uint value);
    [DllImport("kernel32.dll")] private static extern bool GlobalMemoryStatusEx(ref MemoryStatus status);
    [DllImport("kernel32.dll")] private static extern bool GetSystemTimes(out ulong idle, out ulong kernel, out ulong user);

    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IDeviceEnumerator
    {
        void EnumAudioEndpoints(int dataFlow, uint stateMask, out IntPtr devices);
        void GetDefaultAudioEndpoint(int dataFlow, int role, out IAudioDevice device);
    }

    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioDevice
    {
        void Activate(ref Guid id, uint context, IntPtr activation, [MarshalAs(UnmanagedType.IUnknown)] out object instance);
    }

    [ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioVolume
    {
        void RegisterControlChangeNotify(IntPtr callback);
        void UnregisterControlChangeNotify(IntPtr callback);
        void GetChannelCount(out uint count);
        void SetMasterVolumeLevel(float db, ref Guid context);
        void SetMasterVolumeLevelScalar(float value, ref Guid context);
        void GetMasterVolumeLevel(out float db);
        void GetMasterVolumeLevelScalar(out float value);
        void SetChannelVolumeLevel(uint channel, float db, ref Guid context);
        void SetChannelVolumeLevelScalar(uint channel, float value, ref Guid context);
        void GetChannelVolumeLevel(uint channel, out float db);
        void GetChannelVolumeLevelScalar(uint channel, out float value);
        void SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid context);
        void GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
    }
}
