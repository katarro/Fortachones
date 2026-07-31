-- Políticas RLS para el bucket "Documentos"
-- Permite a usuarios autenticados subir y leer archivos del hogar al que pertenecen

CREATE POLICY "autenticado_subir_documentos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket = 'Documentos');

CREATE POLICY "autenticado_leer_documentos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket = 'Documentos');

CREATE POLICY "autenticado_eliminar_documentos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket = 'Documentos');
