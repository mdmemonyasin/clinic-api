-- The tables you start with. Never edit a migration that has already run.
-- To change the database, add a new file: 002_..., 003_... They run in order, once each.

CREATE TABLE doctors (
  id        INTEGER PRIMARY KEY,
  name      TEXT NOT NULL,
  specialty TEXT NOT NULL
);

CREATE TABLE appointments (
  id           INTEGER PRIMARY KEY,
  doctor_id    INTEGER NOT NULL REFERENCES doctors(id),
  patient_name TEXT NOT NULL,
  starts_at    TEXT NOT NULL,                    -- like 2027-01-05T10:00
  status       TEXT NOT NULL DEFAULT 'booked'
               CHECK (status IN ('booked', 'cancelled'))
);

INSERT INTO doctors (id, name, specialty) VALUES
  (1, 'Dr. Meera Iyer',    'General'),
  (2, 'Dr. Arjun Rao',     'Dental'),
  (3, 'Dr. Sana Sheikh',   'Skin'),
  (4, 'Dr. Vikram Joshi',  'Eye');
