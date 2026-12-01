# Slides and Flow intake demo

A fictional four-step sign-up where Flow owns the steps, validation and
progress, and Slides shows each step as a slide. It is wired exactly as both
products' READMEs describe, and its browser tests prove that binding.

Sandbox demo: disposable, and nothing may depend on it.

## How it gets the packages

Neither product is released, so the demo installs packed tarballs of
`@brendenchu/flow`, `@brendenchu/flow-vue`, `@brendenchu/slides` and
`@brendenchu/slides-vue` from `vendor/`, which Git ignores. Rebuild and
reinstall them from the two product repositories with:

```sh
npm run refresh -- <flow repository> <slides repository>
```

A refresh rewrites the tarball hashes in `package-lock.json`; commit them with
the change that needed the refresh. A fresh clone needs a refresh before
`npm ci`.

## Run it

```sh
mise install
npm run refresh -- <flow repository> <slides repository>
npm run dev
npm run check
```

`check` runs formatting, lint, type checks, the build and the browser tests in
Chromium and a mobile profile.
