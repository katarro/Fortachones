-- Tabla de sesiones multijugador para Sky Jump
CREATE TABLE IF NOT EXISTS sky_jump_sessions (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  player1_id   UUID NOT NULL,
  player1_name TEXT NOT NULL,
  player2_id   UUID,
  player2_name TEXT,
  status       TEXT NOT NULL DEFAULT 'waiting'
               CHECK (status IN ('waiting', 'playing', 'finished')),
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE sky_jump_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sjs_read"   ON sky_jump_sessions FOR SELECT USING (true);
CREATE POLICY "sjs_insert" ON sky_jump_sessions FOR INSERT WITH CHECK (auth.uid() = player1_id);
CREATE POLICY "sjs_update" ON sky_jump_sessions FOR UPDATE
  USING (auth.uid() = player1_id OR auth.uid() = player2_id);
CREATE POLICY "sjs_delete" ON sky_jump_sessions FOR DELETE
  USING (auth.uid() = player1_id);

-- Canal de realtime para partidas
INSERT INTO realtime.channels (pattern, description, enabled)
VALUES ('sky-jump:game:%', 'Sky Jump game session channels', true)
ON CONFLICT (pattern) DO UPDATE SET enabled = true;
