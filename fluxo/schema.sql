-- ─────────────────────────────────────────────────────────
-- FLUXO — Schema Supabase
-- Cole no SQL Editor do seu projeto (Dashboard → SQL Editor → Run)
-- ─────────────────────────────────────────────────────────

-- Pastas (agrupam listas; 1 nível)
CREATE TABLE IF NOT EXISTS folders (
  id         TEXT PRIMARY KEY,
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name       TEXT NOT NULL,
  sort_order DOUBLE PRECISION NOT NULL DEFAULT 0,
  created    BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
ALTER TABLE folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "folders_owner" ON folders FOR ALL USING (auth.uid() = user_id);

-- Listas / projetos
CREATE TABLE IF NOT EXISTS lists (
  id          TEXT PRIMARY KEY,
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name        TEXT NOT NULL,
  color       TEXT DEFAULT '#4772fa',
  folder_id   TEXT REFERENCES folders(id) ON DELETE SET NULL,
  view_mode   TEXT NOT NULL DEFAULT 'list',   -- 'list' | 'kanban'
  kanban_cols JSONB DEFAULT '[]',             -- [{id,name}]
  sort_order  DOUBLE PRECISION NOT NULL DEFAULT 0,
  created     BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
ALTER TABLE lists ENABLE ROW LEVEL SECURITY;
CREATE POLICY "lists_owner" ON lists FOR ALL USING (auth.uid() = user_id);

-- Tarefas
CREATE TABLE IF NOT EXISTS tasks (
  id           TEXT PRIMARY KEY,
  user_id      UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  list_id      TEXT,                          -- NULL = Entrada (inbox)
  title        TEXT NOT NULL,
  notes        TEXT DEFAULT '',
  priority     SMALLINT NOT NULL DEFAULT 0,   -- 0 nenhuma, 1 baixa, 2 média, 3 alta
  due_date     TEXT,                          -- 'YYYY-MM-DD' (local)
  due_time     TEXT,                          -- 'HH:MM' opcional
  completed    BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at BIGINT,
  tags         TEXT[] DEFAULT '{}',
  subtasks     JSONB DEFAULT '[]',            -- [{id,title,done}]
  recur        JSONB,                         -- {type:'daily'|'weekly'|'monthly',...} | NULL
  kanban_col   TEXT,                          -- id da coluna em lists.kanban_cols
  sort_order   DOUBLE PRECISION NOT NULL DEFAULT 0,
  created      BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
CREATE INDEX IF NOT EXISTS tasks_user_idx ON tasks(user_id);
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tasks_owner" ON tasks FOR ALL USING (auth.uid() = user_id);

-- Hábitos
CREATE TABLE IF NOT EXISTS habits (
  id         TEXT PRIMARY KEY,
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name       TEXT NOT NULL,
  emoji      TEXT DEFAULT '',
  color      TEXT DEFAULT '#4772fa',
  type       TEXT NOT NULL DEFAULT 'yesno',   -- 'yesno' | 'counter'
  target     INTEGER DEFAULT 1,               -- meta diária p/ counter
  freq       JSONB NOT NULL DEFAULT '{"type":"daily"}',
             -- {type:'daily'} | {type:'weekdays',days:[0..6]} | {type:'times_per_week',times:3}
  archived   BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order DOUBLE PRECISION NOT NULL DEFAULT 0,
  created    BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
ALTER TABLE habits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "habits_owner" ON habits FOR ALL USING (auth.uid() = user_id);

-- Log de hábitos (id determinístico `${habit_id}_${log_date}` → upsert idempotente)
CREATE TABLE IF NOT EXISTS habit_log (
  id       TEXT PRIMARY KEY,
  user_id  UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  habit_id TEXT REFERENCES habits(id) ON DELETE CASCADE NOT NULL,
  log_date TEXT NOT NULL,                     -- 'YYYY-MM-DD'
  value    NUMERIC NOT NULL DEFAULT 1,        -- yesno: 1 | counter: contagem
  UNIQUE (habit_id, log_date)
);
ALTER TABLE habit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "habit_log_owner" ON habit_log FOR ALL USING (auth.uid() = user_id);

-- Sessões de foco (pomodoro)
CREATE TABLE IF NOT EXISTS focus_sessions (
  id         TEXT PRIMARY KEY,
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  task_id    TEXT,                            -- sem FK: sessão sobrevive à tarefa apagada
  started_at BIGINT NOT NULL,
  minutes    INTEGER NOT NULL,
  created    BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
ALTER TABLE focus_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "focus_sessions_owner" ON focus_sessions FOR ALL USING (auth.uid() = user_id);
