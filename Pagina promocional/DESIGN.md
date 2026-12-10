---
name: Lyra — Página promocional
description: La identidad del portal guía un recorrido claro por la planificación y el estudio.
colors:
  bg: "#f5f5f5"
  surface: "#fff"
  ink: "#111113"
  muted: "#545058"
  line: "#dcd7df"
  control: "#817883"
  rose: "#f5e1eb"
  peach: "#f8e9e4"
  accent: "#8a365b"
  lavender: "#ece6f6"
  connected: "#ede8f1"
  selected-ink: "#642643"
  night: "#0b0b0c"
  night-panel: "#18181a"
  night-text: "#f5f5f7"
  night-muted: "#c7c3cb"
  night-focus: "#ef8cf0"
  night-time: "#a9e4cc"
typography:
  display:
    fontFamily: "Rubik, Arial, sans-serif"
    fontSize: "clamp(3.25rem, 6.8vw, 6rem)"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-.034em"
  headline:
    fontFamily: "Rubik, Arial, sans-serif"
    fontSize: "clamp(2.2rem, 4.3vw, 3.65rem)"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "-.034em"
  title:
    fontFamily: "Rubik, Arial, sans-serif"
    fontSize: "clamp(1.45rem, 2.65vw, 2.25rem)"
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
  capsule: "999px"
  notch-compact: "20px"
  notch-glance: "26px"
  notch-panel: "34px"
spacing:
  section: "clamp(64px, 8vw, 112px)"
  hero-gap: "clamp(32px, 5vw, 76px)"
  demo-padding: "clamp(16px, 3vw, 29px)"
  content-max: "1220px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    typography: "{typography.button}"
    rounded: "{rounded.capsule}"
    padding: "10px 20px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.capsule}"
    padding: "10px 20px"
  text-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "9px 10px"
    width: "100%"
  tool-tab:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.capsule}"
    padding: "8px 15px"
  tool-tab-selected:
    backgroundColor: "{colors.rose}"
    textColor: "{colors.selected-ink}"
    rounded: "{rounded.capsule}"
  demo-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.surface}"
    padding: "{spacing.demo-padding}"
  notch-island:
    backgroundColor: "{colors.night}"
    textColor: "{colors.night-text}"
    rounded: "0 0 34px 34px"
  notch-summary:
    backgroundColor: "{colors.night-panel}"
    textColor: "{colors.night-text}"
    rounded: "11px"
    padding: "9px 12px"
---

# Design System: Lyra — Página promocional

## Overview

**Creative North Star: "Tu carrera, a tu ritmo"**

La promoción de Lyra adopta el fondo claro, Rubik y la marca del portal. El titular y las acciones introducen la malla, el semestre y el estudio semanal. La paloma pixel art acompaña la apertura y el cierre.

El prototipo interactivo aparece sobre el paisaje de acceso y conserva su panel oscuro. La jerarquía editorial alterna titulares breves, ejemplos activos y franjas suaves para explicar cómo se conectan las herramientas.

**Key Characteristics:**

- Fondo claro y acentos rosa, durazno y lavanda.
- Rubik autoalojada y titulares semibold.
- Marca del portal y paloma pixel art del repositorio.
- Panel oscuro de Lyra Notch integrado en la apertura.

## Colors

### Primary

La tinta casi negra define los títulos y las acciones principales. El acento ciruela destaca la segunda línea del titular, los enlaces en hover, los créditos y el foco de la página.

### Secondary

Rosa tenue señala la pestaña activa y los pasos. Lavanda aparece en interacciones y franjas de contenido. Durazno identifica la tarjeta de Android y el cierre.

### Neutral

El fondo gris claro sostiene la página en todos los tamaños. Los paneles blancos, el texto secundario y los bordes de baja intensidad organizan las demos. El notch usa su propia escala oscura, con menta para las horas y lila brillante para el foco.

## Typography

Rubik usa archivos WOFF locales de pesos 400 y 600, con Arial como respaldo. La escala fluida y el interletraje cerrado marcan la jerarquía de títulos. El texto corrido usa peso 400 y las acciones, 600. Los relojes muestran números tabulares.

## Layout

El contenedor tiene un máximo de 1220px y márgenes laterales de 48px en escritorio, 32px hasta 960px, 22px hasta 760px y 16px hasta 520px. En escritorio, la apertura reparte texto y notch en columnas `.84fr 1.16fr`. Las funciones y la FAQ mantienen la explicación junto a su contenido.

Hasta 760px la apertura, las demos, el índice de funciones y la FAQ pasan a una columna. Hasta 520px también se apilan beneficios, pasos y descargas. Las pestañas se ajustan en varias líneas. La escena del notch tiene una altura mínima de 385px, 338px hasta 960px y 290px hasta 520px.

## Elevation & Depth

Los bordes y los fondos tonales organizan la página. El notch proyecta una sombra sobre el paisaje y el menú móvil tiene una sombra propia. Las transiciones de ancho y radio del notch duran .36s con la curva `cubic-bezier(.16, 1, .3, 1)`. La preferencia de movimiento reducido deja las transiciones en 0s y conserva el desplazamiento inmediato.

## Shapes

Las acciones y las pestañas usan cápsulas. Las demos, el paisaje y el cierre comparten el radio de superficie. Los campos tienen un radio menor y los pasos usan círculos. El notch está anclado al borde superior y amplía sus esquinas inferiores al pasar de reposo a resumen y a panel.

## Components

- **Acciones y navegación.** Botón principal oscuro, variante delineada y enlaces subrayados para avanzar por la página. El botón Menú aparece hasta 760px. Escape cierra el menú y devuelve el foco a su botón.
- **Pestañas y demos.** La pestaña activa tiene fondo rosa y `aria-selected`. Flechas, Inicio y Fin navegan entre pestañas. Las cuatro demos usan fondos blancos, campos delineados y mensajes de estado junto a los controles.
- **Lyra Notch.** Empieza en Panel. Su botón de cabecera recorre En reposo, Resumen y Panel. Los controles inferiores permiten elegir un estado directamente. Panel incluye Hoy, Horario y Focus. Escape vuelve a En reposo y restaura el foco en la cabecera.
- **Preguntas frecuentes.** Cada respuesta usa `details` y `summary`. El icono de suma gira al abrirse y el foco permanece visible.

## Do's and Don'ts

### Do:

- Usa los recursos de marca del portal y conserva los bordes nítidos de la paloma.
- Mantén la página clara y reserva la escala oscura para el notch.
- Conserva el foco visible, el texto de estado y los atributos de selección.

### Don't:

- Evita aplicar el estilo del notch a las demos académicas.
- Evita que el color sea la única señal de selección.
