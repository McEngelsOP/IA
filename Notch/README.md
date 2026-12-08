# Lyra Campus Notch

Prototipo de escritorio para Windows 11. Abre `lyra_campus_windows_11_v3.html` en Chromium o Edge. `Alt+L` abre el panel y `Ctrl+K` abre la paleta de comandos. El HTML funciona como archivo local y guarda sus datos en el navegador.

## Datos de Lyra

En **Malla curricular → Importar Markdown**, selecciona un archivo exportado desde Lyra. El notch muestra los cursos, créditos y requisitos por ciclo. La consulta es local. Para ver el progreso de tu cuenta, abre **Mi carrera en Lyra**. En **Ajustes** está el acceso a **Mi semestre**.

El parser del portal se incluye en el HTML para conservar su funcionamiento sin conexión. Después de un cambio al parser en `src/features/institutions/curriculumMarkdown.js`, actualiza la copia con `node Notch/scripts/sync-curriculum-parser.mjs` desde la raíz del repositorio.

## Pruebas

Con Node 22 o superior y Python con Selenium y Chromium o Chrome, ejecuta desde la raíz del repositorio.

```sh
node --test Notch/tests/unit_logic.test.mjs
python Notch/tests/e2e_browser.py
python Notch/tests/adaptive_browser.py
```

Las pruebas de navegador levantan un servidor local. La matriz cubre tamaños, modos laterales, pestañas, persistencia y los mensajes del puente Tauri simulado. La distribución como aplicación de Windows y la detección nativa de primer plano siguen pendientes. El prototipo funciona sin variables de entorno.
