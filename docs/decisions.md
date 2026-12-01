# Decisions

Numbered decisions for Slides. Entries are not renumbered; a later entry that
changes an earlier one says so, and the earlier entry is marked superseded.

S001–S018 were settled with the owner on 30 November 2026, when the combined
project (now the flow and deck archive) was split into Slides and a separate
step engine. S019–S023 followed the same day, when the owner
chose a framework-neutral core with one package per framework. S024–S032
settled the open points of [design.md](design.md) when it was locked.

| ID | Decision |
| --- | --- |
| S001 | **Scope.** Slides shows slides one at a time, in order, with transitions. It has no flow logic: no validation, eligibility rules or saving. Those belong to a separate companion product. |
| S002 | **Superseded by S019.** **Vue only.** Slides is a Vue 3 library. Pure logic may live in internal modules for testing, but is not a public entry. |
| S003 | **Superseded by S020.** **Package.** `@brendenchu/slides`, private until a release is chosen. One JavaScript entry and an optional `@brendenchu/slides/style.css`. JavaScript never imports or injects CSS. |
| S004 | **Names.** The components are `SlideDeck` and `SlideControls`. The types are `Slide` (one slide), `SlideDeckState` and `SlideDeckRequest`. One item is a "slide", as in the WAI-ARIA carousel pattern. |
| S005 | **Declaring slides.** A `slides` array of `{ id, label }` declarations, rendered through one scoped `#slide` slot, with optional named slots per slide ID for hand-written slides. IDs are unique and non-empty; labels are non-blank. |
| S006 | **Control.** `v-model:current` is optional. Unbound, Slides keeps its own position. `SlideDeck` always emits `next`, `previous` and `go` requests; unbound it applies them itself, bound it leaves them to the parent. `can-next` and `can-previous` props disable movement. |
| S007 | **Mounting.** Only the current slide is mounted, plus the outgoing slide while a transition runs. Showing neighbouring slides and preloading are not in the first version. |
| S008 | **Superseded by S021.** **Transitions.** Built on Vue's `<Transition>` and CSS classes. `none`, `fade` and `slide` are built in and chosen with a `transition` prop; direction is exposed as `data-direction`; any other name works with the consumer's own CSS; reduced-motion preferences fall back to `fade` or `none`. No JavaScript animation hooks in the first version. |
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
| S019 | **Framework-neutral core.** Slides' behaviour lives in a core that imports no framework: slide declarations and validation, position and requests, looping, transition phases, keyboard and swipe input attached to an element, and the carousel's ARIA attributes. Each framework gets a thin component package over it. A boundary test enforces that the core imports nothing outside itself. Supersedes S002. |
| S020 | **Packages.** A monorepo of npm workspaces, like the flow engine: the core `@brendenchu/slides` in `packages/slides`, which also owns `style.css`, and the Vue components `@brendenchu/slides-vue` in `packages/slides-vue`. The Vue package depends on exactly the same core version, re-exports its types and `style.css`, and has Vue as an ordinary peer. Versions move in lockstep; npm workspaces only, with one root `npm run check`. JavaScript never imports or injects CSS. Supersedes S003. |
| S021 | **Transitions.** The core runs each transition's phases and exposes them as `data-slides-phase` (`entering`, `leaving`) and `data-direction`, ending a phase on `transitionend` with a timeout fallback. One `style.css` animates `none`, `fade` and `slide` for every framework; any other name works with the consumer's own CSS; reduced-motion preferences fall back to `fade` or `none`. Framework transition systems such as Vue's `<Transition>` are not used. No JavaScript animation hooks in the first version. Supersedes S008. |
| S022 | **Slide content per framework.** Each package supplies slide content in its framework's own idiom: a scoped `#slide` slot in Vue (S005), and later a render prop in React and a snippet in Svelte. Declarations (`{ id, label }`) and behaviour are shared through the core. |
| S023 | **Frameworks.** Vue is the first and, for the first version, only framework. React and Svelte packages are planned, built when the owner decides a real project needs them. Browser tests are written once and run against each framework's harness as packages are added. |
| S024 | **`v-model:current`.** A bound `<SlideDeck>` never moves itself: it emits the request (`next`, `previous` or `go`) and `update:current` with the target slide. With `v-model:current` the parent's value updates and Slides follows it; with one-way binding the parent decides. Refines S006. |
| S025 | **Overlapping transitions.** The leaving and entering slides animate at the same time in one shared grid cell, not one after the other. |
| S026 | **Moves during a transition.** A new request settles the running transition at once and starts the next; requests are never queued or ignored. |
| S027 | **Reserved IDs.** `slide`, `empty` and `default` cannot be slide IDs, because they are slot names in the Vue package; using one makes the declarations invalid. |
| S028 | **Keys in form fields.** Left, Right, Home and End are ignored while focus is in a text field, select, slider or editable content. Refines S009. |
| S029 | **Swipe threshold.** A swipe needs at least 48 px of horizontal movement, more horizontal than vertical, and is ignored when it starts on a form control. Refines S009. |
| S030 | **Slide labels.** Each slide group is labelled "n of m"; the slide's `label` is used in the live announcement, "Slide n of m: label". Refines S011. |
| S031 | **Announcements.** The live region announces only moves the user made with the controls, keys or a swipe, including requests a bound parent applies; never the first render or changes the host makes. Refines S011. |
| S032 | **Default transition.** Without a `transition` prop, Slides uses `fade`. |
| S033 | `show`, `next`, `previous` and `go` return whether they moved. `next` and `previous` take their direction from the request, so two looping slides still travel the way the user asked. Clarifies the design; set during the first core slice. |
| S034 | `configure` also accepts `current`, which it sets exactly and without a transition, even when the slide is not declared. A bound `<SlideDeck>` uses it so an undeclared `current` shows as `invalid-current` instead of being ignored. The store's type is `SlideDeckStore`, so it does not collide with the `<SlideDeck>` component. Refines S004; set during the first component slice. |
| S035 | Keys are ignored in any `input`, not only text fields and sliders, because radios and other inputs use arrow keys natively; they still work on buttons inside a slide. Swipes never start on any form control, buttons included. Refines S028 and S029; found by the first browser tests. |
