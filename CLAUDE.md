# Repository guidelines

## Project structure

- In `apps/web`, keep state and data access separate from presentational UI. Put custom styles in `apps/web/src/styles/`.
- Import API types through `@nx-stack/api-contracts`.

## Code style and naming

Format changed files with Prettier; the ESLint config does not check formatting.

Don't write comments in code. Give classes, methods, and functions clear names instead.

Use kebab-case filenames, PascalCase classes, and camelCase members. Follow neighboring modules and filenames, such as `reset-password.handler.ts`.

For frontend implementation, use the angular-developer skill.

## Commits and pull requests

Use a Conventional Commit prefix, such as `feat:`, `fix:`, `refactor(web):`, or `docs:`. Follow it with a concise description. Commitlint enforces this format. The pre-commit hook runs lint.

In pull requests, describe the problem, the resulting behavior, and how you checked the changes. Link relevant issues. Include screenshots for visual changes.

## Checking your work in the dev stack

The user's development stack runs in Docker from `compose.dev.yml`: web on `WEB_PORT`, API on `API_PORT`. Check behavior against this one stack, with curl or the browser:

- The image holds a copy of the source, so `restart` runs the old code. After any change, rebuild the service: `docker compose -f compose.dev.yml up -d --build api` (or `web`). When the stack runs under `docker compose -f compose.dev.yml watch`, source edits sync and reload without a rebuild.
- Read logs with `docker compose -f compose.dev.yml logs --tail=100 api`.
- Emails land in Mailpit, at http://localhost:8025 and its API at `/api/v1/messages`.
- Sign-in allows 5 attempts per minute per client; a scripted check that signs in more often gets 429.

Run servers only through this stack: `pnpm dev`, `pnpm dev:api`, `pnpm dev:web`, `nx serve`, or a second `compose up` from another directory start a second copy that can exhaust the machine's memory. Before starting the stack, run `docker compose ls`: when another project's stack holds the same ports, ask the user whether to stop it or run this one beside it on other `API_PORT` and `WEB_PORT` values in `.env` (Mailpit's fixed 8025 then needs a compose override file). For static checks, run `pnpm lint`, `pnpm typecheck`, and `pnpm test:api`.
