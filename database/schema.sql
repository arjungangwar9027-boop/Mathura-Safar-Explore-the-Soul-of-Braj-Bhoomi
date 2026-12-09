PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS users (
  user_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  preferred_home_base TEXT NOT NULL DEFAULT 'GLA University / Mathura',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS places (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  hindi_name TEXT,
  area TEXT NOT NULL,
  district TEXT NOT NULL DEFAULT 'Mathura',
  state TEXT NOT NULL DEFAULT 'Uttar Pradesh',
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  access_note TEXT NOT NULL,
  source_url TEXT NOT NULL,
  checked_on TEXT NOT NULL,
  is_verified INTEGER NOT NULL DEFAULT 0,
  verification_status TEXT NOT NULL DEFAULT 'Partially Verified' CHECK (
    verification_status IN ('Verified', 'Partially Verified', 'Information Not Verified')
  ),
  verification_note TEXT NOT NULL,
  timings_info TEXT NOT NULL,
  entry_fee_info TEXT NOT NULL DEFAULT 'Not confirmed – check locally',
  visitor_guidelines TEXT,
  food_hotel_info TEXT,
  circuit_tag TEXT,
  is_hidden_gem INTEGER NOT NULL DEFAULT 0,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  coordinate_accuracy TEXT NOT NULL DEFAULT 'Exact Landmark' CHECK (
    coordinate_accuracy IN ('Exact Landmark', 'Approximate Village/Area Center')
  ),
  map_url TEXT NOT NULL,
  image_url TEXT NOT NULL,
  image_type TEXT NOT NULL DEFAULT 'ai_illustration' CHECK (
    image_type IN ('photograph', 'ai_illustration')
  )
);

CREATE TABLE IF NOT EXISTS travel_circuits (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  areas_covered TEXT NOT NULL,
  description TEXT NOT NULL,
  place_ids_json TEXT NOT NULL,
  travel_tips TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ready_itineraries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  duration_days INTEGER NOT NULL,
  route_type TEXT NOT NULL,
  summary TEXT NOT NULL,
  transport_guidance TEXT NOT NULL,
  visitor_cautions TEXT NOT NULL,
  days_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS saved_places (
  user_id TEXT NOT NULL,
  place_id INTEGER NOT NULL,
  saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, place_id),
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (place_id) REFERENCES places(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS trip_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_sync_id TEXT UNIQUE,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  start_date TEXT,
  end_date TEXT,
  duration_days INTEGER NOT NULL DEFAULT 1,
  days_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_sync_id TEXT UNIQUE,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  hindi_name TEXT,
  area TEXT,
  district TEXT DEFAULT 'Mathura',
  state TEXT DEFAULT 'Uttar Pradesh',
  category TEXT,
  description TEXT,
  source_url TEXT,
  note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (
    status IN ('pending_review', 'approved', 'rejected')
  ),
  admin_feedback TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  log_id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details TEXT,
  timestamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_id) REFERENCES users(user_id)
);

CREATE INDEX IF NOT EXISTS idx_places_area ON places(area);
CREATE INDEX IF NOT EXISTS idx_places_category ON places(category);
CREATE INDEX IF NOT EXISTS idx_places_verification_status ON places(verification_status);
CREATE INDEX IF NOT EXISTS idx_places_circuit_tag ON places(circuit_tag);
CREATE INDEX IF NOT EXISTS idx_saved_places_user_id ON saved_places(user_id);
CREATE INDEX IF NOT EXISTS idx_trip_plans_user_id ON trip_plans(user_id);
CREATE INDEX IF NOT EXISTS idx_suggestions_user_id ON suggestions(user_id);
CREATE INDEX IF NOT EXISTS idx_suggestions_status ON suggestions(status);
CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires_at ON revoked_tokens(expires_at);
