# Changelog - Guardian GPS

## [1.2.0] - 2026-02-17
### Corregido
- Manejo de errores GPS mejorado: ahora muestra "Buscando señal GPS..." en lugar de mensajes erróneos de "permiso denegado".
- Timeout de GPS extendido a 30 segundos para mejor adquisición de señal.
- Mensaje SMS de emergencia más claro y descriptivo con emoji 🚨 y contexto completo.
- Gestión agresiva de Wake Lock: la pantalla permanece encendida durante las alarmas (re-solicitud cada 3 segundos).

## [1.1.0] - 2026-02-17
### Estado Actual
- **Versión**: v1.2.0 - Portable HTML con correcciones de GPS, SMS y Wake Lock.
- **Portabilidad**: Independencia total de servicios de hosting confirmada.
- **GPS**: Manejo de errores mejorado con timeout extendido (30s).
- **Alarma**: Wake Lock agresivo implementado para mantener pantalla encendida.
### Añadido
- Conversión a aplicación de archivo único (Single-File HTML) para independencia total de hosting.
- Inlining del Web Worker directamente en el código de la aplicación.
- Configuración de `vite-plugin-singlefile` para generar un `index.html` portátil.

## [1.0.0] - 2026-02-17
### Añadido
- Inicialización del repositorio Git.
- Configuración de archivos de persistencia (`.agent/guidelines.md`, `PROJECT_STATE.md`).
- Definición de sistema de versionado formal.
