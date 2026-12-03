#!/bin/sh
set -eu

for service in auth room booking incident; do
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
    -v db="${service}_db" -v usr="${service}_user" -v pwd="$SERVICES_DB_PASSWORD" <<'SQL'
CREATE USER :"usr" WITH PASSWORD :'pwd';
CREATE DATABASE :"db" OWNER :"usr";
REVOKE ALL ON DATABASE :"db" FROM PUBLIC;
SQL
done
