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
  benefit-band: "#19151b"
  notch-lavender: "#cab2f9"
  notch-mint: "#a9e4cc"
typography:
  display:
    fontFamily: "Rubik, Arial, sans-serif"
    fontSize: "clamp(2.55rem, 4.25vw, 4.25rem)"
    fontWeight: 600
    lineHeight: 1.01
    letterSpacing: "-.037em"
  headline:
    fontFamily: "Rubik, Arial, sans-serif"
    fontSize: "clamp(2.2rem, 4.3vw, 3.65rem)"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "-.034em"
  title:
    fontFamily: "Rubik, Arial, sans-serif"
    fontSize: "clamp(1.45rem, 2.7vw, 2.4rem)"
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
  surface: "16px"
  field: "9px"
  action: "10px"
spacing:
  section: "clamp(52px, 7.3vw, 108px)"
  hero-demo-gap: "clamp(28px, 5.4vw, 76px)"
  tool-padding: "clamp(22px, 4vw, 48px)"
  demo-padding: "clamp(16px, 3vw, 28px)"
  content-max: "1240px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.action}"
    padding: "10px 18px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.action}"
    padding: "10px 18px"
  platform-link:
    textColor: "{colors.muted}"
    padding: "0 4px"
  text-field:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "9px 10px"
    width: "100%"
  demo-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.surface}"
    padding: "{spacing.demo-padding}"
---

# Design System: Lyra — Página promocional

## Overview

**Creative North Star: "Tu semestre, siempre a mano"**

El titular y los accesos a la web, Windows y Android acompañan al escritorio interactivo. El paisaje del portal enmarca la demo de Windows, con el notch del prototipo anclado al borde superior.

La franja de beneficios lleva a una captura real de la malla en el modo invitado. Cada fila de herramientas reúne una explicación y un ejemplo. La personalización permite interactuar con Cat v2 y elegir el tema y el acento del notch.

**Key Characteristics:**

- Fondo casi negro y acento rosa de Lyra.
- Apertura asimétrica en escritorio con descargas y una escena interactiva.
- Marca, paisaje y paloma del repositorio. Cat v2 del prototipo.
- Cuatro demostraciones académicas en filas y controles de apariencia del notch.

## Colors

### Primary

El rosa marca la segunda línea del titular, las acciones principales y el foco de la página. En la franja carbón, los marcadores rosas identifican los beneficios.

### Secondary

Lavanda profunda y ciruela elevan los controles, las tarjetas de descarga y el cierre. El notch ofrece acentos rosa, lavanda y menta. Sus temas oscuro y claro ajustan el fondo, el texto y el color de énfasis del panel.

### Neutral

El fondo casi negro, las superficies carbón y sus bordes delimitan los ejemplos. Los títulos usan tinta clara y las explicaciones un gris lila.

## Typography

Rubik usa archivos WOFF locales de pesos 400 y 600, con Arial como respaldo. Los titulares son fluidos, semibold y de interletraje cerrado. El cuerpo usa peso 400 y los relojes muestran números tabulares.

## Layout

El contenedor tiene un máximo de 1240px. Los márgenes laterales son de 48px en escritorio, 28px hasta 960px y 18px hasta 780px. El titular y los accesos quedan a la izquierda de la escena a partir de 961px. En tamaños más estrechos aparecen encima. La barra de navegación permanece visible al llegar al borde superior.

Las herramientas usan filas con la descripción a la izquierda y el ejemplo a la derecha. Hasta 780px, las herramientas, la captura de la malla, la personalización, el índice de funciones y la FAQ pasan a una columna. Hasta 520px, los pasos y las descargas también se apilan y los beneficios quedan en dos columnas. El marco del escritorio mide de 410 a 465px de alto y, hasta 520px de ancho, de 445 a 505px.

## Elevation & Depth

El marco, el sombreado del paisaje y la barra inferior definen el escritorio. El notch conserva la transición de tamaño del prototipo. La página y la demo respetan la preferencia de movimiento reducido.

## Shapes

Las acciones usan un radio de 10px y los controles de tamaño, de 9px. Las superficies de las demos académicas y el marco del escritorio usan 16px. El notch se ancla al borde superior del escritorio y adapta sus esquinas inferiores al pasar de En reposo a Resumen y Panel.

## Components

- **Acciones y navegación.** Botón principal rosa, variante delineada y enlaces de descarga con iconos de Windows y Android. Hasta 780px, el botón Menú abre la navegación. Escape la cierra y devuelve el foco al botón.
- **Escritorio y Lyra Notch.** Empieza en En reposo. La cabecera recorre sus tres tamaños y el ratón permite previsualizar el resumen. Los accesos del escritorio abren Mi carrera, Mi semestre, Mod Focus y Asistente. Escape pliega el panel y restaura el foco en la cabecera.
- **Demostraciones.** Malla, asesor, Focus y pendientes aparecen como demostraciones en filas, con resultados y controles propios. Focus comparte su cuenta regresiva entre la demostración y el notch.
- **Personalización.** Acariciar, Estudiar y Celebrar cambian la vista de Cat v2. Los botones de tema y color usan `aria-pressed` y aplican los cambios a la muestra y al notch. La página conserva el fondo oscuro en ambos temas del panel.
- **Preguntas frecuentes.** Las respuestas usan `details` y `summary`. El icono de suma gira al abrirse y el foco permanece visible.

## Do's and Don'ts

### Do:

- Conserva la marca, el paisaje y la paloma del portal y las poses Cat v2 del prototipo.
- Mantén el escritorio junto al titular y los accesos en escritorio. En pantallas estrechas, sitúalo debajo del texto.
- Conserva el foco visible, el texto de estado y los atributos de selección.

### Don't:

- Evita extender el selector de tema del notch al resto de la página.
- Evita que el color sea la única señal de selección.
