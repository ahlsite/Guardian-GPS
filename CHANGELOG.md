# Changelog - Guardian GPS

## [1.2.0] - 2026-02-17
### Corregido
- Manejo de errores GPS mejorado: ahora muestra "Buscando señal GPS..." en lugar de mensajes erróneos de "permiso denegado".
- Timeout de GPS extendido a 30 segundos para mejor adquisición de señal.
- Mensaje SMS de emergencia más claro y descriptivo con emoji 🚨 y contexto completo.
- Gestión agresiva de Wake Lock: la pantalla permanece encendida durante las alarmas (re-solicitud cada 3 segundos).

## [1.1.0] - 2026-02-17
### Añadido
- Conversión a aplicación de archivo único (Single-File HTML) para independencia total de hosting.
- Inlining del Web Worker directamente en el código de la aplicación.
- Configuración de `vite-plugin-singlefile` para generar un `index.html` portátil.

## [1.0.0] - 2026-02-17
### Añadido
- Inicialización del repositorio Git.
- Configuración de archivos de persistencia (`.agent/guidelines.md`, `PROJECT_STATE.md`).
- Definición de sistema de versionado formal.
