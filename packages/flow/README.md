# @guided-ui/flow

A framework-neutral engine for conditional, step-by-step journeys: which steps
apply, when the user may move forward, and when the journey is complete. It
renders nothing, has no dependencies and imports no framework.

For Vue, install
[`@guided-ui/flow-vue`](https://www.npmjs.com/package/@guided-ui/flow-vue)
instead; it includes this package.

## Install

```sh
npm install @guided-ui/flow
```

Supports Chrome and Edge 111, Firefox 114 and Safari 16.4, or later. The types need
TypeScript 5.4 or later.

## Example

```ts
import { createFlow } from "@guided-ui/flow";

const answers = { type: "Logo" };

const flow = createFlow({
  id: "intake",
  revision: "1",
  steps: [
    { id: "type" },
    { id: "details", eligible: () => answers.type === "Website" },
    { id: "review" },
  ],
});

const outcome = await flow.next();
console.log(outcome.status); // "advanced"
console.log(flow.getState().current); // "review": "details" does not apply
```

## Documentation

[Usage](https://github.com/djbren/guided/blob/main/docs/flow/README.md) · [Design](https://github.com/djbren/guided/blob/main/docs/flow/design.md)

Early development: minor versions may include breaking changes. Licence: MIT.
