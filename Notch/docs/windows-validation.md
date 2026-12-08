# Validación en Windows 11

Instala la compilación x64 como usuario normal. Prueba con el runtime WebView2 instalado y usa una cuenta propia de Lyra para las comprobaciones de sesión.

| Prueba | Comprobación |
| --- | --- |
| Inicio y cierre | La píldora aparece en el borde superior. La app carece de botón en la barra de tareas. Alt+L alterna el panel y ⏻ cierra el proceso. |
| Barra fina | En Ajustes, selecciona Barra fina y apertura por clic. La barra revela la píldora al pasar el cursor. El panel abre al hacer clic. Cambia la opción a hover y comprueba la apertura tras una breve espera. |
| Geometría | Prueba un monitor secundario con escala distinta. Verifica el borde superior e inferior, el desplazamiento y que puedas hacer clic en el escritorio por el espacio entre la píldora y el panel. |
| Focus | En el Lab de Ajustes usa 30x para probar una sesión corta con descanso. Colapsa el panel. La barra se llena durante la sesión y el panel anuncia descanso, retorno y fin. Repite con la apertura automática desactivada. |
| Música y audio | Inicia reproducción en un navegador o reproductor que exponga controles multimedia. Prueba pausa, reanudación y volumen. Desactiva el módulo de música y confirma que desaparece. |
| Brillo | Cambia el brillo y compara con Configuración de Windows. En un monitor sin DDC/CI o un equipo que no expone brillo, el control debe indicar que no está disponible. |
| Voz | Prueba primero Pulsar para hablar. Activa después la escucha y di «Lyra, abre mi horario» o «Lyra, baja el volumen». Desactiva la voz y verifica que las frases dejan de actuar. |
| Cuenta | Inicia sesión, compara la malla y el avance con el portal, cierra sesión y verifica que vuelven los datos locales. Prueba sin internet y con una cuenta sin carrera asignada. |
| Desinstalación | Cierra la aplicación y desinstálala desde Aplicaciones instaladas. Se elimina el programa. Las preferencias y datos locales permanecen en `%LOCALAPPDATA%\LyraCampus\Notch`. |

## Medir rendimiento

En Windows con 8 GB, deja correr cada escenario 60 segundos cuando WebView2 se haya estabilizado. Registra la CPU promedio, el máximo observado de RAM y el tiempo desde el clic hasta el panel visible. Usa el Administrador de tareas o el Monitor de rendimiento para medir la app con el panel cerrado. En Controles, Lyra muestra el conjunto de trabajo y la memoria privada de su proceso y de WebView2. El conjunto de trabajo agregado puede contar páginas compartidas más de una vez.

Compara píldora cerrada, panel de Inicio, Controles con y sin métricas, Focus activo, y escucha por voz. Repite con el perfil de rendimiento reducido y verifica que al desactivar Voz se libera el micrófono. Anota dispositivo, versión de Windows, escala y si hay una sesión multimedia activa. Las pruebas automáticas en Chromium validan el comportamiento de la interfaz con respuestas simuladas y no proporcionan estas métricas.
