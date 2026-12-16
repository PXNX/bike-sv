# Bike Trip Weather Analyzer

Plan bike rides around the weather. Upload a GPX route, choose a start time, and see
the weather along the route, an elevation profile, a sun timeline and clothing
recommendations for the conditions. Trips can be saved and shared with a link.

## Features

- Parses GPX routes in the browser (distance, bounds, elevation gain/loss)
- Route map (MapLibre + CyclOSM) with click-to-add pauses
- Hourly weather along the route from Open-Meteo, sampled with ETAs and
  headwind/tailwind per sample
- Sun timeline and ride plan (estimated arrival, moving/paused time, sunset warning)
- Clothing and visibility recommendations
- Save, list and share trips (Postgres + Drizzle, Google sign-in)

## Stack

SvelteKit 3, Svelte 5, Tailwind CSS 4 + daisyUI, Drizzle ORM with Postgres,
MapLibre GL via sveaflet.

The domain logic in `src/lib/domain/` is framework-free and covered by unit tests.

## Development

```sh
bun i
bun run dev     # http://localhost:3011
bun test        # unit tests
bun run check   # svelte-check
bun run build
```

## Testing

- `bun test` – unit tests for the framework-free domain layer, colocated as `src/**/*.test.ts`.
- `bun run test:e2e` – mocked end-to-end tests with Playwright (`tests/e2e/*.e2e.ts`).
  The suite boots the dev server on port 4173 and mocks external services
  (Open-Meteo, map tiles) so it never needs the network, a database or Google auth.
  Install the browser once with `bun x playwright install chromium`.
- `bun lint` and `bun fmt` for formatting and linting.

Copy the required variables into a `.env` file:

```
DATABASE_URL=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=
APP_URL=
```
