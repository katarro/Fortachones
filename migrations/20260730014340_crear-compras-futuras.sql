-- Tabla de compras futuras del hogar
CREATE TABLE public.compras_futuras (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  hogar_id    UUID        NOT NULL REFERENCES hogares(id) ON DELETE CASCADE,
  nombre      TEXT        NOT NULL,
  descripcion TEXT,
  cantidad    INTEGER     NOT NULL DEFAULT 1 CHECK (cantidad > 0),
  foto_url    TEXT,
  creado_por  UUID        REFERENCES perfiles(id),
  creado_en   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.compras_futuras ENABLE ROW LEVEL SECURITY;

-- Helper: verifica que el usuario autenticado pertenezca al hogar
CREATE OR REPLACE FUNCTION public.usuario_en_hogar(p_hogar_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.perfiles
    WHERE id = auth.uid()
      AND hogar_id = p_hogar_id
  );
$$;

-- Políticas RLS
CREATE POLICY "ver_compras_del_hogar"
  ON public.compras_futuras FOR SELECT
  USING (public.usuario_en_hogar(hogar_id));

CREATE POLICY "insertar_compras_del_hogar"
  ON public.compras_futuras FOR INSERT
  WITH CHECK (public.usuario_en_hogar(hogar_id));

CREATE POLICY "actualizar_compras_del_hogar"
  ON public.compras_futuras FOR UPDATE
  USING (public.usuario_en_hogar(hogar_id))
  WITH CHECK (public.usuario_en_hogar(hogar_id));

CREATE POLICY "eliminar_compras_del_hogar"
  ON public.compras_futuras FOR DELETE
  USING (public.usuario_en_hogar(hogar_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.compras_futuras TO authenticated;
