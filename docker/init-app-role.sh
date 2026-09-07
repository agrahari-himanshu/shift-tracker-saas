#!/bin/bash
# Initialize non-superuser app role for shift_tracker database
# (TDD §4.2 — Phase 1 closeout: app DB role must be non-superuser to enforce RLS)

set -e

# Get the app password from environment, with a development default
APP_PASSWORD="${POSTGRES_APP_PASSWORD:-shift_tracker_app_dev}"

# Execute the SQL to create the app role and grant permissions
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
  -- Create the app role with password
  CREATE ROLE shift_tracker_app WITH
    LOGIN
    PASSWORD '$APP_PASSWORD'
    NOINHERIT;

  -- Grant connection to the database
  GRANT CONNECT ON DATABASE shift_tracker TO shift_tracker_app;

  -- Grant usage on public schema
  GRANT USAGE ON SCHEMA public TO shift_tracker_app;

  -- Grant all sequence permissions (for auto-increment operations)
  GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO shift_tracker_app;

  -- Grant all table permissions (SELECT, INSERT, UPDATE, DELETE)
  -- This covers all tenant-scoped tables where RLS policies will enforce row-level access
  GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO shift_tracker_app;

  -- Set defaults for future objects created in the schema
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON SEQUENCES TO shift_tracker_app;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON TABLES TO shift_tracker_app;
EOSQL

echo "shift_tracker_app role created successfully"
