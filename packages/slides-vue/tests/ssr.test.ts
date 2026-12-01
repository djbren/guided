// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { SlideDeck, SlideControls } from "../src/index.js";

const slides = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Beta" },
];
const app = (onPrevious = () => undefined) =>
  createSSRApp({
    render: () =>
      h(
        SlideDeck,
        { slides, label: "Gallery", current: "b", onPrevious },
        {
          slide: ({ slide }: { slide: { label: string } }) =>
            h("p", slide.label),
          default: () => h(SlideControls),
        },
      ),
  });

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

it("renders the current slide on the server", async () => {
  const html = await renderToString(app());
  expect(html).toContain("<p>Beta</p>");
  expect(html).not.toContain("Alpha</p>");
  expect(html).toContain('aria-roledescription="carousel"');
  expect(html).toContain('aria-label="2 of 2"');
  expect(html).not.toContain("data-slides-phase");
});

it("hydrates without mismatches, then attaches input", async () => {
  const html = await renderToString(app());
  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.append(container);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
  let previous = 0;
  app(() => {
    previous += 1;
  }).mount(container);
  expect(warn).not.toHaveBeenCalled();
  expect(error).not.toHaveBeenCalled();
  container
    .querySelector(".slides")
    ?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }),
    );
  expect(previous).toBe(1);
});
