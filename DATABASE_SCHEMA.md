# Lược đồ database

Tệp này sinh tự động từ `database/migrations` bằng `npm run docs:gen`. Chạy trên PostgreSQL 17; máy lập trình có thể dùng PGlite với cùng lược đồ.

## Quy tắc

- Tiền là số nguyên. Mỗi thay đổi số dư là một giao dịch kép trong sổ cái.
- Trigger chặn sửa, xóa trên `ledger_tx`, `ledger_entries`, `config_versions`, `audit_log`.
- Lệnh rút trừ H ngay vào tài khoản tạm giữ `sys:hold`, nên không thể rút hai lần cùng một số H.
- `idem_key` duy nhất chặn một yêu cầu được ghi hai lần.

## players

Người chơi

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `username` | `TEXT NOT NULL` |
| `username_key` | `TEXT NOT NULL UNIQUE` |
| `pass_hash` | `TEXT NOT NULL` |
| `display` | `TEXT NOT NULL` |
| `hero` | `TEXT` |
| `pet_id` | `BIGINT` |
| `level` | `INT NOT NULL DEFAULT 0` |
| `power` | `INT NOT NULL DEFAULT 0` |
| `tower_best` | `INT NOT NULL DEFAULT 0` |
| `rating` | `INT NOT NULL DEFAULT 1000` |
| `wins` | `INT NOT NULL DEFAULT 0` |
| `losses` | `INT NOT NULL DEFAULT 0` |
| `harvests` | `INT NOT NULL DEFAULT 0` |
| `plots` | `INT NOT NULL DEFAULT 4` |
| `coops` | `INT NOT NULL DEFAULT 3` |
| `eggs_total` | `INT NOT NULL DEFAULT 0` |
| `planted_ever` | `INT NOT NULL DEFAULT 0` |
| `checkin_day` | `TEXT` |
| `checkin_streak` | `INT NOT NULL DEFAULT 0` |
| `season` | `TEXT` |
| `banned_until` | `TIMESTAMPTZ` |
| `ban_reason` | `TEXT` |
| `muted_until` | `TIMESTAMPTZ` |
| `trade_locked` | `BOOLEAN NOT NULL DEFAULT FALSE` |
| `created_at` | `TIMESTAMPTZ NOT NULL` |
| `last_seen` | `TIMESTAMPTZ NOT NULL` |
| `created_ip` | `TEXT` |

Index: `INDEX players_tower ON players (tower_best DESC)`, `INDEX players_rating ON players (rating DESC)`, `INDEX players_power ON players (power DESC)`, `INDEX players_harvest ON players (harvests DESC)`, `INDEX players_ip ON players (created_ip)`

## sessions

Phiên đăng nhập, chỉ lưu mã băm của token

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `token_hash` | `TEXT PRIMARY KEY` |
| `player_id` | `BIGINT NOT NULL REFERENCES players(id)` |
| `ip` | `TEXT` |
| `created_at` | `TIMESTAMPTZ NOT NULL` |
| `expires_at` | `TIMESTAMPTZ NOT NULL` |

Index: `INDEX sessions_player ON sessions (player_id)`

## heroes

Anh Hùng đã mở

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `player_id` | `BIGINT NOT NULL REFERENCES players(id)` |
| `el` | `TEXT NOT NULL` |
| `level` | `INT NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 100)` |
| `exp` | `INT NOT NULL DEFAULT 0` |
| `skills` | `JSONB NOT NULL DEFAULT '[1` |
| `1` | `` |
| `1]'` | `` |
| ràng buộc bảng | `PRIMARY KEY (player_id, el)` |

## pets

Pet

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `player_id` | `BIGINT REFERENCES players(id)` |
| `species` | `TEXT NOT NULL` |
| `nick` | `TEXT` |
| `level` | `INT NOT NULL DEFAULT 1` |
| `exp` | `INT NOT NULL DEFAULT 0` |
| `bound` | `BOOLEAN NOT NULL DEFAULT FALSE` |
| `listed` | `BOOLEAN NOT NULL DEFAULT FALSE` |
| `created_at` | `TIMESTAMPTZ NOT NULL` |

Index: `INDEX pets_owner ON pets (player_id)`

## equipment

Trang bị; mỗi Anh Hùng mỗi ô chỉ 1 món (index duy nhất)

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `player_id` | `BIGINT REFERENCES players(id)` |
| `slot` | `TEXT NOT NULL` |
| `rarity` | `INT NOT NULL CHECK (rarity BETWEEN 1 AND 5)` |
| `star` | `INT NOT NULL DEFAULT 0 CHECK (star BETWEEN 0 AND 5)` |
| `equipped_by` | `TEXT` |
| `listed` | `BOOLEAN NOT NULL DEFAULT FALSE` |
| `created_at` | `TIMESTAMPTZ NOT NULL` |

Index: `INDEX equipment_owner ON equipment (player_id)`, `UNIQUE INDEX equipment_one_per_slot ON equipment (player_id, equipped_by, slot) WHERE equipped_by IS NOT NULL`

## inventory

Kho vật phẩm, không cho âm

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `player_id` | `BIGINT NOT NULL REFERENCES players(id)` |
| `item` | `TEXT NOT NULL` |
| `qty` | `INT NOT NULL CHECK (qty >= 0)` |
| ràng buộc bảng | `PRIMARY KEY (player_id, item)` |

## item_log

Nhật ký vật phẩm vào ra

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `player_id` | `BIGINT NOT NULL` |
| `item` | `TEXT NOT NULL` |
| `delta` | `INT NOT NULL` |
| `reason` | `TEXT NOT NULL` |
| `at` | `TIMESTAMPTZ NOT NULL` |

Index: `INDEX item_log_player ON item_log (player_id, id DESC)`

## ledger_accounts

Tài khoản tiền: `p:<id>` là người chơi, `sys:*` là hệ thống; người chơi không thể âm

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `owner` | `TEXT NOT NULL` |
| `currency` | `TEXT NOT NULL CHECK (currency IN ('H','XU'))` |
| `balance` | `BIGINT NOT NULL DEFAULT 0` |
| ràng buộc bảng | `UNIQUE (owner, currency)` |
| ràng buộc bảng | `CHECK (balance >= 0 OR owner LIKE 'sys:%')` |

## ledger_tx

Giao dịch tiền, chỉ ghi thêm

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `code` | `TEXT NOT NULL UNIQUE` |
| `kind` | `TEXT NOT NULL` |
| `idem_key` | `TEXT UNIQUE` |
| `player_id` | `BIGINT` |
| `admin_id` | `BIGINT` |
| `meta` | `JSONB NOT NULL DEFAULT '{}'` |
| `at` | `TIMESTAMPTZ NOT NULL` |

Index: `INDEX ledger_tx_player ON ledger_tx (player_id, id DESC)`

## ledger_entries

Bút toán kép, tổng mỗi giao dịch bằng 0, chỉ ghi thêm

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `tx_id` | `BIGINT NOT NULL REFERENCES ledger_tx(id)` |
| `account_id` | `BIGINT NOT NULL REFERENCES ledger_accounts(id)` |
| `amount` | `BIGINT NOT NULL CHECK (amount <> 0)` |
| `balance_after` | `BIGINT NOT NULL` |

Index: `INDEX ledger_entries_account ON ledger_entries (account_id, id DESC)`, `INDEX ledger_entries_tx ON ledger_entries (tx_id)`

## deposits

Lệnh nạp, chụp lại tỷ lệ lúc đặt

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `player_id` | `BIGINT NOT NULL REFERENCES players(id)` |
| `pi_amount` | `NUMERIC(18,7) NOT NULL CHECK (pi_amount > 0)` |
| `h_amount` | `BIGINT NOT NULL CHECK (h_amount > 0)` |
| `rate` | `INT NOT NULL` |
| `rate_version` | `BIGINT NOT NULL` |
| `txid` | `TEXT NOT NULL` |
| `status` | `TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected'))` |
| `note` | `TEXT` |
| `admin_id` | `BIGINT` |
| `created_at` | `TIMESTAMPTZ NOT NULL` |
| `done_at` | `TIMESTAMPTZ` |

Index: `UNIQUE INDEX deposits_txid ON deposits (txid) WHERE status <> 'rejected'`, `INDEX deposits_status ON deposits (status, id)`

## withdrawals

Lệnh rút, mỗi người tối đa 1 lệnh đang mở, chụp lại tỷ lệ lúc đặt

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `player_id` | `BIGINT NOT NULL REFERENCES players(id)` |
| `h_amount` | `BIGINT NOT NULL CHECK (h_amount > 0)` |
| `pi_amount` | `NUMERIC(18,7) NOT NULL` |
| `rate` | `INT NOT NULL` |
| `rate_version` | `BIGINT NOT NULL` |
| `wallet` | `TEXT NOT NULL` |
| `status` | `TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','paid','rejected','cancelled'))` |
| `pi_txid` | `TEXT UNIQUE` |
| `note` | `TEXT` |
| `risk` | `JSONB NOT NULL DEFAULT '{}'` |
| `admin_id` | `BIGINT` |
| `created_at` | `TIMESTAMPTZ NOT NULL` |
| `done_at` | `TIMESTAMPTZ` |

Index: `INDEX withdrawals_status ON withdrawals (status, id)`, `UNIQUE INDEX withdrawals_one_open ON withdrawals (player_id) WHERE status IN ('pending','processing')`

## farm_plots

Ô ruộng đang trồng

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `player_id` | `BIGINT NOT NULL REFERENCES players(id)` |
| `idx` | `INT NOT NULL` |
| `crop` | `TEXT NOT NULL` |
| `planted_at` | `TIMESTAMPTZ NOT NULL` |
| `ready_at` | `TIMESTAMPTZ NOT NULL` |
| `watered_by` | `BIGINT` |
| ràng buộc bảng | `PRIMARY KEY (player_id, idx)` |

## hens

Gà

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `player_id` | `BIGINT NOT NULL REFERENCES players(id)` |
| `fed_until` | `TIMESTAMPTZ NOT NULL` |
| `laid_ms` | `BIGINT NOT NULL DEFAULT 0` |
| `counted_at` | `TIMESTAMPTZ NOT NULL` |
| `nest` | `INT NOT NULL DEFAULT 0` |

Index: `INDEX hens_owner ON hens (player_id)`

## island_items

Đồ trang trí đảo

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `player_id` | `BIGINT NOT NULL REFERENCES players(id)` |
| `deco` | `TEXT NOT NULL` |
| `x` | `REAL NOT NULL` |
| `z` | `REAL NOT NULL` |
| `rot` | `REAL NOT NULL DEFAULT 0` |

Index: `INDEX island_owner ON island_items (player_id)`

## listings

Món đang rao

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `seller` | `BIGINT NOT NULL REFERENCES players(id)` |
| `kind` | `TEXT NOT NULL CHECK (kind IN ('item','gear','pet'))` |
| `item` | `TEXT NOT NULL` |
| `ref_id` | `BIGINT` |
| `qty` | `INT NOT NULL CHECK (qty >= 0)` |
| `price` | `BIGINT NOT NULL CHECK (price > 0)` |
| `currency` | `TEXT NOT NULL` |
| `info` | `JSONB NOT NULL DEFAULT '{}'` |
| `status` | `TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('live','sold','cancelled','expired'))` |
| `created_at` | `TIMESTAMPTZ NOT NULL` |
| `expires_at` | `TIMESTAMPTZ NOT NULL` |

Index: `INDEX listings_live ON listings (status, kind, price)`, `INDEX listings_seller ON listings (seller, status)`

## trades

Giao dịch chợ

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `listing_id` | `BIGINT NOT NULL REFERENCES listings(id)` |
| `seller` | `BIGINT NOT NULL` |
| `buyer` | `BIGINT NOT NULL` |
| `kind` | `TEXT NOT NULL` |
| `item` | `TEXT NOT NULL` |
| `qty` | `INT NOT NULL` |
| `total` | `BIGINT NOT NULL` |
| `fee` | `BIGINT NOT NULL` |
| `currency` | `TEXT NOT NULL` |
| `at` | `TIMESTAMPTZ NOT NULL` |

Index: `INDEX trades_seller ON trades (seller, id DESC)`, `INDEX trades_buyer ON trades (buyer, id DESC)`

## battle_log

Kết quả trận

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `mode` | `TEXT NOT NULL` |
| `a` | `BIGINT NOT NULL` |
| `b` | `BIGINT` |
| `floor` | `INT` |
| `winner` | `INT` |
| `rounds` | `INT NOT NULL` |
| `rating_delta` | `INT NOT NULL DEFAULT 0` |
| `reward` | `JSONB NOT NULL DEFAULT '{}'` |
| `at` | `TIMESTAMPTZ NOT NULL` |

Index: `INDEX battle_log_a ON battle_log (a, id DESC)`

## counters

Bộ đếm theo ngày cho nhiệm vụ và giới hạn

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `player_id` | `BIGINT NOT NULL` |
| `day` | `TEXT NOT NULL` |
| `metric` | `TEXT NOT NULL` |
| `n` | `INT NOT NULL DEFAULT 0` |
| ràng buộc bảng | `PRIMARY KEY (player_id, day, metric)` |

## claims

Dấu đã nhận thưởng, chống nhận hai lần

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `player_id` | `BIGINT NOT NULL` |
| `key` | `TEXT NOT NULL` |
| `at` | `TIMESTAMPTZ NOT NULL` |
| ràng buộc bảng | `PRIMARY KEY (player_id, key)` |

## friends

Bạn bè

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `a` | `BIGINT NOT NULL REFERENCES players(id)` |
| `b` | `BIGINT NOT NULL REFERENCES players(id)` |
| `status` | `TEXT NOT NULL CHECK (status IN ('pending','ok'))` |
| `at` | `TIMESTAMPTZ NOT NULL` |
| ràng buộc bảng | `PRIMARY KEY (a, b)` |
| ràng buộc bảng | `CHECK (a <> b)` |

Index: `INDEX friends_b ON friends (b)`

## messages

Tin nhắn

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `channel` | `TEXT NOT NULL` |
| `sender` | `BIGINT NOT NULL` |
| `name` | `TEXT NOT NULL` |
| `body` | `TEXT NOT NULL` |
| `hidden` | `BOOLEAN NOT NULL DEFAULT FALSE` |
| `at` | `TIMESTAMPTZ NOT NULL` |

Index: `INDEX messages_channel ON messages (channel, id DESC)`

## reports

Tố cáo

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `reporter` | `BIGINT NOT NULL` |
| `target` | `BIGINT NOT NULL` |
| `message_id` | `BIGINT` |
| `reason` | `TEXT NOT NULL` |
| `status` | `TEXT NOT NULL DEFAULT 'open'` |
| `at` | `TIMESTAMPTZ NOT NULL` |

## guilds

Bang

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `name` | `TEXT NOT NULL` |
| `name_key` | `TEXT NOT NULL UNIQUE` |
| `notice` | `TEXT NOT NULL DEFAULT ''` |
| `owner` | `BIGINT NOT NULL` |
| `exp` | `INT NOT NULL DEFAULT 0` |
| `level` | `INT NOT NULL DEFAULT 1` |
| `created_at` | `TIMESTAMPTZ NOT NULL` |

## guild_members

Thành viên bang

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `player_id` | `BIGINT PRIMARY KEY REFERENCES players(id)` |
| `guild_id` | `BIGINT NOT NULL REFERENCES guilds(id)` |
| `role` | `TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner','officer','member'))` |
| `donated` | `INT NOT NULL DEFAULT 0` |
| `joined_at` | `TIMESTAMPTZ NOT NULL` |

Index: `INDEX guild_members_guild ON guild_members (guild_id)`

## events

Sự kiện

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `title` | `TEXT NOT NULL` |
| `detail` | `TEXT NOT NULL DEFAULT ''` |
| `kind` | `TEXT NOT NULL CHECK (kind IN ('drop','exp','farm','hunt','gift'))` |
| `mult` | `REAL NOT NULL DEFAULT 1` |
| `reward` | `JSONB NOT NULL DEFAULT '{}'` |
| `starts_at` | `TIMESTAMPTZ NOT NULL` |
| `ends_at` | `TIMESTAMPTZ NOT NULL` |
| `active` | `BOOLEAN NOT NULL DEFAULT TRUE` |
| `created_by` | `BIGINT` |

## config_versions

Mọi phiên bản cấu hình, chỉ ghi thêm

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `overrides` | `JSONB NOT NULL` |
| `change` | `JSONB NOT NULL` |
| `reason` | `TEXT NOT NULL` |
| `admin_id` | `BIGINT` |
| `at` | `TIMESTAMPTZ NOT NULL` |

## admins

Quản trị viên

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `username` | `TEXT NOT NULL UNIQUE` |
| `pass_hash` | `TEXT NOT NULL` |
| `role` | `TEXT NOT NULL CHECK (role IN ('support','operator','finance','super'))` |
| `active` | `BOOLEAN NOT NULL DEFAULT TRUE` |
| `created_at` | `TIMESTAMPTZ NOT NULL` |

## admin_sessions

Phiên quản trị

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `token_hash` | `TEXT PRIMARY KEY` |
| `admin_id` | `BIGINT NOT NULL REFERENCES admins(id)` |
| `expires_at` | `TIMESTAMPTZ NOT NULL` |

## audit_log

Nhật ký quản trị, chỉ ghi thêm

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `admin_id` | `BIGINT NOT NULL` |
| `action` | `TEXT NOT NULL` |
| `target` | `TEXT` |
| `detail` | `JSONB NOT NULL DEFAULT '{}'` |
| `ip` | `TEXT` |
| `at` | `TIMESTAMPTZ NOT NULL` |

## fraud_flags

Cờ gian lận

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `player_id` | `BIGINT NOT NULL` |
| `kind` | `TEXT NOT NULL` |
| `score` | `INT NOT NULL` |
| `detail` | `JSONB NOT NULL DEFAULT '{}'` |
| `status` | `TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','cleared','confirmed'))` |
| `admin_id` | `BIGINT` |
| `at` | `TIMESTAMPTZ NOT NULL` |

Index: `INDEX fraud_open ON fraud_flags (status, id DESC)`, `INDEX fraud_player ON fraud_flags (player_id)`

## fish

Cá trong ao

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `player_id` | `BIGINT NOT NULL REFERENCES players(id)` |
| `species` | `TEXT NOT NULL` |
| `born_at` | `TIMESTAMPTZ NOT NULL` |
| `ready_at` | `TIMESTAMPTZ NOT NULL` |
| `fed` | `BOOLEAN NOT NULL DEFAULT FALSE` |

Index: `INDEX fish_owner ON fish (player_id)`

## dm_threads

Cuộc nhắn riêng và mốc đã đọc

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `player_id` | `BIGINT NOT NULL REFERENCES players(id)` |
| `other` | `BIGINT NOT NULL REFERENCES players(id)` |
| `last_id` | `BIGINT NOT NULL` |
| `read_id` | `BIGINT NOT NULL DEFAULT 0` |
| ràng buộc bảng | `PRIMARY KEY (player_id, other)` |

Index: `INDEX dm_threads_last ON dm_threads (player_id, last_id DESC)`

## blocks

Người bị chặn

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `a` | `BIGINT NOT NULL REFERENCES players(id)` |
| `b` | `BIGINT NOT NULL REFERENCES players(id)` |
| `at` | `TIMESTAMPTZ NOT NULL` |
| ràng buộc bảng | `PRIMARY KEY (a, b)` |
| ràng buộc bảng | `CHECK (a <> b)` |

Index: `INDEX blocks_b ON blocks (b)`

## island_likes

Tim thả cho đảo, mỗi ngày một lần

| Cột | Kiểu và ràng buộc |
| --- | --- |
| `owner` | `BIGINT NOT NULL REFERENCES players(id)` |
| `day` | `TEXT NOT NULL` |
| `visitor` | `BIGINT NOT NULL REFERENCES players(id)` |
| ràng buộc bảng | `PRIMARY KEY (owner, day, visitor)` |
