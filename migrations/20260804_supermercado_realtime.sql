-- Channel pattern for supermercado (shared list, no hogar scope)
INSERT INTO realtime.channels (pattern, description, enabled)
VALUES ('supermercado', 'Supermercado list real-time sync', true)
ON CONFLICT (pattern) DO UPDATE
SET description = EXCLUDED.description,
    enabled = EXCLUDED.enabled;

-- Trigger function: publish on INSERT / UPDATE / DELETE
CREATE OR REPLACE FUNCTION public.items_supermercado_realtime_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM realtime.publish(
      'supermercado',
      'item_deleted',
      jsonb_build_object('id', OLD.id)
    );
    RETURN OLD;
  ELSIF TG_OP = 'INSERT' THEN
    PERFORM realtime.publish(
      'supermercado',
      'item_added',
      jsonb_build_object('id', NEW.id)
    );
  ELSE
    PERFORM realtime.publish(
      'supermercado',
      'item_updated',
      jsonb_build_object('id', NEW.id)
    );
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Attach trigger
DROP TRIGGER IF EXISTS items_supermercado_realtime_trigger ON public.items_supermercado;

CREATE TRIGGER items_supermercado_realtime_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.items_supermercado
FOR EACH ROW EXECUTE FUNCTION public.items_supermercado_realtime_notify();
