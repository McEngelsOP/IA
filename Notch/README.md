# Lyra Notch para Windows

[Descargar Lyra Notch para Windows 11 x64](https://github.com/McEngelsOP/IA/releases/tag/lyra-notch-windows-preview.1)

Instala **Lyra-Notch-Windows-x64-Setup.exe** y abre **Lyra Notch** desde Inicio. La píldora aparece en el borde de la pantalla. Haz clic o usa **Alt+L** para abrir el panel. El botón **⏻** del panel cierra el proceso. También puedes usar el clic derecho sobre la píldora para abrir Ajustes.

La compilación incluye el runtime de .NET. Si Windows no tiene [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/#download-section), instálalo antes de abrir Lyra. Esta vista previa se distribuye sin firma de código.

## Funciones de escritorio

- **Ventana y apariencia.** Píldora o barra fina, apertura por clic o por hover, monitor, borde superior o inferior, desplazamiento, color, tamaño, barras laterales de la píldora y atajo global.
- **Focus.** La barra muestra el progreso y cambia de color en el descanso. En Ajustes puedes elegir si se abre el panel automáticamente al comenzar un descanso, al continuar o al terminar una sesión.
- **Controles.** Música con reproducción, pausa, anterior y siguiente. Volumen general, brillo cuando Windows o DDC/CI lo ofrece, consumo del PC y de Lyra con WebView2, y accesos opcionales a herramientas de Windows. Las métricas se actualizan mientras Controles está visible.
- **Voz.** Añade el reconocimiento de voz en español en Configuración de Windows. En Ajustes puedes usar pulsar para hablar o activar la escucha de una frase como «Lyra, pausa la música». La gramática ejecuta comandos concretos en el equipo. El modelo generativo integrado queda para otra versión.
- **Cuenta.** En Ajustes puedes conectar tu cuenta por correo y contraseña para ver la malla asignada y los cursos aprobados. Si eliges mantener la sesión, Windows protege el token de renovación con DPAPI. La consulta de la malla es de lectura. El importador Markdown sigue disponible en modo local.

## Compilar y probar

Desde `Notch/`, con Node 22 o superior, el SDK de .NET 10 y Python con Selenium y Chromium o Chrome:

```sh
node --use-env-proxy scripts/configure-desktop-account.mjs
dotnet publish windows/Lyra.Notch.csproj -c Release -r win-x64 --self-contained true -o dist/windows
node --test tests/*test.mjs
python tests/e2e_browser.py
python tests/adaptive_browser.py
python tests/desktop_browser.py
```

La configuración de cuenta usa solo la URL y la clave **pública** del portal. Puedes pasarlas como `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` si cambia el despliegue. El instalador se genera con NSIS:

```sh
makensis -DPUBLISH_DIR=dist/windows -DSETUP_FILE=Lyra-Notch-Windows-x64-Setup.exe windows/installer.nsi
```

Las pruebas Chromium simulan el puente nativo. Para validar hardware y consumo real, ejecuta los pasos de [prueba en Windows](docs/windows-validation.md).

## Vista previa web

Esta versión recupera la interfaz negra del prototipo. La barra superior abre el panel al pasar el cursor y lo cierra al salir, salvo que esté anclado. En Malla se puede cambiar entre Grafo y Tradicional.

```sh
node --use-env-proxy scripts/configure-desktop-account.mjs
node web/serve.mjs
```

**Herramientas** reúne el reproductor local, portapapeles de sesión, acceso a Focus, clima por ciudad, métricas del navegador, captura y Bluetooth. Activa o desactiva cada módulo desde **Ajustes → Módulos**. Los controles del PC como volumen global y brillo quedan en la app Windows. Bluetooth y captura necesitan permisos y compatibilidad del navegador.

El servidor usa el puerto 3000 por defecto. Abre `/v8/` para evaluar el diseño v8 con la mascota. Su tamaño y actitud se cambian en **Ajustes → Apariencia**. La ruta `/` abre la vista previa anterior.

La cuenta es opcional para probar la interfaz con los datos de ejemplo. En v8, tras iniciar sesión con correo o código universitario, se sincronizan la malla asignada, el avance y los eventos y tareas del calendario del portal en modo de lectura. **Puedo llevar** comprueba los prerrequisitos y créditos aprobados que aparecen en el catálogo. La sesión se renueva en el mismo navegador hasta pulsar **Cerrar sesión**, borrar los datos del sitio o perder la autorización del portal.

Activa la voz manualmente y mantén la pestaña visible. Los comandos claros se procesan al instante. En los modos **Mi clave API** y **Servicio de Lyra**, el modelo intenta clasificar frases ambiguas. Si hace falta confirmar, el Notch muestra **Tarea** y **Pregunta**. Una tarea dictada abre un borrador editable. **Notas rápidas** guarda las notas en el navegador.

```sh
node --test tests/preview_logic.test.mjs
python tests/preview_browser.py
```

## Prototipo HTML

`lyra_campus_windows_11_v3.html` se puede abrir por separado en Chromium o Edge. El HTML funciona localmente y conserva la importación de mallas en Markdown. Después de cambiar el parser del portal, sincroniza su copia con `node scripts/sync-curriculum-parser.mjs`.

### Asistente y voz

- **Asistente básico** mantiene las recomendaciones de Lyra sin proveedor externo.
- **Modelo local** requiere Ollama ejecutándose en Windows. Desde Asistente → Modelo local, usa **Descargar modelo** y consulta el estado. Qwen 2.5 1.5B se descarga al equipo y se usa a través de `127.0.0.1:11434`. Lyra envía al modelo la conversación, hasta diez títulos y fechas de tareas pendientes y los minutos de Focus. El modelo se conserva cargado durante un minuto después de cada respuesta.
- **Mi clave API** admite Gemini, Groq y OpenRouter mediante Mi IA del portal. Conecta tu cuenta y guarda una clave para activar el modo personal. Si ya tienes una clave, usa **Activar en mi cuenta**. La clave se envía al servicio de cuenta existente y se administra desde Mi IA, sin guardarla en el almacenamiento del navegador.
- **Servicio de Lyra** utiliza el acceso y las cuotas que ya tenga la cuenta en el portal. **Activar en mi cuenta** cambia también el modo del portal. Los planes de pago y el cobro siguen pendientes.
- **Activar voz** permite usar «Lyra» desde cualquier pestaña del Notch en navegadores compatibles. Actívalo una vez y deja la página visible. En Windows, activa Ajustes → Módulos → Voz en español → **«Lyra» y un comando**. Con dictado disponible, «Lyra, añade una tarea revisar química» prepara el título para confirmar con **Añadir**, y «Lyra, ¿qué clase tengo mañana?» se envía al modo del asistente seleccionado. Los comandos como «Lyra, inicia Focus» se ejecutan directamente.
