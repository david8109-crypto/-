CREATE DATABASE IF NOT EXISTS worldcup_funbeans
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE worldcup_funbeans;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  username VARCHAR(24) NOT NULL UNIQUE,
  password_hash VARCHAR(128) NOT NULL,
  salt VARCHAR(64) NOT NULL,
  nickname VARCHAR(16) NOT NULL,
  avatar VARCHAR(500) NOT NULL DEFAULT '',
  beans INT NOT NULL DEFAULT 1000,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS matches (
  id VARCHAR(64) PRIMARY KEY,
  home_team VARCHAR(64) NOT NULL,
  away_team VARCHAR(64) NOT NULL,
  kickoff DATETIME NOT NULL,
  rate_home DECIMAL(8,2) NOT NULL,
  rate_draw DECIMAL(8,2) NOT NULL,
  rate_away DECIMAL(8,2) NOT NULL,
  rate_scores_json TEXT NULL,
  rate_goals_json TEXT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'open',
  final_result VARCHAR(16) NOT NULL DEFAULT '',
  final_home_score INT NULL,
  final_away_score INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS guesses (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  match_id VARCHAR(64) NOT NULL,
  play_type VARCHAR(16) NOT NULL DEFAULT 'result',
  pick VARCHAR(16) NOT NULL,
  stake INT NOT NULL,
  rate DECIMAL(8,2) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  result VARCHAR(16) NOT NULL DEFAULT '',
  delta INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_guess_user_match_type (user_id, match_id, play_type),
  CONSTRAINT fk_guesses_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_guesses_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS settlements (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  match_id VARCHAR(64) NOT NULL,
  guess_id VARCHAR(64) NOT NULL,
  play_type VARCHAR(16) NOT NULL DEFAULT 'result',
  pick VARCHAR(16) NOT NULL,
  final_result VARCHAR(16) NOT NULL,
  final_value VARCHAR(16) NOT NULL DEFAULT '',
  delta INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_settlements_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_settlements_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_settlements_guess FOREIGN KEY (guess_id) REFERENCES guesses(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS circles (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(24) NOT NULL UNIQUE,
  passcode_hash VARCHAR(128) NOT NULL,
  salt VARCHAR(64) NOT NULL,
  owner_user_id VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_circles_owner (owner_user_id),
  CONSTRAINT fk_circles_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS circle_members (
  circle_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (circle_id, user_id),
  INDEX idx_circle_members_user (user_id),
  CONSTRAINT fk_circle_members_circle FOREIGN KEY (circle_id) REFERENCES circles(id) ON DELETE CASCADE,
  CONSTRAINT fk_circle_members_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS auth_tokens (
  id VARCHAR(64) PRIMARY KEY,
  token_hash VARCHAR(128) NOT NULL UNIQUE,
  user_id VARCHAR(64) NULL,
  role VARCHAR(16) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_auth_tokens_user (user_id),
  INDEX idx_auth_tokens_expires (expires_at),
  CONSTRAINT fk_auth_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
