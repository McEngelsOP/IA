using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Lyra.Notch;

internal sealed partial class LyraAccount : IDisposable
{
    private readonly HttpClient http = new(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(12) };
    private readonly HttpClient assistantHttp = new(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(62) };
    private readonly string tokenPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LyraCampus", "Notch", "session.dat");
    private readonly SemaphoreSlim mutex = new(1);
    private readonly Uri? endpoint;
    private readonly string? publishableKey;
    private string? refreshToken;
    private string? accessToken;
    private DateTimeOffset expires;
    private string? email;
    private string? userId;
    private bool remember;

    public LyraAccount()
    {
        try
        {
            using var config = JsonDocument.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "account.json")));
            var root = config.RootElement;
            var url = root.GetProperty("url").GetString() ?? "";
            var key = root.GetProperty("key").GetString() ?? "";
            if (!ProjectUrl().IsMatch(url) || !PublishableKey().IsMatch(key)) return;
            endpoint = new Uri(url.TrimEnd('/') + "/");
            publishableKey = key;
            if (File.Exists(tokenPath))
            {
                refreshToken = Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(tokenPath), null, DataProtectionScope.CurrentUser));
                remember = true;
            }
        }
        catch (Exception ex) when (ex is IOException or JsonException or CryptographicException or InvalidOperationException or KeyNotFoundException or UnauthorizedAccessException) { }
    }

    public async Task<object> Info()
    {
        await mutex.WaitAsync();
        try
        {
            if (endpoint is null) return new { configured = false };
            if (refreshToken is not null)
            {
                try { await EnsureSession(); }
                catch (HttpRequestException) { }
                catch (TaskCanceledException) { }
            }
            return new { configured = true, email, remembered = refreshToken is not null };
        }
        finally { mutex.Release(); }
    }

    public async Task<object> Login(string emailAddress, string password, bool save)
    {
        if (emailAddress.Length > 254 || !emailAddress.Contains('@') || password.Length is 0 or > 4096)
            throw new InvalidOperationException("Escribe el correo y la contraseña de tu cuenta de Lyra.");

        await mutex.WaitAsync();
        try
        {
            using var response = await Request(HttpMethod.Post, "auth/v1/token?grant_type=password",
                new { email = emailAddress.Trim(), password });
            if (response.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.Unauthorized)
                throw new InvalidOperationException("No se pudo iniciar sesión. Revisa tus datos o confirma el correo en Lyra.");
            remember = save;
            await ReadSession(response);
            return new { configured = true, email, remembered = remember };
        }
        finally { mutex.Release(); }
    }

    public async Task<JsonElement> Assistant(bool chat, JsonElement input)
    {
        string? action = Text(input, "action");
        if (!chat && action is not ("list" or "save" or "mode"))
            throw new InvalidOperationException("Ajuste de IA no disponible.");
        object body = chat
            ? new { question = Text(input, "question"), chatId = Text(input, "chatId"), history = input.GetProperty("history"), previousQuestions = input.GetProperty("previousQuestions") }
            : new { action, provider = Text(input, "provider"), key = Text(input, "key"), mode = Text(input, "mode") };

        HttpRequestMessage request;
        await mutex.WaitAsync();
        try
        {
            await EnsureSession();
            var path = chat ? "functions/v1/study-advisor" : "functions/v1/personal-ai";
            request = new HttpRequestMessage(HttpMethod.Post, new Uri(endpoint!, path));
            request.Headers.Add("apikey", publishableKey);
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
            request.Content = JsonContent.Create(body);
        }
        finally { mutex.Release(); }
        using (request)
        using (var response = await assistantHttp.SendAsync(request))
        {
            if (response.StatusCode == HttpStatusCode.Unauthorized)
                throw new InvalidOperationException("Tu sesión venció. Vuelve a conectar tu cuenta.");
            using var result = await response.Content.ReadFromJsonAsync<JsonDocument>();
            if (!response.IsSuccessStatusCode)
                throw new InvalidOperationException(result is null ? "El servicio de IA no está disponible." :
                    Text(result.RootElement, "message") ?? "El servicio de IA no pudo completar la consulta.");
            return result!.RootElement.Clone();
        }
    }

    public async Task<object> Curriculum()
    {
        await mutex.WaitAsync();
        try
        {
            await EnsureSession();
            var uid = Uri.EscapeDataString(userId!);
            using var profile = await First("profiles", "id,carrera,institution_id,curriculum_version,custom_curriculum_id", "id=eq." + uid);
            if (profile is null) return new { status = "missing" };
            var carrera = Text(profile.RootElement, "carrera");
            var institution = Text(profile.RootElement, "institution_id") ?? "esan";
            var revision = Text(profile.RootElement, "curriculum_version");
            var custom = Text(profile.RootElement, "custom_curriculum_id");
            if (string.IsNullOrWhiteSpace(carrera) && custom is null) return new { status = "missing" };

            using var stored = await GetCatalog(institution, carrera, revision, custom);
            if (stored is null)
                return new { status = "unavailable" };
            using var progress = await First("progress", "done", "student_id=eq." + uid);

            var approved = progress?.RootElement.GetProperty("done").EnumerateArray()
                .Select(item => item.GetString()).ToHashSet(StringComparer.Ordinal) ?? [];
            var plan = stored.RootElement;
            if (plan.TryGetProperty("cursos", out var rows))
            {
                var list = rows.EnumerateArray().Select(row => new
                {
                    id = Text(row, "id") ?? "",
                    prereqs = row.TryGetProperty("r", out var reqs) && reqs.ValueKind == JsonValueKind.Array
                        ? reqs.EnumerateArray().Select(item => item.GetString()).Where(item => item is not null).ToArray() : [],
                    code = Text(row, "code") ?? "",
                    name = Text(row, "n") ?? "",
                    credits = row.GetProperty("cr").GetDecimal(),
                    cycle = row.GetProperty("c").GetInt32(),
                    requirements = Text(row, "requirementNote") ?? "",
                    approved = approved.Contains(Text(row, "id"))
                }).ToArray();
                return new { status = "ready", name = Text(plan, "nombre"), revision = Text(plan, "version") ?? revision, courses = list };
            }
            var customCourses = plan.GetProperty("rows").EnumerateArray().Select((row, index) => new
            {
                id = $"u-{custom}-{index + 1}",
                code = Text(row, "code") ?? "", name = Text(row, "name") ?? "", credits = Number(row, "credits"),
                cycle = (int)Number(row, "cycle"), requirements = Text(row, "requirements") ?? "",
                approved = approved.Contains($"u-{custom}-{index + 1}")
            }).ToArray();
            return new { status = "ready", name = Text(plan, "career_name"), revision = custom, courses = customCourses };
        }
        finally { mutex.Release(); }
    }

    private async Task<JsonDocument?> GetCatalog(string institution, string? carrera, string? revision, string? custom)
    {
        if (custom is not null && (revision is null || revision == custom))
            return await First("custom_curricula", "career_name,rows", "id=eq." + Uri.EscapeDataString(custom));

        if (institution == "esan" && custom is null && carrera is not null && PathKey().IsMatch(carrera))
        {
            string directory = Path.Combine(AppContext.BaseDirectory, "catalogs", carrera);
            string? path = revision is not null && PathKey().IsMatch(revision) ? Path.Combine(directory, revision + ".json") :
                revision is null && Directory.Exists(directory) ? Directory.EnumerateFiles(directory, "*.json").SingleOrDefault() : null;
            if (path is not null && File.Exists(path))
            {
                var catalog = JsonDocument.Parse(await File.ReadAllTextAsync(path));
                var root = catalog.RootElement;
                if (Text(root, "key") == carrera && Text(root, "institutionId") == institution &&
                    (revision is null || Text(root, "version") == revision)) return catalog;
                catalog.Dispose();
            }
        }

        if (revision is null || carrera is null) return null;
        string filter = $"institution_id=eq.{Uri.EscapeDataString(institution)}&career_key=eq.{Uri.EscapeDataString(carrera)}&version=eq.{Uri.EscapeDataString(revision)}";
        using var row = await First("curriculum_versions", "catalog", filter);
        return row is null ? null : JsonDocument.Parse(row.RootElement.GetProperty("catalog").GetRawText());
    }

    private async Task<JsonDocument?> First(string table, string select, string filter)
    {
        using var response = await Request(HttpMethod.Get, $"rest/v1/{table}?select={select}&{filter}&limit=1", authenticated: true);
        response.EnsureSuccessStatusCode();
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.GetArrayLength() == 0 ? null : JsonDocument.Parse(document.RootElement[0].GetRawText());
    }

    private async Task EnsureSession()
    {
        if (accessToken is not null && expires > DateTimeOffset.UtcNow.AddSeconds(45)) return;
        if (refreshToken is null) throw new InvalidOperationException("Inicia sesión para consultar tu malla.");
        using var response = await Request(HttpMethod.Post, "auth/v1/token?grant_type=refresh_token", new { refresh_token = refreshToken });
        if (response.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.Unauthorized)
        {
            ClearSession();
            return;
        }
        await ReadSession(response);
    }

    private async Task ReadSession(HttpResponseMessage response)
    {
        response.EnsureSuccessStatusCode();
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var value = document.RootElement;
        string? id = Text(value.GetProperty("user"), "id");
        string? access = Text(value, "access_token");
        string? refresh = Text(value, "refresh_token");
        if (!Guid.TryParse(id, out _) || access is null || refresh is null) throw new InvalidOperationException("La cuenta no devolvió una sesión válida.");
        userId = id;
        email = Text(value.GetProperty("user"), "email");
        accessToken = access;
        refreshToken = refresh;
        expires = DateTimeOffset.UtcNow.AddSeconds(value.GetProperty("expires_in").GetInt32());
        if (remember)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(tokenPath)!);
            string next = tokenPath + ".tmp";
            await File.WriteAllBytesAsync(next, ProtectedData.Protect(Encoding.UTF8.GetBytes(refreshToken), null, DataProtectionScope.CurrentUser));
            File.Move(next, tokenPath, overwrite: true);
        }
        else File.Delete(tokenPath);
    }

    private async Task<HttpResponseMessage> Request(HttpMethod method, string path, object? body = null, bool authenticated = false)
    {
        if (endpoint is null || publishableKey is null) throw new InvalidOperationException("Esta compilación no tiene configurada la cuenta de Lyra.");
        using var request = new HttpRequestMessage(method, new Uri(endpoint, path));
        request.Headers.Add("apikey", publishableKey);
        if (authenticated)
        {
            if (accessToken is null) throw new InvalidOperationException("Tu sesión venció. Vuelve a conectar tu cuenta.");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        }
        if (body is not null) request.Content = JsonContent.Create(body);
        return await http.SendAsync(request);
    }

    public async Task Logout()
    {
        await mutex.WaitAsync();
        try
        {
            if (accessToken is not null)
            {
                try { using var _ = await Request(HttpMethod.Post, "auth/v1/logout?scope=local", authenticated: true); }
                catch (HttpRequestException) { }
                catch (TaskCanceledException) { }
            }
            ClearSession();
        }
        finally { mutex.Release(); }
    }

    private void ClearSession()
    {
        refreshToken = accessToken = userId = email = null;
        remember = false;
        File.Delete(tokenPath);
    }

    public void Dispose()
    {
        http.Dispose();
        assistantHttp.Dispose();
    }
    private static string? Text(JsonElement value, string key) =>
        value.TryGetProperty(key, out var property) && property.ValueKind == JsonValueKind.String ? property.GetString() : null;
    private static decimal Number(JsonElement value, string key) =>
        value.TryGetProperty(key, out var property) && (property.ValueKind == JsonValueKind.Number && property.TryGetDecimal(out var number) ||
            property.ValueKind == JsonValueKind.String && decimal.TryParse(property.GetString(), System.Globalization.CultureInfo.InvariantCulture, out number)) ? number : 0;

    [GeneratedRegex("^https://[a-z0-9]+\\.supabase\\.co/?$")] private static partial Regex ProjectUrl();
    [GeneratedRegex("^sb_publishable_[A-Za-z0-9_-]+$")] private static partial Regex PublishableKey();
    [GeneratedRegex("^[a-zA-Z0-9_-]+$")] private static partial Regex PathKey();
}
