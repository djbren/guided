# Intake example

A fictional four-step sign-up where Flow owns the steps, validation and
progress, and Slides shows each step as a slide. It is wired exactly as both
products' usage docs describe, and its browser tests in `e2e/intake` prove that
binding.

Like the other examples, it reads the packages' source, so it needs no build.
Run it from the repository root with `npm run dev:intake`.
