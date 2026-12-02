CREATE TABLE revoked_token (
    token_id   VARCHAR(36) PRIMARY KEY,
    expires_at TIMESTAMP   NOT NULL,
    revoked_at TIMESTAMP   NOT NULL
);

CREATE INDEX ix_revoked_token_expires_at ON revoked_token (expires_at);
