# Guided

Headless building blocks for step-by-step interfaces.

| Package                                        | What it does                                                                          |
| ---------------------------------------------- | ------------------------------------------------------------------------------------- |
| [`@guided-ui/slides`](packages/slides)         | A framework-neutral core for showing slides one at a time, in order, with transitions |
| [`@guided-ui/slides-vue`](packages/slides-vue) | `<SlideDeck>` and `<SlideControls>` for Vue                                           |
| [`@guided-ui/flow`](packages/flow)             | A framework-neutral engine for conditional, step-by-step journeys                     |
| [`@guided-ui/flow-vue`](packages/flow-vue)     | `useFlow` for Vue                                                                     |

Slides and Flow do not depend on each other. Flow can drive Slides through
its props and events, as the playground shows.

Early development: minor versions may include breaking changes. Licence: MIT, see [LICENSE](LICENSE).

## Documentation

- Slides: [usage](docs/slides/README.md), [design](docs/slides/design.md),
  [decisions](docs/slides/decisions.md)
- Flow: [usage](docs/flow/README.md), [design](docs/flow/design.md),
  [decisions](docs/flow/decisions.md)
- Decisions about the repository as a whole: [docs/decisions.md](docs/decisions.md)
- Releasing a new version: [docs/releasing.md](docs/releasing.md)

## Develop

Requires the Node and pnpm versions in `package.json`; `mise install` provides
both.

```sh
pnpm install
pnpm dev          # the playground: examples of both, with live settings
pnpm check        # format, lint, types, tests, build, packed packages, browser tests
```

To report a bug or contribute, see [CONTRIBUTING.md](CONTRIBUTING.md); for
security problems, [SECURITY.md](SECURITY.md).
