-- POWER+ | Protección irreversible de temporadas y ediciones cerradas
-- Ejecutar una sola vez en Supabase SQL Editor.
-- No elimina ni modifica registros existentes.

CREATE OR REPLACE FUNCTION public.power_prevent_closed_period_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status = 'CERRADA' THEN
      RAISE EXCEPTION 'No se puede eliminar %: el registro está CERRADO y su historial debe conservarse.', TG_TABLE_NAME;
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.status = 'CERRADA' THEN
    RAISE EXCEPTION 'No se puede modificar %: el registro está CERRADO y no se puede reabrir.', TG_TABLE_NAME;
  END IF;

  IF NEW.status = 'CERRADA' AND NEW.closed_at IS NULL THEN
    NEW.closed_at := now();
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS power_lock_closed_seasons ON public.seasons;
CREATE TRIGGER power_lock_closed_seasons
BEFORE UPDATE OR DELETE ON public.seasons
FOR EACH ROW
EXECUTE FUNCTION public.power_prevent_closed_period_changes();

DROP TRIGGER IF EXISTS power_lock_closed_season_editions ON public.season_editions;
CREATE TRIGGER power_lock_closed_season_editions
BEFORE UPDATE OR DELETE ON public.season_editions
FOR EACH ROW
EXECUTE FUNCTION public.power_prevent_closed_period_changes();

COMMENT ON FUNCTION public.power_prevent_closed_period_changes() IS
'POWER+: impide actualizar o eliminar temporadas y ediciones cerradas; asigna closed_at al cerrarlas.';
