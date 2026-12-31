# POWER+ — Auditoría técnica inicial de temporadas y ediciones

Fecha de revisión: 28-12-2026  
Base: `POWER_PLUS_PUBLICACION(3).zip` recibido en esta conversación.

## Hallazgos verificados en el código

1. `admin.js` carga `seasons` y `tournaments` directamente desde Supabase.
2. La administración de temporadas identifica cada registro únicamente por `season_year`:
   - ordena por `season_year`;
   - impide crear dos registros del mismo año;
   - actualiza estado con `.eq('season_year', year)`;
   - cuenta torneos comparando `tournaments.season` con `seasons.season_year`.
3. El formulario de creación de torneos guarda el año numérico en `tournaments.season`.
4. `app.js` muestra al público temporadas ACTIVA y CERRADA, obtiene sus años y filtra torneos con `tournaments.season`.
5. La ficha histórica del jugador consulta y presenta:
   - `player_team_memberships`;
   - `player_match_stats`;
   - `playmaker_awards`;
   - `player_championships`;
   - `player_stat_leaderships`.
   Estas consultas se mantienen como parte del historial permanente y no deben reiniciarse al crear una edición nueva.
6. Las estadísticas de carrera se calculan desde los registros históricos de `player_match_stats`; PLAYMAKER, campeonatos y liderazgos se consultan por `player_id`.

## Restricción de base de datos ya verificada en el trabajo previo

- `seasons.season_year` es actualmente la clave primaria.
- `tournaments.season` referencia `seasons.season_year` con `ON UPDATE RESTRICT` y `ON DELETE RESTRICT`.

Esta relación impide que existan varias temporadas/ediciones con el mismo año. No basta con añadir campos de presentación: se necesita un identificador propio por edición y una relación explícita desde cada torneo hacia esa edición.

## Diseño funcional confirmado

Cada edición tendrá:

- identificador único;
- año;
- número consecutivo dentro del año, sin máximo fijo;
- nombre temático opcional y editable;
- fecha de inicio y fecha de cierre;
- estado BORRADOR, ACTIVA o CERRADA.

El número consecutivo se reinicia al cambiar de año. Solo puede existir una edición ACTIVA a la vez. El administrador decide cuándo crear, activar y cerrar cada edición.

## Protección de datos

- No reiniciar ni borrar datos de jugadores, estadísticas, participaciones, PLAYMAKER, campeonatos o liderazgos.
- No eliminar temporadas oficiales ni historiales cerrados.
- La eliminación solo podrá permitirse para ediciones de prueba sin torneos ni datos dependientes, validando dependencias en la base de datos.
- No se ha ejecutado ninguna modificación en Supabase ni se han borrado datos.

## Cambios de código que requiere la implementación

- `admin.js`: selector/gestor de ediciones; creación con año, número y nombre; activación/cierre por ID; asignación de torneos a una edición, no solo a un año.
- `app.js`: selector y rótulo público de edición; filtrar torneos por edición; mostrar nombre/año/número en calendarios, resultados y perfiles cuando corresponda.
- Mantener compatibilidad visual y PWA; no publicar `admin.html`, `admin.js` ni `reset-password.html` en el sitio público.

## Estado

Auditoría del código fuente completada. La migración de base de datos debe preservar las llaves y políticas existentes. El ZIP recibido no contiene `schema.sql`; por eso todavía no se ha generado ni ejecutado una migración destructiva o una migración que sustituya relaciones sin auditar sus dependencias.
