-- Hội thoại riêng: mỗi người một hàng cho mỗi người đối diện, biết tin cuối và đã đọc tới đâu.
CREATE TABLE dm_threads (player_id BIGINT NOT NULL REFERENCES players(id), other BIGINT NOT NULL REFERENCES players(id), last_id BIGINT NOT NULL, read_id BIGINT NOT NULL DEFAULT 0, PRIMARY KEY (player_id, other));
CREATE INDEX dm_threads_last ON dm_threads (player_id, last_id DESC);
INSERT INTO dm_threads (player_id, other, last_id, read_id) SELECT split_part(channel, ':', 2)::bigint, split_part(channel, ':', 3)::bigint, MAX(id), MAX(id) FROM messages WHERE channel LIKE 'dm:%' GROUP BY 1, 2;
INSERT INTO dm_threads (player_id, other, last_id, read_id) SELECT split_part(channel, ':', 3)::bigint, split_part(channel, ':', 2)::bigint, MAX(id), MAX(id) FROM messages WHERE channel LIKE 'dm:%' GROUP BY 1, 2;
-- Chặn người chơi: a chặn b.
CREATE TABLE blocks (a BIGINT NOT NULL REFERENCES players(id), b BIGINT NOT NULL REFERENCES players(id), at TIMESTAMPTZ NOT NULL, PRIMARY KEY (a, b), CHECK (a <> b));
CREATE INDEX blocks_b ON blocks (b);
-- Thả tim cho đảo: mỗi người mỗi ngày một tim cho mỗi đảo, không kèm thưởng.
CREATE TABLE island_likes (owner BIGINT NOT NULL REFERENCES players(id), day TEXT NOT NULL, visitor BIGINT NOT NULL REFERENCES players(id), PRIMARY KEY (owner, day, visitor));
