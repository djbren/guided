# Releasing

How a new version of Slides or Flow reaches npm (G024). Each product versions
on its own, and its core and Vue package move in lockstep (Changesets' fixed
groups). The owner runs every step that changes `main`; the workflow only
publishes.

A package that is not on npm yet needs a placeholder and a trusted publisher
first; see [A new package](#a-new-package).

## 1. Check

On an up-to-date `main` with a clean working tree:

```sh
pnpm install --frozen-lockfile
pnpm audit
pnpm check
```

## 2. Version

```sh
pnpm changeset version
```

This turns the pending changesets into new versions and changelog entries, and
deletes them. Review the result before going on:

- Each product's core and Vue package have the same new version, and the Vue
  package depends on exactly that core version.
- The bump matches the changes: `minor` for a feature or a breaking change,
  whose entry starts with "Breaking:", `patch` for anything else.
- Each changelog entry reads well for someone who only uses the package.

Run `pnpm check` again, then commit the versions and changelogs as
`chore: release` with the new versions in the body, and push `main`.

## 3. Publish

Pushing a commit that changes a package's `package.json` to `main` starts the
publish workflow, `.github/workflows/publish.yml` (G026). It runs `pnpm check`,
then `scripts/publish.mjs`, which publishes each package whose version is not
on npm yet and tags it, such as `@guided-ui/slides@0.1.0`; the workflow pushes
the tags. pnpm packs each package, and the npm CLI publishes the tarball
through trusted publishing, which adds provenance. No npm token is stored.

A version already on npm is skipped, so a failed run can be retried from the
Actions tab with **Run workflow**. `node scripts/publish.mjs --dry-run` shows
locally what would be published.

## 4. Verify

For each published package:

- Its npm page shows the new version with provenance.
- `npm view <package> version dist-tags` gives the new version as `latest`.
- In a fresh folder, installing all four packages and running
  `npm audit signatures` passes.

The packed-consumer checks in `pnpm check` already prove the tarballs install
and work, so no further smoke test is needed.

## A new package

npm links a trusted publisher only to a package that exists, so a package's
first version is a placeholder the owner publishes by hand, with 2FA:

1. In an empty folder, write a `package.json` with the package's `name`,
   `"version": "0.0.0"`, `"license": "MIT"`, the `repository` from the real
   manifest and `"description": "Placeholder; use 0.1.0 or later."`, and a
   `README.md` that says the same. Run `npm publish --access public`, then
   check that `npm access get status <package>` says `public`. An
   organisation's packages can start private, and npm then answers 404 to
   everyone outside it; `npm access set status=public <package>` fixes that.
   npm also adds a public `0.0.0-stage` version to a new package.
2. On the package's settings page on npmjs.com, add a trusted publisher for
   GitHub Actions: user `djbren`, repository `guided`, workflow `publish.yml`,
   environment `npm`, and allow `npm publish`. Every field is case-sensitive.
   A new trusted publisher expires unless it publishes within two days, so add
   it only when the release is ready.
3. Release as above. The real manifest starts at `0.0.0`, which the publish
   script finds on npm and skips, so the first real version is the one
   Changesets sets.
4. Once the release is verified, run
   `npm deprecate <package>@0.0.0 "Placeholder; use a later version."` and the
   same for `<package>@0.0.0-stage`, and
   under **Publishing access** choose "Require two-factor authentication and
   disallow tokens". Trusted publishing keeps working.

## Dependencies

Dependabot proposes updates every Monday and fixes for vulnerable
dependencies at once (G028). Merge its pull requests once Check passes. It
does not read `mise.toml`, so update Node and pnpm by hand: change `mise.toml`,
`packageManager` and `engines` in the root `package.json` together, then run
`pnpm check`. A TypeScript minor or major is the owner's decision, and changes
the supported compiler named in `AGENTS.md`.
