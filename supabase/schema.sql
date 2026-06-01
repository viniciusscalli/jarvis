-- ─────────────────────────────────────────────────────────
-- JARVIS — Schema Supabase
-- Cole no SQL Editor do seu projeto (Dashboard → SQL Editor)
-- ─────────────────────────────────────────────────────────

-- Tasks
CREATE TABLE IF NOT EXISTS tasks (
  id        TEXT    PRIMARY KEY,
  user_id   UUID    REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title     TEXT    NOT NULL,
  area      TEXT    NOT NULL DEFAULT 'profissional',
  pri       TEXT    NOT NULL DEFAULT 'normal',
  due       TEXT,
  status    TEXT    NOT NULL DEFAULT 'pendente',
  tags      TEXT[]  DEFAULT '{}',
  created   BIGINT  DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tasks_owner" ON tasks FOR ALL USING (auth.uid() = user_id);

-- Notes
CREATE TABLE IF NOT EXISTS notes (
  id        TEXT    PRIMARY KEY,
  user_id   UUID    REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  text      TEXT    NOT NULL,
  area      TEXT    NOT NULL DEFAULT 'profissional',
  tags      TEXT[]  DEFAULT '{}',
  created   BIGINT  DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notes_owner" ON notes FOR ALL USING (auth.uid() = user_id);

-- Reminders
CREATE TABLE IF NOT EXISTS reminders (
  id        TEXT    PRIMARY KEY,
  user_id   UUID    REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title     TEXT    NOT NULL,
  dt        TEXT,
  created   BIGINT  DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reminders_owner" ON reminders FOR ALL USING (auth.uid() = user_id);

-- Habits
CREATE TABLE IF NOT EXISTS habits (
  id        TEXT    PRIMARY KEY,
  user_id   UUID    REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name      TEXT    NOT NULL,
  type      TEXT    NOT NULL DEFAULT 'yesno',
  target    INTEGER,
  period    TEXT,
  freq      TEXT    NOT NULL DEFAULT 'daily',
  "window"  TEXT    DEFAULT '',
  emoji     TEXT    DEFAULT '',
  created   BIGINT  DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
ALTER TABLE habits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "habits_owner" ON habits FOR ALL USING (auth.uid() = user_id);

-- Habit Log
CREATE TABLE IF NOT EXISTS habit_log (
  id        TEXT    PRIMARY KEY,
  user_id   UUID    REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  habit_id  TEXT    REFERENCES habits(id) ON DELETE CASCADE NOT NULL,
  log_date  TEXT    NOT NULL,
  value     NUMERIC,
  UNIQUE (habit_id, log_date)
);
ALTER TABLE habit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "habit_log_owner" ON habit_log FOR ALL USING (auth.uid() = user_id);

-- Tags
CREATE TABLE IF NOT EXISTS tags (
  id        TEXT    PRIMARY KEY,
  user_id   UUID    REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name      TEXT    NOT NULL,
  ci        INTEGER DEFAULT 0
);
ALTER TABLE tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tags_owner" ON tags FOR ALL USING (auth.uid() = user_id);

-- Chat Messages
CREATE TABLE IF NOT EXISTS chat_messages (
  id        TEXT    PRIMARY KEY,
  user_id   UUID    REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role      TEXT    NOT NULL CHECK (role IN ('user', 'assistant')),
  content   TEXT    NOT NULL,
  created   BIGINT  DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "chat_owner" ON chat_messages FOR ALL USING (auth.uid() = user_id);
