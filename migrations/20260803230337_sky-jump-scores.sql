-- Sky Jump: tabla de resultados por partida
CREATE TABLE IF NOT EXISTS sky_jump_scores (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id   uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  score        integer     NOT NULL DEFAULT 0,
  hearts       integer     NOT NULL DEFAULT 0,
  max_level    text        NOT NULL DEFAULT 'underground',
  played_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE sky_jump_scores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "usuarios ven y escriben sus propios scores" ON sky_jump_scores;

CREATE POLICY "usuarios ven y escriben sus propios scores"
  ON sky_jump_scores FOR ALL
  USING  (auth.uid() = usuario_id)
  WITH CHECK (auth.uid() = usuario_id);
