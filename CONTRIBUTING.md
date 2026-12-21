# Contributing

Guided has one maintainer, who plans its work outside this repository. Bug
reports and ideas are welcome as [issues](https://github.com/djbren/guided/issues/new/choose).
Report security problems privately instead, as [SECURITY.md](SECURITY.md)
describes.

## Pull requests

Small pull requests are welcome once an issue has agreed on the change. The
maintainer may decline any change, including one that works, when it does not
fit the design.

- Read the product's docs in `docs/slides/` or `docs/flow/` first. The design
  and decisions are binding: a change that contradicts them needs the
  maintainer's agreement and updates both.
- For Flow, write a failing test for the rule before the code that satisfies
  it.
- Add a changeset (`pnpm changeset`) when users of a package would notice the
  change: `minor` for a feature or a breaking change, whose entry starts with
  "Breaking:", and `patch` for anything else.
- Write prose in Canadian English, and render no branding, logo or attribution
  in a consumer's interface.
- Keep formatting changes separate from behaviour changes.

## Develop

`mise install` provides the pinned Node and pnpm. Then:

```sh
pnpm install
pnpm dev          # the playground: examples of both, with live settings
pnpm check        # must pass before a pull request
```

The Check workflow runs the same on every pull request.

`pnpm check` runs formatting, lint, types, unit tests, the build, the
packed-package checks and the browser tests in Chromium, a mobile profile,
Firefox and WebKit. Install the browsers once with
`pnpm exec playwright install chromium firefox webkit`.
