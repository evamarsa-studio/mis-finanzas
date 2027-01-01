# Mis finanzas

Aplicación web progresiva (PWA) de control financiero personal. Interfaz móvil, datos privados en Supabase y código fuente estático alojable gratuitamente mediante GitHub Pages.

## Organización
- `src/modulos/`: inicio, presupuesto, movimientos, analítica, acciones rápidas y configuración, cada uno en su propio módulo.
- `src/componentes/`: formularios, iconos y gráficos reutilizables.
- `src/servicios/`: autenticación, consultas y llamadas a Supabase.
- `src/utilidades/`: formato y proyecciones financieras.
- `estilos/`: diseño responsive.
- `recursos/`: iconos instalables.
- `supabase/migrations/`: historial del esquema, funciones SQL y vistas.
- `tests/`: pruebas con datos ficticios.

## Ejecución
No requiere compilación ni dependencias JavaScript. Desde la raíz:
```sh
python3 -m http.server 8080
```
Abrir localhost:8080. Para publicar: GitHub Pages, rama main, carpeta raíz.

## Seguridad
La URL y la clave **publicable** de Supabase permiten identificar el proyecto desde el navegador, pero las tablas y vistas requieren una sesión autenticada y políticas de propiedad RLS. Nunca se debe incluir una clave service_role, contraseña, datos de movimientos o presupuestos reales en este repositorio. La aplicación no conecta ni ejecuta operaciones bancarias.

La carga de datos reales se mantiene exclusivamente en la base de datos. La aplicación lee y escribe las tablas y vistas definidas en las migraciones. Los formularios utilizan las relaciones y RPC del esquema en español.
