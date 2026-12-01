USE shooting_star_moments;

SET time_zone = '+00:00';

-- 10 realistic sample moments distributed across 2 demo users (Lyra & Orion) and 2 UTC dates
-- Coordinates fall within x: [-45, 45], y: [-22, 28], z: [-60, -12] with >= 3.5 unit separation
-- and >= 7.0 units clearance from both user planets.
INSERT INTO moments (
  moment_id, message, author_name, star_x, star_y, star_z, star_color, created_at, is_visible
) VALUES
  (1, 'Passed my driving test on the first try!', 'Lyra', 12.4, 8.1, -28.5, '#FFE9B8', TIMESTAMP(DATE_SUB(UTC_DATE(), INTERVAL 1 DAY), '07:15:00'), TRUE),
  (2, 'Made fresh sourdough from scratch and the crust crackled as it cooled.', 'Orion', -18.2, 14.6, -34.0, '#FFFFFF', TIMESTAMP(DATE_SUB(UTC_DATE(), INTERVAL 1 DAY), '10:42:00'), TRUE),
  (3, 'A stranger paid for my morning coffee because they liked my dog.', 'Lyra', 26.8, -6.4, -22.5, '#BDE0FE', TIMESTAMP(DATE_SUB(UTC_DATE(), INTERVAL 1 DAY), '14:18:00'), TRUE),
  (4, 'Watched the sunset turn the entire neighborhood pink from our fire escape.', 'Orion', -31.5, 4.2, -45.0, '#D8B4FE', TIMESTAMP(DATE_SUB(UTC_DATE(), INTERVAL 1 DAY), '18:55:00'), TRUE),
  (5, 'Finally fixed a bug that haunted my code for three straight days!', 'Lyra', 4.5, -13.8, -19.2, '#A5F3FC', TIMESTAMP(DATE_SUB(UTC_DATE(), INTERVAL 1 DAY), '22:10:00'), TRUE),
  (6, 'Woke up before my alarm feeling genuinely rested for once.', 'Orion', -9.4, 21.3, -38.7, '#FFE9B8', TIMESTAMP(UTC_DATE(), '00:45:00'), TRUE),
  (7, 'My grandmother recognized my voice immediately on the phone today and laughed.', 'Lyra', 34.1, 16.9, -41.2, '#FFFFFF', TIMESTAMP(UTC_DATE(), '01:50:00'), TRUE),
  (8, 'Found twenty dollars inside a winter coat pocket I have not worn since January.', 'Orion', -24.7, -15.1, -26.8, '#A5F3FC', TIMESTAMP(UTC_DATE(), '02:35:00'), TRUE),
  (9, 'Adopted a sleepy senior cat from the shelter — she is already purring on my lap.', 'Lyra', 17.9, 1.8, -51.4, '#D8B4FE', TIMESTAMP(UTC_DATE(), '03:55:00'), TRUE),
  (10, 'Caught the exact train I thought I missed by two seconds and got a window seat.', 'Orion', -4.1, 10.4, -15.6, '#BDE0FE', TIMESTAMP(UTC_DATE(), '05:10:00'), TRUE)
ON DUPLICATE KEY UPDATE
  message = VALUES(message),
  author_name = VALUES(author_name),
  star_x = VALUES(star_x),
  star_y = VALUES(star_y),
  star_z = VALUES(star_z),
  star_color = VALUES(star_color),
  created_at = VALUES(created_at),
  is_visible = VALUES(is_visible);

-- Sample reactions across seeded moments
INSERT IGNORE INTO reactions (reaction_id, moment_id, visitor_id, reaction_type) VALUES
  (1, 1, 'seed-visitor-001', 'love'),
  (2, 1, 'seed-visitor-002', 'love'),
  (3, 1, 'seed-visitor-003', 'happy'),
  (4, 2, 'seed-visitor-001', 'magical'),
  (5, 3, 'seed-visitor-002', 'love'),
  (6, 3, 'seed-visitor-004', 'happy'),
  (7, 4, 'seed-visitor-001', 'magical'),
  (8, 5, 'seed-visitor-003', 'funny'),
  (9, 7, 'seed-visitor-002', 'love'),
  (10, 8, 'seed-visitor-004', 'funny'),
  (11, 9, 'seed-visitor-001', 'love'),
  (12, 9, 'seed-visitor-003', 'magical');
