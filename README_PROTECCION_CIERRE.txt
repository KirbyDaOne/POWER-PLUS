POWER+ - Protección de temporadas y ediciones cerradas

CAMBIOS EN ESTA ACTUALIZACIÓN
1. El panel ya no muestra controles para reabrir, pasar a borrador o eliminar una edición CERRADA.
2. El manejador del panel rechaza también cualquier intento de cambiar el estado de una edición CERRADA.
3. Se incluye PROTECCION_CIERRE_TEMPORADAS_EDICIONES.sql para instalar la protección en Supabase.

PASO REQUERIDO EN SUPABASE
Antes de publicar esta versión, abre el SQL Editor, pega el contenido completo de
PROTECCION_CIERRE_TEMPORADAS_EDICIONES.sql y pulsa Run. La migración no elimina ni
actualiza registros existentes. Crea triggers que impiden UPDATE y DELETE de filas
CERRADAS en seasons y season_editions. Al cerrar una fila, completa closed_at si
estaba vacío.

IMPORTANTE
Esta migración protege las filas de las tablas seasons y season_editions. La función
existente power_block_closed_season_changes() sigue protegiendo los registros hijos
asociados a temporadas cuyo registro seasons.status sea CERRADA. No se debe asumir
que esta migración por sí sola bloquea toda modificación de datos hijos cuando solo
season_editions.status está CERRADA; esa protección requiere vincular cada trigger
hijo con season_edition_id y se mantiene como una verificación separada.
