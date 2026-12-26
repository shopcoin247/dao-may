-- Đảo Mây: lược đồ khởi tạo. Chạy được trên PostgreSQL 17 và PGlite.

-- ───── Người chơi ─────
CREATE TABLE players (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username TEXT NOT NULL, username_key TEXT NOT NULL UNIQUE, pass_hash TEXT NOT NULL, display TEXT NOT NULL,
  hero TEXT, pet_id BIGINT, level INT NOT NULL DEFAULT 0, power INT NOT NULL DEFAULT 0,
  tower_best INT NOT NULL DEFAULT 0, rating INT NOT NULL DEFAULT 1000, wins INT NOT NULL DEFAULT 0, losses INT NOT NULL DEFAULT 0, harvests INT NOT NULL DEFAULT 0,
  plots INT NOT NULL DEFAULT 4, coops INT NOT NULL DEFAULT 3, eggs_total INT NOT NULL DEFAULT 0, planted_ever INT NOT NULL DEFAULT 0,
  checkin_day TEXT, checkin_streak INT NOT NULL DEFAULT 0, season TEXT,
  banned_until TIMESTAMPTZ, ban_reason TEXT, muted_until TIMESTAMPTZ, trade_locked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL, last_seen TIMESTAMPTZ NOT NULL, created_ip TEXT
);
CREATE INDEX players_tower ON players (tower_best DESC); CREATE INDEX players_rating ON players (rating DESC); CREATE INDEX players_power ON players (power DESC); CREATE INDEX players_harvest ON players (harvests DESC); CREATE INDEX players_ip ON players (created_ip);
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, player_id BIGINT NOT NULL REFERENCES players(id), ip TEXT, created_at TIMESTAMPTZ NOT NULL, expires_at TIMESTAMPTZ NOT NULL);
CREATE INDEX sessions_player ON sessions (player_id);
CREATE TABLE heroes (player_id BIGINT NOT NULL REFERENCES players(id), el TEXT NOT NULL, level INT NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 100), exp INT NOT NULL DEFAULT 0, skills JSONB NOT NULL DEFAULT '[1,1,1]', PRIMARY KEY (player_id, el));
CREATE TABLE pets (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, player_id BIGINT REFERENCES players(id), species TEXT NOT NULL, nick TEXT, level INT NOT NULL DEFAULT 1, exp INT NOT NULL DEFAULT 0, bound BOOLEAN NOT NULL DEFAULT FALSE, listed BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL);
CREATE INDEX pets_owner ON pets (player_id);
CREATE TABLE equipment (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, player_id BIGINT REFERENCES players(id), slot TEXT NOT NULL, rarity INT NOT NULL CHECK (rarity BETWEEN 1 AND 5), star INT NOT NULL DEFAULT 0 CHECK (star BETWEEN 0 AND 5), equipped_by TEXT, listed BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL);
CREATE INDEX equipment_owner ON equipment (player_id);
CREATE UNIQUE INDEX equipment_one_per_slot ON equipment (player_id, equipped_by, slot) WHERE equipped_by IS NOT NULL;

-- ───── Kho đồ ─────
CREATE TABLE inventory (player_id BIGINT NOT NULL REFERENCES players(id), item TEXT NOT NULL, qty INT NOT NULL CHECK (qty >= 0), PRIMARY KEY (player_id, item));
CREATE TABLE item_log (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, player_id BIGINT NOT NULL, item TEXT NOT NULL, delta INT NOT NULL, reason TEXT NOT NULL, at TIMESTAMPTZ NOT NULL);
CREATE INDEX item_log_player ON item_log (player_id, id DESC);

-- ───── Sổ cái kép: mỗi giao dịch có tổng các bút toán bằng 0 theo từng loại tiền ─────
CREATE TABLE ledger_accounts (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, owner TEXT NOT NULL, currency TEXT NOT NULL CHECK (currency IN ('H','XU')), balance BIGINT NOT NULL DEFAULT 0, UNIQUE (owner, currency), CHECK (balance >= 0 OR owner LIKE 'sys:%'));
CREATE TABLE ledger_tx (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, code TEXT NOT NULL UNIQUE, kind TEXT NOT NULL, idem_key TEXT UNIQUE, player_id BIGINT, admin_id BIGINT, meta JSONB NOT NULL DEFAULT '{}', at TIMESTAMPTZ NOT NULL);
CREATE INDEX ledger_tx_player ON ledger_tx (player_id, id DESC);
CREATE TABLE ledger_entries (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, tx_id BIGINT NOT NULL REFERENCES ledger_tx(id), account_id BIGINT NOT NULL REFERENCES ledger_accounts(id), amount BIGINT NOT NULL CHECK (amount <> 0), balance_after BIGINT NOT NULL);
CREATE INDEX ledger_entries_account ON ledger_entries (account_id, id DESC); CREATE INDEX ledger_entries_tx ON ledger_entries (tx_id);
CREATE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Bảng % chỉ được ghi thêm', TG_TABLE_NAME; END $$;
CREATE TRIGGER ledger_entries_immutable BEFORE UPDATE OR DELETE ON ledger_entries FOR EACH ROW EXECUTE FUNCTION forbid_change();
CREATE TRIGGER ledger_tx_immutable BEFORE UPDATE OR DELETE ON ledger_tx FOR EACH ROW EXECUTE FUNCTION forbid_change();

-- ───── Nạp, rút ─────
CREATE TABLE deposits (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, player_id BIGINT NOT NULL REFERENCES players(id), pi_amount NUMERIC(18,7) NOT NULL CHECK (pi_amount > 0), h_amount BIGINT NOT NULL CHECK (h_amount > 0), rate INT NOT NULL, rate_version BIGINT NOT NULL, txid TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')), note TEXT, admin_id BIGINT, created_at TIMESTAMPTZ NOT NULL, done_at TIMESTAMPTZ);
CREATE UNIQUE INDEX deposits_txid ON deposits (txid) WHERE status <> 'rejected';
CREATE TABLE withdrawals (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, player_id BIGINT NOT NULL REFERENCES players(id), h_amount BIGINT NOT NULL CHECK (h_amount > 0), pi_amount NUMERIC(18,7) NOT NULL, rate INT NOT NULL, rate_version BIGINT NOT NULL, wallet TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','paid','rejected','cancelled')), pi_txid TEXT UNIQUE, note TEXT, risk JSONB NOT NULL DEFAULT '{}', admin_id BIGINT, created_at TIMESTAMPTZ NOT NULL, done_at TIMESTAMPTZ);
CREATE INDEX withdrawals_status ON withdrawals (status, id); CREATE INDEX deposits_status ON deposits (status, id);
CREATE UNIQUE INDEX withdrawals_one_open ON withdrawals (player_id) WHERE status IN ('pending','processing');

-- ───── Nông trại, đảo cá nhân ─────
CREATE TABLE farm_plots (player_id BIGINT NOT NULL REFERENCES players(id), idx INT NOT NULL, crop TEXT NOT NULL, planted_at TIMESTAMPTZ NOT NULL, ready_at TIMESTAMPTZ NOT NULL, watered_by BIGINT, PRIMARY KEY (player_id, idx));
CREATE TABLE hens (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, player_id BIGINT NOT NULL REFERENCES players(id), fed_until TIMESTAMPTZ NOT NULL, laid_ms BIGINT NOT NULL DEFAULT 0, counted_at TIMESTAMPTZ NOT NULL, nest INT NOT NULL DEFAULT 0);
CREATE INDEX hens_owner ON hens (player_id);
CREATE TABLE island_items (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, player_id BIGINT NOT NULL REFERENCES players(id), deco TEXT NOT NULL, x REAL NOT NULL, z REAL NOT NULL, rot REAL NOT NULL DEFAULT 0);
CREATE INDEX island_owner ON island_items (player_id);

-- ───── Chợ P2P ─────
CREATE TABLE listings (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, seller BIGINT NOT NULL REFERENCES players(id), kind TEXT NOT NULL CHECK (kind IN ('item','gear','pet')), item TEXT NOT NULL, ref_id BIGINT, qty INT NOT NULL CHECK (qty >= 0), price BIGINT NOT NULL CHECK (price > 0), currency TEXT NOT NULL, info JSONB NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('live','sold','cancelled','expired')), created_at TIMESTAMPTZ NOT NULL, expires_at TIMESTAMPTZ NOT NULL);
CREATE INDEX listings_live ON listings (status, kind, price); CREATE INDEX listings_seller ON listings (seller, status);
CREATE TABLE trades (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, listing_id BIGINT NOT NULL REFERENCES listings(id), seller BIGINT NOT NULL, buyer BIGINT NOT NULL, kind TEXT NOT NULL, item TEXT NOT NULL, qty INT NOT NULL, total BIGINT NOT NULL, fee BIGINT NOT NULL, currency TEXT NOT NULL, at TIMESTAMPTZ NOT NULL);
CREATE INDEX trades_seller ON trades (seller, id DESC); CREATE INDEX trades_buyer ON trades (buyer, id DESC);

-- ───── Chiến đấu, nhiệm vụ ─────
CREATE TABLE battle_log (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, mode TEXT NOT NULL, a BIGINT NOT NULL, b BIGINT, floor INT, winner INT, rounds INT NOT NULL, rating_delta INT NOT NULL DEFAULT 0, reward JSONB NOT NULL DEFAULT '{}', at TIMESTAMPTZ NOT NULL);
CREATE INDEX battle_log_a ON battle_log (a, id DESC);
CREATE TABLE counters (player_id BIGINT NOT NULL, day TEXT NOT NULL, metric TEXT NOT NULL, n INT NOT NULL DEFAULT 0, PRIMARY KEY (player_id, day, metric));
CREATE TABLE claims (player_id BIGINT NOT NULL, key TEXT NOT NULL, at TIMESTAMPTZ NOT NULL, PRIMARY KEY (player_id, key));

-- ───── Cộng đồng ─────
CREATE TABLE friends (a BIGINT NOT NULL REFERENCES players(id), b BIGINT NOT NULL REFERENCES players(id), status TEXT NOT NULL CHECK (status IN ('pending','ok')), at TIMESTAMPTZ NOT NULL, PRIMARY KEY (a, b), CHECK (a <> b));
CREATE INDEX friends_b ON friends (b);
CREATE TABLE messages (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, channel TEXT NOT NULL, sender BIGINT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, hidden BOOLEAN NOT NULL DEFAULT FALSE, at TIMESTAMPTZ NOT NULL);
CREATE INDEX messages_channel ON messages (channel, id DESC);
CREATE TABLE reports (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, reporter BIGINT NOT NULL, target BIGINT NOT NULL, message_id BIGINT, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', at TIMESTAMPTZ NOT NULL);
CREATE TABLE guilds (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE, notice TEXT NOT NULL DEFAULT '', owner BIGINT NOT NULL, exp INT NOT NULL DEFAULT 0, level INT NOT NULL DEFAULT 1, created_at TIMESTAMPTZ NOT NULL);
CREATE TABLE guild_members (player_id BIGINT PRIMARY KEY REFERENCES players(id), guild_id BIGINT NOT NULL REFERENCES guilds(id), role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner','officer','member')), donated INT NOT NULL DEFAULT 0, joined_at TIMESTAMPTZ NOT NULL);
CREATE INDEX guild_members_guild ON guild_members (guild_id);

-- ───── Sự kiện, cấu hình, quản trị ─────
CREATE TABLE events (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, title TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL CHECK (kind IN ('drop','exp','farm','hunt','gift')), mult REAL NOT NULL DEFAULT 1, reward JSONB NOT NULL DEFAULT '{}', starts_at TIMESTAMPTZ NOT NULL, ends_at TIMESTAMPTZ NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE, created_by BIGINT);
CREATE TABLE config_versions (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, overrides JSONB NOT NULL, change JSONB NOT NULL, reason TEXT NOT NULL, admin_id BIGINT, at TIMESTAMPTZ NOT NULL);
CREATE TRIGGER config_versions_immutable BEFORE UPDATE OR DELETE ON config_versions FOR EACH ROW EXECUTE FUNCTION forbid_change();
CREATE TABLE admins (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, username TEXT NOT NULL UNIQUE, pass_hash TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('support','operator','finance','super')), active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL);
CREATE TABLE admin_sessions (token_hash TEXT PRIMARY KEY, admin_id BIGINT NOT NULL REFERENCES admins(id), expires_at TIMESTAMPTZ NOT NULL);
CREATE TABLE audit_log (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, admin_id BIGINT NOT NULL, action TEXT NOT NULL, target TEXT, detail JSONB NOT NULL DEFAULT '{}', ip TEXT, at TIMESTAMPTZ NOT NULL);
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION forbid_change();
CREATE TABLE fraud_flags (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, player_id BIGINT NOT NULL, kind TEXT NOT NULL, score INT NOT NULL, detail JSONB NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','cleared','confirmed')), admin_id BIGINT, at TIMESTAMPTZ NOT NULL);
CREATE INDEX fraud_open ON fraud_flags (status, id DESC); CREATE INDEX fraud_player ON fraud_flags (player_id);
