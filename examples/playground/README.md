# Playground

Four examples of Slides and Flow with a drawer of settings: a picture gallery,
written cards, a sign-up guided by Flow, and the same sign-up shown by Slides.
Every change applies at once and updates the code shown below the example. Only
the version of the questions restarts it. The address keeps the settings, so a
copied link reopens the same setup.

It reads the packages' source, so it needs no build. Run it from the repository
root with `pnpm dev`.

`harness.html` is a plain page for the Slides browser tests, not an example.

To add a setting, add its default and its field in `src/settings.ts`, use it in
the example, and add it to `src/snippet.ts`.
