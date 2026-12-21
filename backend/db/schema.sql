-- Chilimba database schema (PostgreSQL). Money is stored in kopecks (integers).
CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  phone         TEXT,
  password_hash TEXT NOT NULL,
  language      TEXT NOT NULL DEFAULT 'ru' CHECK (language IN ('ru', 'en')),
  verification  TEXT NOT NULL DEFAULT 'none' CHECK (verification IN ('none', 'email', 'document')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE groups (
  id                SERIAL PRIMARY KEY,
  name              TEXT NOT NULL,
  admin_id          INTEGER NOT NULL REFERENCES users(id),
  contribution_kop  INTEGER NOT NULL CHECK (contribution_kop > 0),
  frequency         TEXT NOT NULL CHECK (frequency IN ('weekly', 'monthly')),
  start_date        DATE NOT NULL,
  max_members       INTEGER NOT NULL DEFAULT 10 CHECK (max_members BETWEEN 2 AND 50),
  grace_days        INTEGER NOT NULL DEFAULT 2 CHECK (grace_days >= 0),
  penalty_rate_bp   INTEGER NOT NULL DEFAULT 500 CHECK (penalty_rate_bp >= 0),   -- per day, basis points (500 = 5%)
  penalty_cap_bp    INTEGER NOT NULL DEFAULT 2000 CHECK (penalty_cap_bp >= 0),   -- max penalty, % of contribution in bp
  fee_rate_bp       INTEGER NOT NULL DEFAULT 100 CHECK (fee_rate_bp >= 0),       -- service fee on payout (100 = 1%)
  status            TEXT NOT NULL DEFAULT 'forming' CHECK (status IN ('forming', 'active', 'finished')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE members (
  id               SERIAL PRIMARY KEY,
  group_id         INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id          INTEGER NOT NULL REFERENCES users(id),
  role             TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'rejected', 'removed')),
  payout_position  INTEGER,
  joined_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, user_id)
);

CREATE TABLE invitations (
  id          SERIAL PRIMARY KEY,
  group_id    INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  code        TEXT NOT NULL UNIQUE,
  contact     TEXT,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'used', 'expired')),
  expires_at  TIMESTAMPTZ
);

CREATE TABLE cycles (
  id                 SERIAL PRIMARY KEY,
  group_id           INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  number             INTEGER NOT NULL,
  due_date           DATE NOT NULL,
  recipient_id       INTEGER NOT NULL REFERENCES members(id),
  payout_status      TEXT NOT NULL DEFAULT 'pending' CHECK (payout_status IN ('pending', 'paid')),
  approved_by        INTEGER REFERENCES users(id),
  second_approver_id INTEGER REFERENCES users(id),
  UNIQUE (group_id, number)
);

CREATE TABLE payments (
  id               SERIAL PRIMARY KEY,
  cycle_id         INTEGER NOT NULL REFERENCES cycles(id) ON DELETE CASCADE,
  member_id        INTEGER NOT NULL REFERENCES members(id),
  amount_kop       INTEGER NOT NULL CHECK (amount_kop > 0),
  penalty_kop      INTEGER NOT NULL DEFAULT 0 CHECK (penalty_kop >= 0),
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'disputed')),
  method           TEXT NOT NULL DEFAULT 'sbp' CHECK (method IN ('sbp', 'card', 'mobile_money', 'cash')),
  provider_ref     TEXT,
  paid_at          TIMESTAMPTZ,
  confirmed_by     INTEGER REFERENCES users(id),
  idempotency_key  TEXT UNIQUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (cycle_id, member_id)
);

CREATE TABLE ledger_entries (
  id          SERIAL PRIMARY KEY,
  group_id    INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  member_id   INTEGER REFERENCES members(id),
  payment_id  INTEGER REFERENCES payments(id),
  cycle_id    INTEGER REFERENCES cycles(id),
  type        TEXT NOT NULL CHECK (type IN ('in', 'penalty', 'payout', 'fee')),
  amount_kop  INTEGER NOT NULL CHECK (amount_kop > 0),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The ledger is append-only: a correction is a new entry, never an UPDATE or DELETE.
CREATE FUNCTION ledger_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'ledger_entries is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ledger_no_update_delete
  BEFORE UPDATE OR DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION ledger_append_only();

CREATE TABLE group_fund (
  group_id     INTEGER PRIMARY KEY REFERENCES groups(id) ON DELETE CASCADE,
  balance_kop  BIGINT NOT NULL DEFAULT 0,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER REFERENCES users(id),
  action      TEXT NOT NULL,
  entity      TEXT,
  entity_id   INTEGER,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_members_group ON members(group_id);
CREATE INDEX idx_cycles_group ON cycles(group_id);
CREATE INDEX idx_ledger_group ON ledger_entries(group_id);
