POWER+ — Actualización de temporadas a ediciones

CONTENIDO
- admin.js: administración de ediciones múltiples por año.
- app.js: consulta pública limitada a ediciones ACTIVAS o CERRADAS y muestra año/número/nombre de edición.
- MIGRACION_EDICIONES_POWER_PLUS.sql: migración aditiva de Supabase.
- Resto de archivos: copia base recibida, sin cambios intencionales.

ORDEN DE APLICACIÓN
1. Conserva una copia de seguridad de Supabase.
2. Ejecuta MIGRACION_EDICIONES_POWER_PLUS.sql en Supabase SQL Editor.
3. Reemplaza los archivos locales por los de POWER_PLUS_PUBLICACION.
4. Prueba primero en administración: Gestión de temporadas > crear edición; después crea un torneo y asígnalo a esa edición.
5. Activa una edición para que aparezca en la vista pública.

SEGURIDAD / COMPATIBILIDAD
- La migración conserva seasons.season_year y tournaments.season; añade season_editions y tournaments.season_edition_id.
- Los torneos existentes se asignan a la edición 1 de su año.
- No borra partidos, equipos, estadísticas, PLAYMAKER, campeonatos, liderazgos ni perfiles.
- No elimina la tabla seasons ni sus restricciones existentes.
- RLS habilitado en season_editions; lectura pública solo de ediciones ACTIVA/CERRADA y gestión por is_power_admin().

IMPORTANTE
Esta entrega es una primera migración aditiva compatible con las relaciones conocidas. No ejecutar scripts de limpieza ni borrar temporadas antiguas. La protección integral de edición cerrada y eliminación controlada de ediciones sin datos se completará en una siguiente revisión del esquema completo.
