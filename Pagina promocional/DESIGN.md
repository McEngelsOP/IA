---
name: Lyra — Página promocional
description: Escritorio interactivo y herramientas académicas con la identidad de Lyra.
colors:
  bg: "#0b0b0c"
  surface: "#17151b"
  ink: "#f5f5f7"
  muted: "#bdb5c1"
  line: "#39323e"
  control: "#82728a"
  accent: "#ef8cf0"
  accent-ink: "#28152a"
  accent-hover: "#ffc0fc"
  lavender: "#292132"
  rose: "#342338"
  benefit-band: "#eeb1ef"
  benefit-ink: "#2c1730"
  platform-bg: "#251c29"
  platform-line: "#614667"
  notch-dark: "#09090b"
  notch-dark-panel: "#18181a"
  notch-light: "#f5f5f5"
  notch-light-panel: "#eae6ec"
  notch-light-ink: "#111113"
  notch-lavender: "#cab2f9"
  notch-mint: "#a9e4cc"
typography:
  display:
    fontFamily: "Rubik, Arial, sans-serif"
    fontSize: "clamp(3.05rem, 7.25vw, 6rem)"
    fontWeight: 600
    lineHeight: .99
    letterSpacing: "-.034em"
  headline:
    fontFamily: "Rubik, Arial, sans-serif"
    fontSize: "clamp(2.2rem, 4.3vw, 3.65rem)"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "-.034em"
  title:
    fontFamily: "Rubik, Arial, sans-serif"
    fontSize: "clamp(1.4rem, 2.55vw, 2rem)"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "-.034em"
  body:
    fontFamily: "Rubik, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  button:
    fontFamily: "Rubik, Arial, sans-serif"
    fontSize: ".89rem"
    fontWeight: 600
    lineHeight: 1.3
rounded:
  surface: "18px"
  demo: "13px"
  field: "9px"
  capsule: "999px"
  notch-compact: "19px"
  notch-glance: "27px"
  notch-panel: "37px"
spacing:
  section: "clamp(64px, 8vw, 112px)"
  hero-demo-gap: "clamp(25px, 4vw, 50px)"
  tool-padding: "clamp(17px, 3vw, 29px)"
  demo-padding: "clamp(12px, 2vw, 19px)"
  content-max: "1120px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.capsule}"
    padding: "10px 20px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.capsule}"
    padding: "10px 20px"
  platform-link:
    backgroundColor: "{colors.platform-bg}"
    textColor: "{colors.ink}"
    rounded: "{rounded.capsule}"
    padding: "5px 13px"
  text-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "9px 10px"
    width: "100%"
  tool-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.surface}"
    padding: "{spacing.tool-padding}"
  demo-card:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.ink}"
    rounded: "{rounded.demo}"
    padding: "{spacing.demo-padding}"
  notch-island:
    backgroundColor: "{colors.notch-dark}"
    textColor: "{colors.ink}"
    rounded: "0 0 37px 37px"
  notch-summary:
    backgroundColor: "{colors.notch-dark-panel}"
    textColor: "{colors.ink}"
    rounded: "11px"
    padding: "9px 12px"
---

# Design System: Lyra — Página promocional

## Overview

**Creative North Star: "Tu semestre, siempre a mano"**

La página combina la identidad del portal de Lyra con una apertura centrada. Bajo el titular, los accesos a la web, Windows y Android preceden a un escritorio interactivo con el paisaje del portal, la paloma y Lyra Notch.

La franja rosa da paso al relato académico. Las tarjetas de herramientas reúnen una explicación y un ejemplo. La personalización presenta las poses de Cat v2 junto al selector de tema y acento del notch.

**Key Characteristics:**

- Fondo casi negro y acento rosa de Lyra.
- Apertura centrada con descargas y una escena de escritorio interactiva.
- Marca, paisaje y paloma del repositorio. Cat v2 del prototipo.
- Cuatro tarjetas académicas en una cuadrícula y controles de apariencia del notch.

## Colors

### Primary

El rosa marca la segunda línea del titular, las acciones principales y el foco de la página. La franja rosa clara separa el escritorio del relato académico.

### Secondary

Lavanda profunda y ciruela elevan los controles, las tarjetas de descarga y el cierre. El notch ofrece acentos rosa, lavanda y menta. Sus temas oscuro y claro ajustan el fondo, el texto y el color de énfasis del panel.

### Neutral

El fondo casi negro, las superficies carbón y sus bordes delimitan los ejemplos. Los títulos usan tinta clara y las explicaciones un gris lila.

## Typography

Rubik usa archivos WOFF locales de pesos 400 y 600, con Arial como respaldo. Los titulares son fluidos, semibold y de interletraje cerrado. El cuerpo usa peso 400 y los relojes muestran números tabulares.

## Layout

El contenedor tiene un máximo de 1120px. Los márgenes laterales son de 48px en escritorio, 32px hasta 960px, 18px hasta 760px y 14px hasta 520px. El titular y los accesos se centran sobre una escena que ocupa todo el contenedor. La barra de navegación es fija al llegar al borde superior.

Las herramientas forman una cuadrícula de 12 columnas con tarjetas alternadas de 7 y 5 columnas. Hasta 760px las herramientas, la personalización, el índice de funciones y la FAQ pasan a una columna. Hasta 520px también se apilan pasos y descargas, y los beneficios quedan en dos columnas. La altura mínima de la escena varía entre 360 y 505px en escritorio y es de 390px hasta 760px.

## Elevation & Depth

El marco, la barra superior y un degradado sobre el paisaje definen el escritorio. La sombra del notch lo separa de la escena. El ancho y las esquinas del notch cambian en .32s con la curva `cubic-bezier(.16, 1, .3, 1)`. El ajuste de movimiento reducido deja las transiciones en 0s y conserva el desplazamiento inmediato.

## Shapes

Las acciones y los controles de tamaño adoptan forma de cápsula. Las tarjetas exteriores usan un radio de 18px y las demos interiores, de 13px. El notch se ancla bajo la barra del escritorio y amplía sus esquinas inferiores al pasar de En reposo a Resumen y Panel.

## Components

- **Acciones y navegación.** Botón principal rosa, variante delineada y enlaces de descarga con iconos de Windows y Android. Hasta 760px, el botón Menú abre la navegación. Escape la cierra y devuelve el foco al botón.
- **Escritorio y Lyra Notch.** Empieza en En reposo. La cabecera recorre sus tres tamaños y el ratón permite previsualizar el resumen. Los accesos del escritorio abren Hoy, Horario o Focus directamente. Escape pliega el panel y restaura el foco en la cabecera.
- **Demostraciones.** Malla, asesor, Focus y pendientes aparecen como tarjetas visibles, con resultados y controles propios. Focus comparte su cuenta regresiva entre la tarjeta y el notch.
- **Personalización.** Los botones de tema y color usan `aria-pressed` y aplican los cambios a la muestra y al notch. La página conserva el fondo oscuro en ambos temas del panel.
- **Preguntas frecuentes.** Las respuestas usan `details` y `summary`. El icono de suma gira al abrirse y el foco permanece visible.

## Do's and Don'ts

### Do:

- Conserva la marca, el paisaje y la paloma del portal y las poses Cat v2 del prototipo.
- Mantén el escritorio debajo del titular y de los accesos a Windows y Android.
- Conserva el foco visible, el texto de estado y los atributos de selección.

### Don't:

- Evita extender el selector de tema del notch al resto de la página.
- Evita que el color sea la única señal de selección.
