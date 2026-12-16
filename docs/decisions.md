# Decisions

Numbered decisions about the repository as a whole. Each product's own
decisions are in [slides/decisions.md](slides/decisions.md) (S) and
[flow/decisions.md](flow/decisions.md) (F). Entries are not renumbered; a later
entry that changes an earlier one says so.

G001–G007 were settled with the owner on 15 December 2026.

| ID   | Decision                                                                                                                                                                                                                                                                                                                                             |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G001 | **Amended by G007.** **Repository.** One repository of npm workspaces holds two independent products, Slides and Flow. Neither imports the other; they connect through Slides' props and events. Each package lives in its own folder, so either product can be split out with `git subtree split`.                                                  |
| G002 | **Packages.** `@brendenchu/slides` and `@brendenchu/slides-vue`, `@brendenchu/flow` and `@brendenchu/flow-vue`, each in a folder named after it under `packages/`. Demos are private workspaces under `examples/`, one per product plus `intake`, where Flow drives Slides. All packages are private until a release is chosen.                      |
| G003 | **Versions.** Each product versions on its own; its core and Vue package move in lockstep. Versions stay on 0.x until the public contract is stable.                                                                                                                                                                                                 |
| G004 | **Names.** Names are plain and descriptive. A package's name says what it does and is the namespace for its CSS hooks and data attributes, such as `slides-*`. Component names compound the item word, such as `SlideDeck` and `SlideControls`. The units are a **slide** in Slides and a **step** in Flow; a **page** is a screen the host renders. |
| G005 | **Records.** Each product's usage, design, decisions and tasks live in `docs/<product>/`; this file holds decisions about the repository.                                                                                                                                                                                                            |
| G006 | **Further packages.** New packages join only when an application needs them. Candidates: saving and restoring progress, a step frame that manages focus when the step changes, and a progress indicator built on Flow's step list.                                                                                                                   |
| G007 | **Package manager.** pnpm replaces npm (amends G001), pinned in `packageManager` and `mise.toml`. Packages depend on each other with `workspace:*`, which pnpm replaces with the exact version when it packs. Each package sees only the dependencies it declares. The packed-consumer checks install into a plain npm project, as most users do.    |
