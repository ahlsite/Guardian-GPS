# Estado del Proyecto: Guardian GPS

## Descripción
Aplicación de seguridad para actividades al aire libre (ciclismo, senderismo, etc.) que utiliza GPS y temporizadores para detectar inactividad y enviar alertas SOS.

## Estado Actual
- **Versión**: v1.2.0 - Portable HTML con correcciones de GPS, SMS y Wake Lock.
- **Portabilidad**: Independencia total de servicios de hosting confirmada.
- **GPS**: Manejo de errores mejorado con timeout extendido (30s).
- **Alarma**: Wake Lock agresivo implementado para mantener pantalla encendida.

## Próximos Pasos
- Estabilizar `timerWorker.js` para dispositivos móviles.
- Mejorar la precisión del GPS en diferentes navegadores.
