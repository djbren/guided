import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { animationOf, finishTransitions, holdTransitions } from "./motion.js";

const slides = (page: Page) => page.locator(".slides-slide");
const shown = (page: Page) =>
  page.locator(".slides-slide:not([data-slides-phase=leaving]) h2");
// Tests that read a phase hold the transition first, so the read never races
// its end, then finish it (motion.ts).
const animation = (page: Page, phase: string) =>
  animationOf(page.locator(`.slides-slide[data-slides-phase=${phase}]`));
const finish = (page: Page) => finishTransitions(page.locator(".slides"));
const next = (page: Page) =>
  page.getByRole("button", { name: "Next slide" }).click();

test("fade runs both slides together, then unmounts the outgoing one", async ({
  page,
}) => {
  await page.goto("/harness.html?transition=fade");
  await holdTransitions(page);
  await expect(slides(page)).toHaveCount(1);
  // By keyboard: WebKit does not focus a button that is clicked.
  await page.getByRole("button", { name: "Next slide" }).focus();
  await page.keyboard.press("Enter");
  expect(await animation(page, "leaving")).toBe("slides-fade-out");
  expect(await animation(page, "entering")).toBe("slides-fade-in");
  await finish(page);
  await expect(slides(page)).toHaveCount(1);
  await expect(shown(page)).toHaveText("Meadow");
  await expect(page.getByRole("button", { name: "Next slide" })).toBeFocused();
});

test("slide travels in the direction of the move", async ({ page }) => {
  await page.goto("/harness.html?transition=slide");
  await holdTransitions(page);
  await next(page);
  await expect(page.locator(".slides")).toHaveAttribute(
    "data-direction",
    "next",
  );
  expect(await animation(page, "entering")).toBe("slides-enter-next");
  await finish(page);
  await expect(slides(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Previous slide" }).click();
  expect(await animation(page, "entering")).toBe("slides-enter-previous");
  await finish(page);
  await expect(slides(page)).toHaveCount(1);
  await expect(page.locator(".slides")).not.toHaveAttribute("data-direction");
});

test("reduced motion turns slide into fade and fade into none", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/harness.html?transition=slide");
  await holdTransitions(page);
  await next(page);
  expect(await animation(page, "entering")).toBe("slides-fade-in");
  await finish(page);
  await expect(slides(page)).toHaveCount(1);
  await page.goto("/harness.html?transition=fade");
  await next(page);
  await expect(slides(page)).toHaveCount(1);
  await expect(shown(page)).toHaveText("Meadow");
});

test("a custom transition name without CSS settles at once", async ({
  page,
}) => {
  await page.goto("/harness.html?transition=mine");
  await expect(page.locator(".slides")).toHaveAttribute(
    "data-slides-transition",
    "mine",
  );
  await next(page);
  await expect(slides(page)).toHaveCount(1);
  await expect(shown(page)).toHaveText("Meadow");
});

test("keys move from inside a slide and focus moves to the viewport", async ({
  page,
}) => {
  await page.goto("/harness.html");
  await page.getByRole("button", { name: "Inside Harbour" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(shown(page)).toHaveText("Meadow");
  await expect(page.locator(".slides-viewport")).toBeFocused();
  await page.keyboard.press("End");
  await expect(shown(page)).toHaveText("Summit");
  await page.keyboard.press("Home");
  await expect(shown(page)).toHaveText("Harbour");
});

test("arrow keys in a text field stay in the field", async ({ page }) => {
  await page.goto("/harness.html");
  const field = page.getByRole("textbox");
  await field.fill("abc");
  await field.press("ArrowLeft");
  await field.press("ArrowRight");
  await expect(shown(page)).toHaveText("Harbour");
  await expect(field).toBeFocused();
});

test("a horizontal swipe moves; a short one does not", async ({ page }) => {
  await page.goto("/harness.html");
  const box = await page.locator(".slides-viewport").boundingBox();
  if (!box) throw new Error("The viewport is not visible.");
  const y = box.y + box.height / 2;
  const swipe = async (dx: number) => {
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + dx, y, { steps: 5 });
    await page.mouse.up();
  };
  await swipe(-30);
  await expect(shown(page)).toHaveText("Harbour");
  await swipe(-120);
  await expect(shown(page)).toHaveText("Meadow");
});

test("announces moves the user makes in the live region", async ({ page }) => {
  await page.goto("/harness.html?bound");
  const status = page.locator(".slides-status");
  await expect(status).toHaveAttribute("aria-live", "polite");
  await expect(status).toHaveText("");
  await next(page);
  await expect(status).toHaveText("Slide 2 of 3: Meadow");
  await expect(page.locator(".slides-slide").first()).toHaveAttribute(
    "aria-roledescription",
    "slide",
  );
});

test("the layout never scrolls sideways", async ({ page }) => {
  await page.goto("/harness.html?transition=slide");
  await next(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test.describe("right to left", () => {
  // Movement follows the reading direction: the next slide is to the left.
  test.beforeEach(async ({ page }) => {
    await page.goto("/harness.html?transition=slide");
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
    });
  });

  test("Left moves to the next slide and Right to the previous", async ({
    page,
  }) => {
    await page.locator(".slides-viewport").focus();
    await page.keyboard.press("ArrowLeft");
    await expect(shown(page)).toHaveText("Meadow");
    await page.keyboard.press("ArrowRight");
    await expect(shown(page)).toHaveText("Harbour");
  });

  test("a swipe to the right moves to the next slide", async ({ page }) => {
    const box = await page.locator(".slides-viewport").boundingBox();
    if (!box) throw new Error("The viewport is not visible.");
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 120, y, { steps: 5 });
    await page.mouse.up();
    await expect(shown(page)).toHaveText("Meadow");
  });

  test("the next slide enters from the left", async ({ page }) => {
    const viewport = await page.locator(".slides-viewport").boundingBox();
    if (!viewport) throw new Error("The viewport is not visible.");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await holdTransitions(page);
    await next(page);
    const entering = page.locator(".slides-slide[data-slides-phase=entering]");
    // Hold the animation at its start to read where the slide comes from.
    await entering.evaluate((element) => {
      for (const animation of element.getAnimations()) {
        animation.pause();
        animation.currentTime = 0;
      }
    });
    const start = await entering.boundingBox();
    if (!start) throw new Error("The entering slide is not visible.");
    expect(start.x).toBeLessThan(viewport.x);
  });

  test("reduced motion still fades, whichever way the move goes", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await holdTransitions(page);
    await next(page);
    expect(await animation(page, "entering")).toBe("slides-fade-in");
    await finish(page);
    await expect(slides(page)).toHaveCount(1);
    await page.getByRole("button", { name: "Previous slide" }).click();
    expect(await animation(page, "entering")).toBe("slides-fade-in");
  });
});
