-- Reemplaza las políticas que usan SECURITY DEFINER (auth.uid() no disponible en ese contexto)
-- por EXISTS inline que sí tiene acceso correcto a auth.uid()

DROP POLICY IF EXISTS "ver_compras_del_hogar"        ON public.compras_futuras;
DROP POLICY IF EXISTS "insertar_compras_del_hogar"   ON public.compras_futuras;
DROP POLICY IF EXISTS "actualizar_compras_del_hogar" ON public.compras_futuras;
DROP POLICY IF EXISTS "eliminar_compras_del_hogar"   ON public.compras_futuras;

DROP FUNCTION IF EXISTS public.usuario_en_hogar(UUID);

CREATE POLICY "ver_compras_del_hogar"
  ON public.compras_futuras FOR SELECT
  USING (
    hogar_id IN (
      SELECT hogar_id FROM public.perfiles
      WHERE id = auth.uid() AND hogar_id IS NOT NULL
    )
  );

CREATE POLICY "insertar_compras_del_hogar"
  ON public.compras_futuras FOR INSERT
  WITH CHECK (
    hogar_id IN (
      SELECT hogar_id FROM public.perfiles
      WHERE id = auth.uid() AND hogar_id IS NOT NULL
    )
  );

CREATE POLICY "actualizar_compras_del_hogar"
  ON public.compras_futuras FOR UPDATE
  USING (
    hogar_id IN (
      SELECT hogar_id FROM public.perfiles
      WHERE id = auth.uid() AND hogar_id IS NOT NULL
    )
  )
  WITH CHECK (
    hogar_id IN (
      SELECT hogar_id FROM public.perfiles
      WHERE id = auth.uid() AND hogar_id IS NOT NULL
    )
  );

CREATE POLICY "eliminar_compras_del_hogar"
  ON public.compras_futuras FOR DELETE
  USING (
    hogar_id IN (
      SELECT hogar_id FROM public.perfiles
      WHERE id = auth.uid() AND hogar_id IS NOT NULL
    )
  );
