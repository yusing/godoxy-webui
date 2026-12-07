# GoDoxy WebUI

Frontend control plane for [GoDoxy](https://github.com/yusing/godoxy), built with Svelte 5, SvelteKit (static SPA), Tailwind CSS v4, and Bits UI v2.

Production builds output static assets to `dist/client`, which the parent GoDoxy Go module embeds via `embed.go`.

## Testing

- `bun run test` runs the unit tests, then renders every Storybook story as a test in headless Chromium.
- `bun run test:stories` runs only the story tests. It downloads Chromium through Playwright on first use. On Linux hosts missing browser libraries, run `bunx playwright install --with-deps chromium` once.
- `bun run storybook` serves the stories at http://localhost:6006.
