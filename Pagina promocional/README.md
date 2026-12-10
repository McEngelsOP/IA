# Página promocional de Lyra

Página en español que presenta la malla, la planificación y las herramientas de estudio. La apertura presenta los accesos a la web, Windows y Android encima de un escritorio interactivo con Lyra Notch.

## Desarrollo

Ejecuta estos comandos desde la raíz del repositorio.

```sh
npm install
npm run dev
```

Abre `/Pagina%20promocional/index.html` en el servidor local de Vite. `npm run build` genera `dist/Pagina promocional/index.html`. La configuración de Vercel ofrece el alias `/promocional`.

Los enlaces web llevan a `/inicio` de producción. El atributo opcional `data-app-url` en `<body>` permite cambiar ese destino para los enlaces de la plataforma. [Inicio de Lyra](https://lyra.hernandengels.workers.dev/inicio)

## Archivos y recursos

| Ruta | Contenido |
| --- | --- |
| `index.html` | Contenido, demostraciones, descargas y preguntas frecuentes. |
| `styles.css` | Página oscura, escritorio adaptable y temas del notch. |
| `script.js` | Navegación, estados del notch, personalización y simulaciones locales. |
| `assets/lyra-wordmark.svg`, `assets/mark.svg` | Identidad gráfica de `src/shared/lib/lyraBrand.js`. |
| `assets/lyra-pigeon.svg` | Fotograma SVG de la paloma de `src/shared/assets/lyraCompanion.js`. |
| `assets/notch-cat.webp` | Fotograma extraído directamente del canvas Cat v2 del HTML v24 aportado por el usuario. Procedencia en `assets/notch-cat.webp.json`. |
| `assets/notch-cat-poses.webp` | Poses En reposo, En Focus y Celebrando, extraídas del canvas Cat v2 del mismo prototipo. Procedencia en `assets/notch-cat-poses.webp.json`. |
| `assets/login-landscape.webp` | Paisaje reutilizado de `public/login-landscape.webp`. Procedencia en `assets/login-landscape.webp.json`. |
| `PRODUCT.md`, `DESIGN.md` | Contexto y diseño de esta página. |

## Prueba en navegador

Las simulaciones funcionan localmente con datos de ejemplo, sin acceder a cuentas privadas, guardar cambios ni llamar a proveedores de IA.

- Revisa a 320, 390, 768 y 1363 px. Comprueba el encuadre del escritorio, las descargas de Windows y Android y la cuadrícula de herramientas.
- Prueba En reposo, Resumen y Panel con los controles de tamaño y la cabecera. Con ratón, entra y sal de la previsualización. Abre Hoy, Horario y Focus desde los accesos del escritorio. Escape pliega el notch y devuelve el foco a la cabecera.
- En Personalización, alterna Claro y Oscuro y los acentos rosa, lavanda y menta. Verifica que la muestra y el escritorio reflejan la misma selección.
- En Malla, marca cursos para cambiar los créditos. En Asesor IA, alterna las respuestas de ejemplo. En Focus, inicia desde el notch, pausa y continúa desde la tarjeta y reinicia el reloj. En Texto → tareas, envía líneas de ejemplo y marca un pendiente.
- En móvil, abre y recorre el menú con el teclado. Comprueba que Escape restaura el foco y que las preguntas frecuentes se abren y cierran con Enter o Espacio.

La revisión se ejecutó en Chromium a 320, 390, 768 y 1363 px. Las comprobaciones automatizadas de axe se superaron en escritorio y móvil con ambos temas del notch.
