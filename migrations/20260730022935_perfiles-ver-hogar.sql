-- Permite a los usuarios autenticados ver los perfiles de los demás miembros
-- de su mismo hogar. Esto es necesario para que el JOIN desde compras_futuras
-- hacia perfiles devuelva el nombre del creador cuando no es el usuario actual.

-- Eliminar política restrictiva de "solo ver tu propio perfil" si existe
DROP POLICY IF EXISTS "Usuarios pueden ver su propio perfil" ON public.perfiles;
DROP POLICY IF EXISTS "perfiles_select_own"                  ON public.perfiles;
DROP POLICY IF EXISTS "ver_propio_perfil"                    ON public.perfiles;
DROP POLICY IF EXISTS "Users can view their own profile."    ON public.perfiles;

-- Nueva política: ver propio perfil O perfiles del mismo hogar
CREATE POLICY "ver_perfiles_del_hogar"
  ON public.perfiles FOR SELECT
  USING (
    id = auth.uid()
    OR (
      hogar_id IS NOT NULL
      AND hogar_id IN (
        SELECT hogar_id FROM public.perfiles
        WHERE id = auth.uid() AND hogar_id IS NOT NULL
      )
    )
  );
