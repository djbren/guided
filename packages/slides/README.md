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

## Example

```ts
import { createSlideDeckController } from "@guided-ui/slides";

const deck = createSlideDeckController({
  id: "gallery",
  label: "Gallery",
  slides: [
    { id: "harbour", label: "Harbour at dawn" },
    { id: "meadow", label: "Meadow in summer" },
  ],
});

deck.subscribe(() => {
  console.log(deck.getView().announcement);
});

deck.request({ type: "next" }); // "Slide 2 of 2: Meadow in summer"
```

The core renders nothing. Its controller holds everything a framework package
shares: requests, announcements, focus, keys and swipes, and waiting for a
transition to end. A package renders the controller's view. `createSlideDeck`
is the state alone, with no page.

## Documentation

[Usage](https://github.com/djbren/guided/blob/main/docs/slides/README.md) · [Design](https://github.com/djbren/guided/blob/main/docs/slides/design.md)

Early development: minor versions may include breaking changes. Licence: MIT.
