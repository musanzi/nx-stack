# Repository guidelines

## Project structure

This pnpm and Nx monorepo is a starter for NestJS and Angular applications. Use these directories:

- `apps/api/src/modules/`: NestJS feature modules with CQRS handlers, DTOs, and TypeORM entities. Migrations live in `apps/api/src/modules/database/migrations/`; see Database migrations.
- `apps/web/src/app/`: Angular portals organized into `domains/`, `core/`, and `shared/`. Keep state and data access separate from presentational UI.
- `apps/web/public/`: static assets. Put custom styles in `apps/web/src/styles/`.
- `libs/api-contracts/`: generated OpenAPI schema and types. Import types through `@nx-stack/api-contracts`.

## Code style and naming

Use two-space indentation, single quotes, and semicolons. Prettier uses a 120-character print width and omits trailing commas. Follow ESLint and Angular template accessibility rules.

Don't write comments in code. Give classes, methods, and functions clear names instead.

Use kebab-case filenames, PascalCase classes, and camelCase members. Follow neighboring modules and filenames, such as `create-stand.handler.ts`. Use kebab-case for Angular component selectors and camelCase for directive selectors.

For frontend implementation, use the angular-developer skill.

## API testing

- Run `pnpm test:api` after API behavior changes. The unit suite requires no environment file or running services.
- Run `pnpm test:api:watch` while editing, or `pnpm test:api --args=validate-credentials` to filter specs by path.
- Run `pnpm typecheck:api:tests` to check specs, fixtures, and runner configuration. `pnpm typecheck` also includes this check.
- Place `*.spec.ts` files beside the code under test and import Vitest functions explicitly. Use Nest testing modules for dependency-injected providers and call exported helpers directly.
- Test observable outcomes and consequential side effects, including effects that must not occur after failure. Mock infrastructure dependencies and keep business logic under test.
- Add regression tests for bug fixes. Skip construction-only tests and tests of methods that only forward a call. No numeric coverage threshold applies.

## Commits and pull requests

Use a Conventional Commit prefix, such as `feat:`, `fix:`, `refactor(web):`, or `docs:`. Follow it with a concise description. Commitlint enforces this format. The pre-commit hook runs lint.

In pull requests, describe the problem, the resulting behavior, and how you checked the changes. Link relevant issues. Include screenshots for visual changes.

## Database migrations

Every entity change ships with a generated migration. Generate it with the app script inside the API container, where the database is reachable; the migrations folder is bind-mounted, so the file lands in the repository:

```sh
docker compose -f compose.dev.yml exec api pnpm db:migrate --name=<PascalCaseName>
docker compose -f compose.dev.yml exec api pnpm db:up
```

The container writes the file as root: hand it back with `docker compose -f compose.dev.yml exec api chown <uid>:<gid> /app/apps/api/src/modules/database/migrations/<file>`, using your `id -u` and `id -g`.

Read the generated SQL: every statement must follow from your change. An unexplained statement, such as dropping and re-adding an existing column, means an entity has drifted from the schema; fix the entity's column options and regenerate rather than deleting lines. Generation diffs the schema only: a data backfill (such as marking existing rows) goes into the generated `up()` after the schema statements. Check the migration both ways with `pnpm db:down` and `pnpm db:up` in the same container.

## Checking your work in the dev stack

The user's development stack runs in Docker from `compose.dev.yml`: web on `WEB_PORT`, API on `API_PORT`. Check behavior against this one stack, with curl or the browser:

- The image holds a copy of the source, so `restart` runs the old code. After any change, rebuild the service: `docker compose -f compose.dev.yml up -d --build api` (or `web`). When the stack runs under `docker compose -f compose.dev.yml watch`, source edits sync and reload without a rebuild.
- Read logs with `docker compose -f compose.dev.yml logs --tail=100 api`.
- Emails land in Mailpit, at http://localhost:8025 and its API at `/api/v1/messages`.
- Sign-in allows 5 attempts per minute per client; a scripted check that signs in more often gets 429.

Run servers only through this stack: `pnpm dev`, `pnpm dev:api`, `pnpm dev:web`, `nx serve`, or a second `compose up` from another directory start a second copy that can exhaust the machine's memory. Before starting the stack, run `docker compose ls`: when another project's stack holds the same ports, ask the user whether to stop it or run this one beside it on other `API_PORT` and `WEB_PORT` values in `.env` (Mailpit's fixed 8025 then needs a compose override file). For static checks, run `pnpm lint`, `pnpm typecheck`, and `pnpm test:api`.
