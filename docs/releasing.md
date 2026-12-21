# Releasing

How a new version of Slides or Flow reaches npm (G024). Each product versions
on its own, and its core and Vue package move in lockstep (Changesets' fixed
groups). The owner runs every step that changes `main`; the workflow only
publishes.

The first release also needs the history review done and the repository
public, and the publish workflow added; the owner tracks those outside this
repository.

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

Pushing a version commit starts the publish workflow. It runs the checks,
publishes each package whose version is not on npm yet, with provenance and
public access, through npm trusted publishing, and pushes a tag for each
published version, such as `@guided-ui/slides@0.1.0`. No npm token is stored.

If trusted publishing cannot be linked before a package exists, the owner
publishes that package's first version by hand, then links the workflow.

## 4. Verify

For each published package:

- Its npm page shows the new version with provenance.
- `npm view <package> version dist-tags` gives the new version as `latest`.
- In a fresh folder, installing all four packages and running
  `npm audit signatures` passes.

The packed-consumer checks in `pnpm check` already prove the tarballs install
and work, so no further smoke test is needed.
