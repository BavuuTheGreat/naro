-- Test-only: pre-create the app role with a throwaway password (V2 creates it without one).
CREATE ROLE naro_app LOGIN PASSWORD 'naro_app_test';
