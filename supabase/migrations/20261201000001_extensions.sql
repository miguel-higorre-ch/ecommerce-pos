-- Enable trigram search for product name lookups (used from the catalog phase).
create extension if not exists pg_trgm with schema extensions;
