# Guided

Packages for building guided, step-by-step interfaces.

| Package                                         | What it does                                                                          |
| ----------------------------------------------- | ------------------------------------------------------------------------------------- |
| [`@brendenchu/slides`](packages/slides)         | A framework-neutral core for showing slides one at a time, in order, with transitions |
| [`@brendenchu/slides-vue`](packages/slides-vue) | `<SlideDeck>` and `<SlideControls>` for Vue                                           |
| [`@brendenchu/flow`](packages/flow)             | A framework-neutral engine for conditional, step-by-step journeys                     |
| [`@brendenchu/flow-vue`](packages/flow-vue)     | `useFlow` for Vue                                                                     |

Slides and Flow do not depend on each other. Flow can drive Slides through
its props and events, as the intake example shows.

Early development. No public release. Licence: not yet decided.

## Documentation

- Slides: [usage](docs/slides/README.md), [design](docs/slides/design.md),
  [decisions](docs/slides/decisions.md)
- Flow: [usage](docs/flow/README.md), [design](docs/flow/design.md),
  [decisions](docs/flow/decisions.md)
- Decisions about the repository as a whole: [docs/decisions.md](docs/decisions.md)

## Develop

Requires the Node and npm versions in `package.json` (`mise.toml` pins them).

```sh
npm install
npm run dev:slides   # Slides demos
npm run dev:flow     # Flow demos
npm run dev:intake   # Flow driving Slides
npm run check        # format, lint, types, tests, build, packed packages, browser tests
```
