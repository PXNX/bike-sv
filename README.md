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
bun test        # domain unit tests
bun run check   # svelte-check
bun run build
```

Copy the required variables into a `.env` file:

```
DATABASE_URL=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=
APP_URL=
```
