# Tasks: first version

The work for Slides' first version, in a workable order. Tick a task only when
its checks pass. Decisions are in [decisions.md](decisions.md).

- [ ] Add Playwright with Chromium and a mobile profile, and a browser smoke
      test of the demo page (S014).
- [ ] Slide declarations and state: validate `slides`, derive the current
      slide, position, count and validity. The frozen reference's foundation
      state is the starting point (S005, S017).
- [ ] `<SlideDeck>` rendering: the `#slide` and per-ID slots, mounting only the
      current slide, and an empty or invalid state (S005, S007).
- [ ] Control: optional `v-model:current`, `next`/`previous`/`go` requests,
      `can-next`/`can-previous` and `loop` (S006, S010).
- [ ] Transitions: `none`, `fade` and `slide`, `data-direction`, custom names,
      reduced motion, and the outgoing slide's lifetime (S007, S008).
- [ ] Input: keyboard and pointer swipe (S009).
- [ ] Accessibility: carousel roles and labels, the live region and focus
      behaviour, tested in a browser (S011).
- [ ] `<SlideControls>`: previous, next and "n of m" (S004, S011).
- [ ] `style.css` as a second package entry, with the packed-consumer check
      covering it (S003, S013).
- [ ] Server rendering and hydration test (S012).
- [ ] Demos: an image gallery and a deck of content blocks (S015).
- [ ] README usage, including how a flow controller drives Slides through props
      and events (S006).
