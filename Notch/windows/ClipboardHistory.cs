using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Security.Cryptography;

namespace Lyra.Notch;

internal static class ClipboardHistory
{
    public const int UpdateMessage = 0x031D;
    private const int ImageLimit = 3 * 1024 * 1024;

    public static bool Watch(IntPtr handle, bool enabled) =>
        enabled ? AddClipboardFormatListener(handle) : RemoveClipboardFormatListener(handle);

    public static object? Read()
    {
        try
        {
            var data = Clipboard.GetDataObject();
            if (data is null || data.GetDataPresent("ExcludeClipboardContentFromMonitorProcessing", false) ||
                data.GetDataPresent("CanIncludeInClipboardHistory", false)) return null;
            if (data.GetDataPresent(DataFormats.Bitmap))
            {
                using var image = Clipboard.GetImage();
                if (image is not null && (long)image.Width * image.Height <= 8_500_000)
                {
                    using var png = new MemoryStream();
                    image.Save(png, ImageFormat.Png);
                    if (png.Length <= ImageLimit)
                    {
                        byte[] bytes = png.ToArray();
                        return new { png = Convert.ToBase64String(bytes), signature = Convert.ToHexString(SHA256.HashData(bytes)) };
                    }
                }
            }
            if (data.GetData(DataFormats.UnicodeText) is not string text) return null;
            return new { text = text[..Math.Min(text.Length, 16000)] };
        }
        catch (ExternalException) { return null; }
    }

    public static void Write(string? text, string? png)
    {
        if (png is not null)
        {
            if (png.Length > ImageLimit * 4 / 3 + 4) throw new InvalidOperationException("La imagen supera 3 MB.");
            using var source = new MemoryStream(Convert.FromBase64String(png));
            using var image = Image.FromStream(source, validateImageData: true, useEmbeddedColorManagement: false);
            if ((long)image.Width * image.Height > 8_500_000) throw new InvalidOperationException("La imagen supera el tamaño admitido.");
            using var bitmap = new Bitmap(image);
            Clipboard.SetImage(bitmap);
        }
        else if (!string.IsNullOrEmpty(text))
        {
            Clipboard.SetText(text[..Math.Min(text.Length, 16000)]);
        }
    }

    [DllImport("user32.dll")] private static extern bool AddClipboardFormatListener(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool RemoveClipboardFormatListener(IntPtr hwnd);
}
