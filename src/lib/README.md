# Library Modules (`src/lib`)

## Overview
Shared domain libraries for the eyewear platform, separating PostgreSQL persistence and catalog seed fallback from pure optical domain types, temple-code parsing, and fit-score calculation.

## Subdirectories & Boundaries
- `db`: [./db/README.md](./db/README.md) - Drizzle ORM PostgreSQL schema, lazy singleton connection management, catalog queries with seed fallback, and database seeding.
- `optical`: [./optical/README.md](./optical/README.md) - Pure optical domain types, temple-code measurement parser, frame width estimator, and weighted fit similarity scoring/ranking.
