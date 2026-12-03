INSERT INTO rooms (code, name, building, floor, capacity, type)
SELECT 'A-101', 'Salle de cours', 'A', 1, 40, 'SALLE_COURS'
WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE code = 'A-101');

INSERT INTO rooms (code, name, building, floor, capacity, type)
SELECT 'A-102', 'Salle de cours', 'A', 1, 36, 'SALLE_COURS'
WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE code = 'A-102');

INSERT INTO rooms (code, name, building, floor, capacity, type)
SELECT 'A-204', 'Labo informatique', 'A', 2, 30, 'LABO'
WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE code = 'A-204');

INSERT INTO rooms (code, name, building, floor, capacity, type)
SELECT 'A-205', 'Labo informatique', 'A', 2, 28, 'LABO'
WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE code = 'A-205');

INSERT INTO rooms (code, name, building, floor, capacity, type)
SELECT 'B-101', 'Salle de cours', 'B', 1, 48, 'SALLE_COURS'
WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE code = 'B-101');

INSERT INTO rooms (code, name, building, floor, capacity, type)
SELECT 'B-102', 'Salle de cours', 'B', 1, 32, 'SALLE_COURS'
WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE code = 'B-102');

INSERT INTO rooms (code, name, building, floor, capacity, type)
SELECT 'B-204', 'Salle de réunion', 'B', 2, 12, 'SALLE_REUNION'
WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE code = 'B-204');

INSERT INTO rooms (code, name, building, floor, capacity, type)
SELECT 'C-010', 'Labo électronique', 'C', 0, 24, 'LABO'
WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE code = 'C-010');

INSERT INTO rooms (code, name, building, floor, capacity, type)
SELECT 'C-011', 'Labo électronique', 'C', 0, 24, 'LABO'
WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE code = 'C-011');

INSERT INTO rooms (code, name, building, floor, capacity, type)
SELECT 'C-104', 'Salle de cours', 'C', 1, 40, 'SALLE_COURS'
WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE code = 'C-104');

INSERT INTO rooms (code, name, building, floor, capacity, type)
SELECT 'AMPHI-1', 'Amphithéâtre 1', 'AMPHI', 0, 220, 'AMPHI'
WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE code = 'AMPHI-1');

INSERT INTO rooms (code, name, building, floor, capacity, type)
SELECT 'AMPHI-2', 'Amphithéâtre 2', 'AMPHI', 0, 180, 'AMPHI'
WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE code = 'AMPHI-2');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'PROJECTEUR' FROM rooms r
WHERE r.code = 'A-101' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'PROJECTEUR');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'TABLEAU_BLANC' FROM rooms r
WHERE r.code = 'A-101' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'TABLEAU_BLANC');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'TABLEAU_BLANC' FROM rooms r
WHERE r.code = 'A-102' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'TABLEAU_BLANC');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'ORDINATEURS' FROM rooms r
WHERE r.code = 'A-204' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'ORDINATEURS');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'PROJECTEUR' FROM rooms r
WHERE r.code = 'A-204' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'PROJECTEUR');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'ORDINATEURS' FROM rooms r
WHERE r.code = 'A-205' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'ORDINATEURS');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'PROJECTEUR' FROM rooms r
WHERE r.code = 'B-101' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'PROJECTEUR');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'TABLEAU_BLANC' FROM rooms r
WHERE r.code = 'B-101' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'TABLEAU_BLANC');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'TABLEAU_BLANC' FROM rooms r
WHERE r.code = 'B-102' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'TABLEAU_BLANC');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'VISIO' FROM rooms r
WHERE r.code = 'B-204' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'VISIO');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'TABLEAU_BLANC' FROM rooms r
WHERE r.code = 'B-204' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'TABLEAU_BLANC');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'PROJECTEUR' FROM rooms r
WHERE r.code = 'C-010' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'PROJECTEUR');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'ORDINATEURS' FROM rooms r
WHERE r.code = 'C-011' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'ORDINATEURS');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'PROJECTEUR' FROM rooms r
WHERE r.code = 'C-104' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'PROJECTEUR');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'TABLEAU_BLANC' FROM rooms r
WHERE r.code = 'C-104' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'TABLEAU_BLANC');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'PROJECTEUR' FROM rooms r
WHERE r.code = 'AMPHI-1' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'PROJECTEUR');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'PROJECTEUR' FROM rooms r
WHERE r.code = 'AMPHI-2' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'PROJECTEUR');

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, 'VISIO' FROM rooms r
WHERE r.code = 'AMPHI-2' AND NOT EXISTS (SELECT 1 FROM room_equipment e WHERE e.room_id = r.id AND e.equipment = 'VISIO');
