-- CampusPulse Portable PostgreSQL Schema
-- Matches src/db/schema.ts (Drizzle ORM)

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student',
  department TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS coordinators (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role_type TEXT NOT NULL CHECK (role_type IN ('student_coordinator', 'deputy_coordinator', 'department_coordinator')),
  department TEXT NOT NULL,
  title TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
  id SERIAL PRIMARY KEY,
  tracking_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  suggested_category TEXT NOT NULL,
  location TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
  affected_count INTEGER NOT NULL DEFAULT 1,
  priority_score INTEGER NOT NULL CHECK (priority_score >= 0 AND priority_score <= 100),
  priority_breakdown TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Under Review', 'Resolved')),
  assigned_department TEXT,
  assigned_coordinator_id INTEGER REFERENCES coordinators(id) ON DELETE SET NULL,
  reporter_name TEXT NOT NULL DEFAULT 'Anonymous Student',
  reporter_email TEXT,
  duplicate_of_tracking_id TEXT,
  similarity_score INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reports_tracking_id ON reports(tracking_id);
CREATE INDEX IF NOT EXISTS idx_reports_status_priority ON reports(status, priority_score DESC);

CREATE TABLE IF NOT EXISTS activity_logs (
  id SERIAL PRIMARY KEY,
  report_id INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  note TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_report_id ON activity_logs(report_id);

CREATE TABLE IF NOT EXISTS coordinator_projects (
  id SERIAL PRIMARY KEY,
  coordinator_id INTEGER NOT NULL REFERENCES coordinators(id) ON DELETE CASCADE,
  project_name TEXT NOT NULL,
  task_title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Issue Resolution',
  status TEXT NOT NULL DEFAULT 'In Progress' CHECK (status IN ('Planned', 'In Progress', 'Completed')),
  related_report_id INTEGER REFERENCES reports(id) ON DELETE SET NULL,
  due_date TEXT,
  completed_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rulebook_checks (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  section TEXT NOT NULL,
  requirement TEXT NOT NULL,
  owner_role TEXT NOT NULL,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  evidence_note TEXT NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
