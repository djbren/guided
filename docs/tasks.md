# Tasks: first version

The work for Slides' first version, in a workable order. Tick a task only when
its checks pass. Decisions are in [decisions.md](decisions.md).

- [x] Split into npm workspaces: `packages/slides` (`@brendenchu/slides`) and
      `packages/slides-vue` (`@brendenchu/slides-vue`), with a boundary test and a
      packed-consumer check covering both (S019, S020). Follow the flow
      engine's layout.
- [x] Keep the Vue package's declarations type-only for the core: bundling
      them turns `export type * from "@brendenchu/slides"` into `export *`,
      which would advertise core runtime exports the package does not have.
      Fix before the core gains runtime exports, and cover it in the
      packed-consumer check (S020).
- [x] Add Playwright with Chromium and a mobile profile, and a browser smoke
      test of the demo page (S014).
- [x] Core: slide declarations and state: validate `slides`, derive the
      current slide, position, count and validity. The frozen reference's
      foundation state is the starting point (S005, S017, S019).
- [x] `<SlideDeck>` rendering: the `#slide` and per-ID slots, mounting only the
      current slide, and an empty or invalid state (S005, S007).
- [x] Control: optional `v-model:current`, `next`/`previous`/`go` requests,
      `can-next`/`can-previous` and `loop` (S006, S010).
- [x] Transitions: core phases as `data-slides-phase` and `data-direction`,
      `none`, `fade` and `slide` in CSS, custom names, reduced motion, and the
      outgoing slide's lifetime (S007, S021).
- [x] Input: keyboard and pointer swipe, attached by the core (S009, S019).
- [x] Accessibility: carousel roles and labels, the live region and focus
      behaviour, tested in a browser (S011).
- [x] `<SlideControls>`: previous, next and "n of m" (S004, S011).
- [x] `style.css` in the core package, re-exported by `slides-vue`, with the
      packed-consumer check covering both (S013, S020).
- [x] Server rendering and hydration test (S012).
- [ ] Demos: an image gallery and a deck of content blocks (S015).
- [ ] README usage, including how a flow controller drives Slides through props
      and events (S006).

## Later

Not part of the first version; built when the owner decides a project needs
them (S023).

- [ ] React package: `<SlideDeck>` with a render prop, over the core.
- [ ] Svelte package: `<SlideDeck>` with a snippet, over the core.
