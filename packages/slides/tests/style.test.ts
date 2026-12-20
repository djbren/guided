import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync(
  new URL("../style.css", import.meta.url),
  "utf8",
).replace(/\/\*[\s\S]*?\*\//g, "");

const selectorLists = [...css.matchAll(/([^{};]+)\{/g)].map(([, list = ""]) =>
  list.split(",").map((selector) => selector.trim().replace(/\s+/g, " ")),
);

// Build tools rewrite :dir() into a list of languages for older browsers, which
// is wrong for a page that sets its direction without one of those languages.
test("the stylesheet does not use :dir()", () => {
  expect(css).not.toContain(":dir(");
  expect(css).toContain('[data-slides-reading="rtl"]');
});

// A deck can sit inside another deck's slide, which must not animate it.
test("a transition styles only the deck's own slides", () => {
  const moving = selectorLists
    .flat()
    .filter((selector) => selector.includes("[data-slides-transition"));
  expect(moving).not.toHaveLength(0);
  for (const selector of moving)
    expect(selector).toContain("> .slides-viewport > .slides-slide");
});
