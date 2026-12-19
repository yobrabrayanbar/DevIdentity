CREATE TABLE users (
  id uuid PRIMARY KEY,
  full_name varchar(100) NOT NULL,
  email varchar(254) NOT NULL UNIQUE,
  username varchar(30) NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE profiles (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  professional_title varchar(100) NOT NULL DEFAULT '',
  biography varchar(1200) NOT NULL DEFAULT '',
  location varchar(100) NOT NULL DEFAULT '',
  contact_email varchar(254) NOT NULL DEFAULT '',
  interests text NOT NULL DEFAULT '',
  technologies text NOT NULL DEFAULT '',
  accent_colour varchar(12) NOT NULL DEFAULT 'teal' CHECK (accent_colour IN ('teal','blue','purple','amber')),
  show_email boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE skills (
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  skill_name varchar(60) NOT NULL,
  display_order integer NOT NULL,
  PRIMARY KEY (profile_id, display_order)
);
CREATE TABLE social_links (
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  platform varchar(20) NOT NULL CHECK (platform IN ('github','linkedin','website')),
  url varchar(500) NOT NULL,
  PRIMARY KEY (profile_id, platform)
);
CREATE TABLE sessions (
  token_hash char(64) PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions(user_id);
CREATE INDEX sessions_expiry_idx ON sessions(expires_at);
