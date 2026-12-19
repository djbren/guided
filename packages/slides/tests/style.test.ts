import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync(
  new URL("../style.css", import.meta.url),
  "utf8",
).replace(/\/\*[\s\S]*?\*\//g, "");

const selectorLists = [...css.matchAll(/([^{};]+)\{/g)].map(([, list = ""]) =>
  list.split(",").map((selector) => selector.trim().replace(/\s+/g, " ")),
);

// Chrome and Edge before 120 do not support :dir(), and a browser drops a whole
// rule when it does not support one selector in its list.
test(":dir() never shares a selector list with a selector that works without it", () => {
  const withDir = selectorLists.filter((list) =>
    list.some((selector) => selector.includes(":dir(")),
  );
  expect(withDir).not.toHaveLength(0);
  for (const list of withDir)
    expect(list.filter((selector) => !selector.includes(":dir("))).toEqual([]);
});
