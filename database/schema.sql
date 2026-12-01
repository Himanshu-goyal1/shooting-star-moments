CREATE DATABASE IF NOT EXISTS shooting_star_moments
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE shooting_star_moments;

CREATE TABLE IF NOT EXISTS moments (
  moment_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  message VARCHAR(280) NOT NULL,
  author_name VARCHAR(50) NULL,
  star_x FLOAT NOT NULL,
  star_y FLOAT NOT NULL,
  star_z FLOAT NOT NULL,
  star_color VARCHAR(7) NOT NULL DEFAULT '#FFF8E7',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  INDEX idx_visible_created (is_visible, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reactions (
  reaction_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  moment_id BIGINT UNSIGNED NOT NULL,
  visitor_id VARCHAR(64) NOT NULL,
  reaction_type ENUM('love', 'magical', 'happy', 'funny') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reactions_moment
    FOREIGN KEY (moment_id) REFERENCES moments(moment_id)
    ON DELETE CASCADE,
  UNIQUE KEY uq_moment_visitor_type (moment_id, visitor_id, reaction_type),
  INDEX idx_moment_id (moment_id)
) ENGINE=InnoDB;
