# Lyra Campus Beta — Especificación de Arquitectura (Enfoque A)

## 1. Objetivo y Alcance
Reestructurar `lyra_campus_windows_11_v3.html` como un único archivo HTML 100% autocontenido offline (compatible con Tauri 2 y navegadores de escritorio) con arquitectura en capas desacopladas (`LyraCore`, `LyraStore`, `CatV2Engine`, `NotchShell`, `PanelRenderers`, `QALab`), manteniendo un respaldo fiel de la v3 original en `lyra_campus_windows_11_v3.backup.html`.

## 2. Eliminación obligatoria del apartado de despliegue y scrollbar lateral
- **Eliminar del DOM y lógica**: `#sidebarOptionsDrawer`, `#toggleOptionsBarBtn` ("Barra de opciones"), `is-windowed`, `navVisibleRows`, `applyNavWindow` y `optionsBarExpanded`.
- **Navegación directa y scroll invisible fluido**:
  - `#sidebarNav` muestra los ítems directamente bajo el bloque de `Cat_v2`.
  - Cuando la altura del panel sea reducida (`Mini`, `Sutil`, o `Cat_v2` grande), `#sidebarNav` permite desplazamiento suave con rueda del mouse y touchpad (`overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none`) ocultando completamente la scrollbar física (`::-webkit-scrollbar { display: none; }`).
  - Indicador visual sutil por máscara/gradiente (`has-scroll-top`, `has-scroll-bottom`) cuando exista contenido oculto arriba o abajo.

## 3. Shell del Notch sin colisiones y Paleta Rápida
- Reemplazar `.level2-top-controls` flotante (`position: absolute`) por una barra superior dedicada `.level2-topbar` dentro de la columna derecha `.level2-right-col`:
  - Izquierda: `#compactTabStrip` en modo `Solo gato`, o contexto rápido + acceso `Ctrl+K` en modos `Completa`/`Compacta`.
  - Derecha: botones de vista lateral, bloqueo rápido, anclar y contraer.
  - Garantiza **cero solapamiento** de controles contra títulos, badges o chips en todos los 6 tamaños (`Mini` a `Panorámico`) y 3 modos laterales.
- **Nivel 0 / Nivel 1**: Nivel 1 añade acciones directas rápidas (Play/Pause Focus + indicador urgente + Anclar/Abrir).
- **Paleta de Comandos (`Ctrl+K` / `Alt+K`)**: salto instantáneo entre secciones, acciones Focus, creación rápida y controles del Notch.

## 4. Motor Procedural `Cat_v2` (Fiel a 1.jpg–7.jpg)
- Refinar `drawCatV2` alineado con las referencias visuales:
  - `idle` (`1.jpg`), `thinking` (`2.jpg`: espirales + gotita de sudor + 3 burbujas flotantes), `mischief` (`3.jpg`: ceño marcado inclinado), `dizzy` (`4.jpg`: espirales limpias al agitar cursor), `cozy` (`5.jpg`/`6.jpg`: alitas/patitas esponjosas, mejillas ruborizadas y ondas de vapor), `startled` (`7.jpg`: mancha orgánica + gotitas sueltas + ojos asimétricos + boca sorpresa).
  - Interacciones: hover (`purr`), agitar cursor (`dizzy`), clic simple (despertar o celebrar), doble clic (`cozy`), clic derecho (menú contextual rápido).

## 5. Motores Académicos Puros (`window.LyraCore`)
1. **Tiempo y Calendario (`LyraCore.time`)**: reloj real o simulado (hora + día), calendario mensual dinámico (`buildMonthCalendarMatrix`) con offset Lunes–Domingo real, meses navegables y días con clases + fechas límite.
2. **Tareas (`LyraCore.tasks`)**: curso vinculado, filtros (`pending`, `urgent`, `done`, `all`), búsqueda, orden (`smart`, `deadline`, `priority`, `recent`), edición inline, envío a Focus, y deshacer eliminación en aviso del Notch.
3. **Mod Focus (`LyraCore.focus`)**: vinculación a tarea/curso objetivo, suma de minutos trabajados a la tarea, meta diaria editable, extensión `+5m`, confirmación segura de reinicio, alerta Web Audio opcional offline, barra proporcional 3 segmentos y euforia `>25m`.
4. **Horario e Importador (`LyraCore.schedule`, `LyraCore.importer`)**:
   - Corrección de `parseTimeRangeCell` para soportar `"9:00 am - 11:00 am"` sin dividir en la `"a"` de `"am"`.
   - Parser XLSX multi-hoja (resolución vía `workbook.xml` / `workbook.xml.rels` + fallback `sheet1.xml`, `sharedStrings`, `inlineStr`, `str`, seriales Excel).
   - Navegación por día (`Lun..Dom`), detección de choques (`detectScheduleConflicts`), cálculo de huecos libres futuros (`computeFreeGapsToday`), creación/edición manual de clases, y exportación `.csv`.
5. **Malla Curricular (`LyraCore.curriculum`)**: 11 cursos de Ingeniería en IA en 5 ciclos con créditos, prerrequisitos, desbloqueo en cascada al cambiar estado (`Aprobado`/`En curso`/`Pendiente`), filtros y panel inspector al hacer clic.
6. **Study Advisor (`LyraCore.advisor`)**: análisis multicriterio sobre tareas vencidas/próximas, clases restantes y huecos reales futuros, carga semanal, malla/créditos, progreso Focus y modo offline; historial persistente con botones de acción directa.

## 6. Ajustes de Producto + Lab QA Colapsable + Escritorio Win11 Limpio
- **Ajustes**: controles finales de usuario (6 presets de tamaño, modo lateral, tamaño de `Cat_v2`, comentarios, tamaño dinámico/fijo, auto-contraer, movimiento reducido, sonidos Focus, auto-bloqueo por inactividad real `Off/15m/30m`, exportar/importar/restaurar JSON).
- **Lab / Pruebas QA**: cajón colapsable cerrado por defecto dentro de Ajustes con reloj simulado (hora + día), contexto Escritorio/App, velocidad `30x Demo`, avisos 25m/30m, drops simulados y visibilidad de la barra helper del escritorio.
- **Seguridad DOM**: 0 usos de `innerHTML` con datos dinámicos; toda construcción DOM usa `createElement` + `textContent`.

## 7. Batería de Pruebas
1. `tests/unit_logic.test.mjs` (`node --test`): cobertura exhaustiva de `LyraCore`, parsers CSV/XLSX binarios en memoria, reglas estructurales y regresión de bugs.
2. `tests/e2e_browser.py` (Python + Selenium Chrome headless): matriz de diseño (6 tamaños × 3 modos laterales × 7 secciones), verificación de ausencia de scrollbar/botón lateral y scroll real con rueda, cero errores de consola, y flujos completos de usuario + persistencia.

