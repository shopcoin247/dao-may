-- Ao cá: mỗi con cá là một hàng, lớn tới ready_at thì vớt được.
ALTER TABLE players ADD COLUMN pond INT NOT NULL DEFAULT 3;
CREATE TABLE fish (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, player_id BIGINT NOT NULL REFERENCES players(id), species TEXT NOT NULL, born_at TIMESTAMPTZ NOT NULL, ready_at TIMESTAMPTZ NOT NULL, fed BOOLEAN NOT NULL DEFAULT FALSE);
CREATE INDEX fish_owner ON fish (player_id);
