-- Register the compras realtime channel pattern so InsForge allows pub/sub on it
INSERT INTO realtime.channels (pattern, description, enabled)
VALUES ('compras:%', 'Compras futuras real-time sync per household', true)
ON CONFLICT (pattern) DO UPDATE SET enabled = true;
