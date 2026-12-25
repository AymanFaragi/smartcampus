ALTER TABLE security_event ADD COLUMN event_type VARCHAR(20) DEFAULT 'VERROUILLAGE' NOT NULL;
ALTER TABLE security_event ALTER COLUMN event_type DROP DEFAULT;
ALTER TABLE security_event ADD CONSTRAINT ck_security_event_type CHECK (event_type IN ('ECHEC_CONNEXION', 'VERROUILLAGE'));

CREATE INDEX ix_security_event_occurred_at ON security_event (occurred_at);
