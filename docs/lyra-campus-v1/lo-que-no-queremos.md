# Lyra Campus V1 — Lo que NO queremos hacer

**Norma de diseño y criterios de rechazo · 11/12/2026.** Complementa la especificación V1 y el plan maestro de Lyra UI. Aplicable a cambios futuros en Campus, incluidos trabajos de agentes. No autoriza nuevas funcionalidades, cambios de backend ni promoción a producción.

## 1. Desplazamiento, accesibilidad e interacción
- NO mostrar barras de desplazamiento (verticales u horizontales), ni permanentes ni al hacer hover, arrastrar o desplazar. Incluye navegación, tarjetas, tablas, listas, paneles, diálogos y regiones internas; todos los temas, tamaños y apariencias.
- NO bloquear el desplazamiento mediante `overflow: hidden` para ocultar la barra, cortar contenido o sustituir el scroll nativo por una interacción que requiera arrastrar con el ratón. Conservar rueda, touchpad, tacto y teclado; evitar trampas de scroll y desbordamiento horizontal accidental. Ocultar solo la representación mediante CSS estándar y respaldo WebKit.
- NO eliminar foco de teclado ni depender exclusivamente del hover o color. No mostrar subrayados en selectores, pestañas o botones de modo como selección, hover, foco o apertura (incluidos pseudo-elementos, bordes inferiores y sombras equivalentes). Mantener foco accesible; los enlaces semánticos, divisores e indicadores funcionales no quedan prohibidos.
- NO producir saltos de tamaño, iconos deformados, contornos decorativos redundantes ni animaciones que muevan elementos vecinos. Mantener movimiento reducido y objetivos táctiles accesibles.

## 2. Lenguaje visual y composición
- NO limitar el rediseño a cambiar colores, bordes o tamaños de la interfaz anterior. Tampoco reconstruir el producto solo por estética: renovar composición y jerarquía preservando funciones.
- NO llenar la pantalla de tarjetas innecesarias, espacios vacíos, márgenes excesivos, sombras pesadas, gradientes decorativos, patrones ornamentales, iconos gigantes o instrucciones que repitan acciones obvias. Priorizar densidad útil, listas, tablas y jerarquías legibles.
- NO imponer una apariencia sobre otra, convertir el negro elegido en gris/blanco, forzar tema oscuro o eliminar colores semánticos de las funciones. El vidrio es opcional: no sumar niveles de Glassmorfismo, desenfoques costosos ni pérdida de contraste.
- NO copiar marcas, activos, código ni interfaces completas de Mi Malla, Unimalla u otros referentes. Adaptar principios, no clonar productos.

## 3. Navegación, cabecera y ajustes V1
- NO volver a barras laterales flotantes tipo isla, separadas del borde; mantener lateral continuo de 64/246 px en escritorio y drawer móvil. No añadir fondos o contornos individuales al icono seleccionado en apariencia Lyra Campus ni deformar la selección.
- NO duplicar destinos en cabecera, barra lateral y perfil. No añadir Asistente, Buzón o Notificaciones como accesos superiores redundantes. No colocar «Mi perfil» como entrada permanente del lateral ni convertir Organización en navegación horizontal principal.
- NO perder la ruta contextual navegable, el buscador compacto, las acciones del perfil, los grupos de navegación ni las diferencias funcionales entre Horario (clases recurrentes) y Calendario (agenda).
- NO sustituir las tres apariencias aprobadas (Lyra Campus, Classic blanco, Classic negro) por variantes no solicitadas; no añadir modos de selección distintos de Sólido y Suave en Lyra Campus. Respetar independencia del tema.
- NO convertir Ajustes en un submenú lateral largo; la V1 lo define como página independiente. No añadir ajustes de fondo personalizado como si ya estuvieran aprobados.

## 4. Inicio V1
- NO restaurar el banner voluminoso, ornamentos de fondo o gradientes azules descartados en V17. No recuperar «Ver mi malla», «Actualizar», «Tu día»/fecha redundante, «Ver agenda», textos de personalización redundantes, «Momentos desbloqueados» ni «Los primeros pasos también cuentan» en esa composición.
- NO dispersar agenda, tareas pendientes y Focus de hoy, ni volver a una composición que desperdicie espacio en portátiles. No forzar todo a caber ocultando datos o reduciendo legibilidad. Adaptar a móvil y conservar personalización accesible.
- NO eliminar funciones ni datos de avance, créditos, promedio, clases/eventos, exámenes, entregas, Focus, calendario, calificaciones, constancia, cursos actuales, gráficos, ponderados, estadísticas, logros e historia. Retirar una representación redundante no equivale a eliminar la funcionalidad subyacente.
- NO romper el panel inferior V1: constancia y cursos actuales a la izquierda, pestañas funcionales a la derecha; apilar en móvil. No confundir el recurso provisional de Lumi con su diseño definitivo.

## 5. Otros apartados e identidad
- Mi carrera: NO sustituir el grafo por una tabla o malla estática, alterar topología, conexiones o reglas; no ocultar cursos no seleccionados ni expulsar del grafo al elegir «¿Qué puedo llevar?». No perder zoom, posición o foco con filtros/fichas. No reintroducir cuadrículas ornamentales de puntos ni subrayado del selector «Explorar». Preservar requisitos y cursos habilitados.
- Organización: NO limitar la evolución a renombrar Mi semestre o mover enlaces. No romper rutas antiguas, contratos de periodo/curso ni permisos. No inventar límites de asistencia, confundir temarios con predicción de aprobación o apuntes con notas oficiales. No duplicar escrituras al reintentar ni inferir identificadores opacos de periodo.
- Planificar: NO cambiar los resultados del motor académico por estética, escribir matrícula real de forma inesperada ni considerar una compactación móvil como rediseño completo.
- Mod Focus: NO rediseñar su identidad, colores, distribución, personajes pixel art y animaciones. No reiniciar el temporizador por navegación, cambios de tema o integración de tareas. La paloma pertenece a Lumis Group y no debe volver a tratarse como mascota principal del nuevo Inicio.
- Lumi: NO imponer un diseño provisional como definitivo, tapar controles, cambiar emblemas institucionales o disparar llamadas de IA por cada animación.
- Asistente IA: NO eliminar sus colores característicos, ampliar permisos, cuotas, proveedores o acceso a notas privadas por un cambio visual.
- NO rediseñar Lyra Notch v24, página promocional ni juegos del Arcade por cambios de Campus. Conservar planes independientes de plataforma y monetización.

## 6. Funcionalidad, seguridad, rendimiento y aceptación
- NO eliminar funcionalidades para simplificar la interfaz, inventar datos académicos, duplicar modelos/consultas ni cambiar IDs, créditos, prerrequisitos, equivalencias, escalas o revisiones. No editar manualmente salidas generadas de catálogos.
- NO debilitar el login normal, permisos de servidor, aislamiento por cuenta o modo invitado. Administración solo para roles autorizados; ocultar entradas privadas a invitados y mantener «Continuar como invitado». No confiar exclusivamente en visibilidad frontend para autorización.
- NO confundir demo/prototipo con aplicación real: usar fixtures y almacenamiento aislado; no conectar el demo a datos privados ni fingir operaciones implementadas. No publicar credenciales, almacenar secretos en variables públicas o cachear datos privados públicamente.
- NO incorporar dependencias, servicios de pago, migraciones remotas ni cambios de infraestructura sin aprobación. No sacrificar rendimiento con efectos visuales o reconstrucciones globales innecesarias.
- NO declarar terminado un apartado por un ajuste parcial, pruebas aisladas o capturas incomparables. No fabricar evidencia, autoaprobarse ni presentar métricas de laboratorio como resultados reales de toda la plataforma. Registrar limitaciones y fallos preexistentes.
- NO sobrescribir trabajo paralelo ni promover la referencia V1 a producción sin autorización y validación funcional. El HTML V1 es la referencia de diseño, no un reemplazo directo del portal modular.

## 7. Lista de rechazo para revisión
- [ ] No hay scrollbars visibles; se alcanza el contenido final con rueda, touchpad, tacto y teclado.
- [ ] No hay subrayados de selección, foco inaccesible, desbordes accidentales ni saltos en el shell.
- [ ] Barra lateral, cabecera, Inicio y ajustes respetan la V1 en escritorio/móvil y claro/oscuro, incluyendo Classic y vidrio.
- [ ] No se restauran componentes descartados ni se duplican accesos o datos.
- [ ] Grafo, Focus, Asistente, permisos, cuenta, demo y excepciones mantienen sus contratos.
- [ ] Capturas comparables, pruebas relevantes y revisión independiente verifican el alcance; los pendientes se declaran.

Si falla un criterio aplicable, no cerrar como terminado. Registrar el hallazgo, corregirlo o escalar una excepción al responsable. Los criterios V1 específicos de Inicio, barra lateral, cabecera y ajustes prevalecen sobre descripciones anteriores contradictorias (banner anterior, dos apariencias, dimensiones orientativas). Las demás decisiones pendientes no se consideran aprobadas por este documento.
