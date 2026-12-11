# Página promocional de Lyra

Página en español que presenta la malla, la planificación y las herramientas de estudio. La apertura permite probar el escritorio Windows de Lyra, con su barra de tareas, ventanas y el Notch v24 con Cat v2.

## Desarrollo

Ejecuta estos comandos desde la raíz del repositorio.

```sh
npm install
npm run dev
```

Abre `/Pagina%20promocional/index.html` en el servidor local de Vite. `npm run build` genera `dist/Pagina promocional/index.html`. La configuración de Vercel ofrece el alias `/promocional`.

Los botones «Abrir Lyra» llevan a `/inicio` de producción. El atributo opcional `data-app-url` en `<body>` permite cambiar ese destino. La captura de la malla apunta a la ruta pública `/mi-carrera`. [Inicio de Lyra](https://lyra.hernandengels.workers.dev/inicio)

## Archivos y recursos

| Ruta | Contenido |
| --- | --- |
| `index.html` | Contenido, demostraciones, descargas y preguntas frecuentes. |
| `styles.css`, `motion.css` | Diseño adaptable y transiciones que respetan la preferencia de movimiento reducido. |
| `script.js` | Navegación, personalización y coordinación entre las demos. |
| `desktop-demo.js`, `desktop-demo.css` | Escritorio, barra de tareas y herramientas académicas de ejemplo. |
| `notch-demo.js`, `notch-frame.js` | Componente del Notch y comunicación con el escritorio. |
| `notch-preview.html`, `notch-preview.css`, `notch-*.js` | Interfaz y animaciones adaptadas del HTML v24 Cat v2. Se ejecutan en un iframe aislado con datos de ejemplo. |
| `assets/lyra-wordmark.svg`, `assets/mark.svg` | Identidad gráfica de `src/shared/lib/lyraBrand.js`. |
| `assets/lyra-pigeon.svg` | Fotograma SVG de la paloma de `src/shared/assets/lyraCompanion.js`. |
| `assets/notch-cat.webp` | Fotograma extraído directamente del canvas Cat v2 del HTML v24 aportado por el usuario. Procedencia en `assets/notch-cat.webp.json`. |
| `assets/notch-cat-poses.webp` | Poses En reposo, En Focus y Celebrando, extraídas del canvas Cat v2 del mismo prototipo. Procedencia en `assets/notch-cat-poses.webp.json`. |
| `assets/portal-malla-visitante.webp` | Captura de Mi carrera en modo visitante tomada en `Pruebas` (`c5b8c58`), con Programación I seleccionado. |
| `assets/login-landscape.webp` | Paisaje reutilizado de `public/login-landscape.webp`. Procedencia en `assets/login-landscape.webp.json`. |
| `PRODUCT.md`, `DESIGN.md` | Contexto y diseño de esta página. |

## Prueba en navegador

Las simulaciones funcionan localmente con datos de ejemplo, sin acceder a cuentas privadas, guardar cambios ni llamar a proveedores de IA.

- Revisa a 320, 390, 768, 1024 y 1440 px. Comprueba el encuadre del escritorio, la barra de tareas, la captura de Mi carrera y las descargas.
- Abre Mi carrera, Mi semestre, Mod Focus o Asistente desde Inicio o la barra de tareas. Prueba minimizar, maximizar, restaurar y cerrar la ventana. Abre el Notch desde el borde superior y prueba En reposo, Resumen y Panel.
- En Mascota y temas, activa Acariciar, Estudiar y Celebrar para ver a Cat v2. Alterna Claro y Oscuro y los acentos rosa, lavanda y menta. La elección se refleja en la demo.
- En Malla, marca cursos para cambiar los créditos. En Asesor IA, alterna las respuestas de ejemplo. En Focus, inicia desde el notch, pausa y continúa desde la tarjeta y reinicia el reloj. En Texto → tareas, envía líneas de ejemplo y marca un pendiente.
- En móvil, abre y recorre el menú con el teclado. Comprueba que Escape restaura el foco y que las preguntas frecuentes se abren y cierran con Enter o Espacio.
