# Directrices de Trabajo - Guardian GPS

## Preferencias del Usuario
- **Idioma**: Español para la comunicación, Inglés para el código (variables, funciones).
- **Estilo**: Diseños modernos, premium, con micro-animaciones y estética cuidada (Glassmorphism, gradientes).
- **Persistencia**: Uso de Git para control de versiones y archivos de estado para seguimiento de progreso.

## Reglas de Arquitectura
- **React + Vite**: Mantener la estructura de componentes clara.
- **PWA**: Asegurar que las funcionalidades de Service Worker y Manifest estén siempre operativas.
- **Transparencia**: Notificar cada cambio significativo y asociarlo a una versión.

## Flujo de Trabajo
1. Antes de empezar, leer `PROJECT_STATE.md` y este archivo.
2. **Ejecución autónoma**: Una vez que el usuario acepta una propuesta, ejecutar todo el desarrollo hasta el final sin solicitar aprobaciones intermedias.
3. Cada tarea completada se registra en `CHANGELOG.md` y se crea un commit de Git con la versión correspondiente.
