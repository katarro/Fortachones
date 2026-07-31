-- Abre todas las tablas a cualquier usuario autenticado.
-- La app es privada (solo usuarios registrados) y el control de acceso
-- se maneja a nivel de aplicación, no de RLS.

-- ─── perfiles ─────────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Usuario ve su perfil"        ON public.perfiles;
DROP POLICY IF EXISTS "Usuario inserta su perfil"   ON public.perfiles;
DROP POLICY IF EXISTS "Usuario actualiza su perfil" ON public.perfiles;
DROP POLICY IF EXISTS "ver_perfiles_del_hogar"      ON public.perfiles;

CREATE POLICY "autenticados_todo_perfiles"
  ON public.perfiles
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ─── hogares ──────────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Miembros ven su hogar"       ON public.hogares;
DROP POLICY IF EXISTS "Creador actualiza hogar"     ON public.hogares;
DROP POLICY IF EXISTS "Authenticated inserta hogar" ON public.hogares;
DROP POLICY IF EXISTS "Anon inserta hogar"          ON public.hogares;

CREATE POLICY "autenticados_todo_hogares"
  ON public.hogares
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ─── documentos ───────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Hogar ve sus documentos"   ON public.documentos;
DROP POLICY IF EXISTS "Hogar inserta documentos"  ON public.documentos;
DROP POLICY IF EXISTS "Hogar actualiza documentos" ON public.documentos;
DROP POLICY IF EXISTS "Hogar elimina documentos"  ON public.documentos;

CREATE POLICY "autenticados_todo_documentos"
  ON public.documentos
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ─── compras_futuras ──────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "ver_compras_del_hogar"        ON public.compras_futuras;
DROP POLICY IF EXISTS "insertar_compras_del_hogar"   ON public.compras_futuras;
DROP POLICY IF EXISTS "actualizar_compras_del_hogar" ON public.compras_futuras;
DROP POLICY IF EXISTS "eliminar_compras_del_hogar"   ON public.compras_futuras;

CREATE POLICY "autenticados_todo_compras"
  ON public.compras_futuras
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ─── configuracion_notificaciones ─────────────────────────────────────────────
DROP POLICY IF EXISTS "Usuario ve su config notif"      ON public.configuracion_notificaciones;
DROP POLICY IF EXISTS "Usuario inserta config notif"    ON public.configuracion_notificaciones;
DROP POLICY IF EXISTS "Usuario actualiza config notif"  ON public.configuracion_notificaciones;

CREATE POLICY "autenticados_todo_notificaciones"
  ON public.configuracion_notificaciones
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);
