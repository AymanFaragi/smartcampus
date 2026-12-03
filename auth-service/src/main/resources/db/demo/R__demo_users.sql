INSERT INTO users (email, password_hash, role, active)
SELECT 'etudiant@usms.ac.ma', '$2a$10$2NW.6jr82oWslplWAJ5Qqe67XnZkXT0a6j5HzAKWvKQO/W/xXWH2m', 'ETUDIANT', TRUE
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'etudiant@usms.ac.ma');

INSERT INTO users (email, password_hash, role, active)
SELECT 'enseignant@usms.ac.ma', '$2a$10$G/rd3K5s8uxxw2riA6VJR.nspEAP2UGntYVNl6w.odqD/xseeERTW', 'ENSEIGNANT', TRUE
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'enseignant@usms.ac.ma');

INSERT INTO users (email, password_hash, role, active)
SELECT 'admin@usms.ac.ma', '$2a$10$wLC6hdrgiVUF9EOnLvu8y.UmbDyTekcLzZnEjkCEg9.WsSCZdnZsm', 'ADMIN', TRUE
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'admin@usms.ac.ma');

INSERT INTO users (email, password_hash, role, active)
SELECT 'ancien@usms.ac.ma', '$2a$10$2NW.6jr82oWslplWAJ5Qqe67XnZkXT0a6j5HzAKWvKQO/W/xXWH2m', 'ETUDIANT', FALSE
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'ancien@usms.ac.ma');
