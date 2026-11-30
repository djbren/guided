# Decisions

Numbered decisions for Slides. Entries are not renumbered; a later entry that
changes an earlier one says so, and the earlier entry is marked superseded.

S001–S018 were settled with the owner on 30 November 2026, when the combined
project was split into Slides and a separate flow engine.

| ID | Decision |
| --- | --- |
| S001 | **Scope.** Slides shows slides one at a time, in order, with transitions. It has no flow logic: no validation, eligibility rules or saving. Those belong to a separate companion product. |
| S002 | **Vue only.** Slides is a Vue 3 library. Pure logic may live in internal modules for testing, but is not a public entry. |
| S003 | **Package.** `@brendenchu/slides`, private until a release is chosen. One JavaScript entry and an optional `@brendenchu/slides/style.css`. JavaScript never imports or injects CSS. |
| S004 | **Names.** The components are `SlideDeck` and `SlideControls`. The types are `Slide` (one slide), `SlideDeckState` and `SlideDeckRequest`. One item is a "slide", as in the WAI-ARIA carousel pattern. |
| S005 | **Declaring slides.** A `slides` array of `{ id, label }` declarations, rendered through one scoped `#slide` slot, with optional named slots per slide ID for hand-written slides. IDs are unique and non-empty; labels are non-blank. |
| S006 | **Control.** `v-model:current` is optional. Unbound, Slides keeps its own position. `SlideDeck` always emits `next`, `previous` and `go` requests; unbound it applies them itself, bound it leaves them to the parent. `can-next` and `can-previous` props disable movement. |
| S007 | **Mounting.** Only the current slide is mounted, plus the outgoing slide while a transition runs. Showing neighbouring slides and preloading are not in the first version. |
| S008 | **Transitions.** Built on Vue's `<Transition>` and CSS classes. `none`, `fade` and `slide` are built in and chosen with a `transition` prop; direction is exposed as `data-direction`; any other name works with the consumer's own CSS; reduced-motion preferences fall back to `fade` or `none`. No JavaScript animation hooks in the first version. |
| S009 | **Input.** Left, Right, Home and End keys while focus is inside the slider. Horizontal pointer swipe with a distance threshold, on by default and turned off with `:swipe="false"`. No scroll-wheel navigation. |
| S010 | **Looping and autoplay.** A `loop` prop, off by default, wraps from last to first. Autoplay is deferred: WCAG 2.2.2 needs a visible pause control and pausing on hover and focus, so it is a feature in its own right. |
| S011 | **Accessibility.** Follow the WAI-ARIA carousel pattern: a labelled region described as a carousel, each slide a group labelled "n of m", controls as real buttons, a polite live region announcing changes the user makes, and focus that stays on the control used. |
| S012 | **Server rendering.** The current slide renders on the server and hydrates cleanly. Keyboard, swipe and transitions attach only in the browser. |
| S013 | **Styling.** Unstyled by default. `style.css` provides layout, the built-in transitions and default controls, themed through `--slides-*` custom properties. Hooks are `deck-*` classes and `data-slides-*` attributes. No branding is rendered. |
| S014 | **Checks.** The foundation's checks (format, lint, types, Vitest, build, packed consumer), plus Playwright browser tests in Chromium and a mobile profile once there is a component to drive. Server rendering and hydration get a Node unit test. |
| S015 | **Demos.** An image gallery and a deck of content blocks. Form wizards belong to the flow engine; a combined demo waits until both products exist. |
| S016 | **Process.** The README, this file, [tasks.md](tasks.md) and the package's checks. No board, verification catalogue or evidence packs unless something specific calls for them. |
| S017 | **Origin.** A fresh repository scaffolded from the TypeScript project foundation (revision `b04a974`) with its Vue profile. Code reused from the frozen Flow reference is copied deliberately and noted in the commit that brings it in; no history is carried. |
| S018 | **Status.** Early development. No public release. Licence: not yet decided. |
