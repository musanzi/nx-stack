# API guidelines

## API testing

- Run `pnpm test:api` after API behavior changes. The unit suite requires no environment file or running services.
- Run `pnpm test:api --args=validate-credentials` to filter specs by path.
- Run `pnpm typecheck:api:tests` to check specs, fixtures, and runner configuration. `pnpm typecheck` also includes this check.
- Place `*.spec.ts` files beside the code under test and import Vitest functions explicitly. Use Nest testing modules for dependency-injected providers and call exported helpers directly.
- Test observable outcomes and consequential side effects, including effects that must not occur after failure. Mock infrastructure dependencies and keep business logic under test.
- Add regression tests for bug fixes. Skip construction-only tests and tests of methods that only forward a call. No numeric coverage threshold applies.

## Database migrations

Every entity change ships with a generated migration. Generate it with the app script inside the API container, where the database is reachable; the migrations folder is bind-mounted, so the file lands in the repository:

```sh
docker compose -f compose.dev.yml exec api pnpm db:migrate --name=<PascalCaseName>
docker compose -f compose.dev.yml exec api pnpm db:up
```

The container writes the file as root: hand it back with `docker compose -f compose.dev.yml exec api chown <uid>:<gid> /app/apps/api/src/modules/database/migrations/<file>`, using your `id -u` and `id -g`.

Read the generated SQL: every statement must follow from your change. An unexplained statement, such as dropping and re-adding an existing column, means an entity has drifted from the schema; fix the entity's column options and regenerate rather than deleting lines. Generation diffs the schema only: a data backfill (such as marking existing rows) goes into the generated `up()` after the schema statements. Check the migration both ways with `pnpm db:down` and `pnpm db:up` in the same container.
