using System.Speech.Recognition;

namespace Lyra.Notch;

internal sealed class VoiceCommands : IDisposable
{
    private static readonly string[] Phrases =
    [
        "abre el asistente", "abre hoy", "abre mi horario", "abre tareas", "abre la malla", "abre ajustes", "abre controles",
        "inicia focus", "pausa focus", "reanuda focus", "pausa la música", "reanuda la música", "siguiente canción",
        "sube el volumen", "baja el volumen", "silencia el volumen", "sube el brillo", "baja el brillo"
    ];
    private SpeechRecognitionEngine? recognizer;

    public event Action<string>? Recognized;
    public event Action<string>? Stopped;

    public object Configure(string mode)
    {
        Dispose();
        if (mode == "off") return new { mode };
        if (mode is not "push" and not "wake") throw new InvalidOperationException("Modo de voz no válido.");
        var language = SpeechRecognitionEngine.InstalledRecognizers()
            .FirstOrDefault(r => r.Culture.TwoLetterISOLanguageName == "es")
            ?? throw new InvalidOperationException("Instala el reconocimiento de voz en español en Configuración de Windows.");
        recognizer = new SpeechRecognitionEngine(language);
        try
        {
            var builder = new GrammarBuilder { Culture = language.Culture };
            if (mode == "wake") builder.Append(new Choices("Lyra", "Lira"));
            builder.Append(new Choices(Phrases));
            recognizer.LoadGrammar(new Grammar(builder) { Name = "Comandos de Lyra", Priority = 10 });
            var freeSpeech = new GrammarBuilder { Culture = language.Culture };
            if (mode == "wake") freeSpeech.Append(new Choices("Lyra", "Lira"));
            freeSpeech.AppendDictation();
            bool acceptsDictation = true;
            try { recognizer.LoadGrammar(new Grammar(freeSpeech) { Name = "Solicitudes de Lyra" }); }
            catch (Exception error) when (error is ArgumentException or InvalidOperationException or NotSupportedException or System.Runtime.InteropServices.COMException)
            {
                acceptsDictation = false;
            }
            recognizer.SetInputToDefaultAudioDevice();
            recognizer.InitialSilenceTimeout = TimeSpan.FromSeconds(6);
            var engine = recognizer;
            recognizer.SpeechRecognized += (_, args) =>
            {
                if (engine != recognizer || args.Result.Confidence < 0.60) return;
                Recognized?.Invoke(args.Result.Text);
            };
            recognizer.RecognizeCompleted += (_, args) =>
            {
                if (engine != recognizer) return;
                if (args.Error is not null) Stopped?.Invoke("Windows interrumpió el reconocimiento de voz.");
                else if (mode == "push") Stopped?.Invoke("");
            };
            recognizer.RecognizeAsync(mode == "wake" ? RecognizeMode.Multiple : RecognizeMode.Single);
            return new { mode, acceptsDictation };
        }
        catch
        {
            Dispose();
            throw;
        }
    }

    public void Dispose()
    {
        var engine = recognizer;
        recognizer = null;
        if (engine is null) return;
        engine.RecognizeAsyncCancel();
        engine.Dispose();
    }
}
