# @guided-ui/slides

A framework-neutral core for showing slides in sequence, with transitions, and
an optional stylesheet. It has no dependencies and imports no framework.

For Vue, install
[`@guided-ui/slides-vue`](https://www.npmjs.com/package/@guided-ui/slides-vue)
instead; it includes this package.

## Install

```sh
npm install @guided-ui/slides
```

Supports Chrome and Edge 111, Firefox 114 and Safari 16.4, or later. The types need
TypeScript 5.4 or later.

With the stylesheet, the `slide` transition does not mirror in right-to-left pages
in Chrome and Edge before 120.

## Example

```ts
import { announcement, createSlideDeck } from "@guided-ui/slides";

const deck = createSlideDeck({
  slides: [
    { id: "harbour", label: "Harbour at dawn" },
    { id: "meadow", label: "Meadow in summer" },
  ],
});

deck.subscribe(() => {
  console.log(announcement(deck.getState()));
});

deck.next(); // "Slide 2 of 2: Meadow in summer"
```

The core renders nothing. It also exports helpers for what an adapter needs:
accessibility attributes, keys and swipes, and waiting for a transition to end.

## Documentation

[Usage](../../docs/slides/README.md) · [Design](../../docs/slides/design.md)

Early development: minor versions may include breaking changes. Licence: MIT.
