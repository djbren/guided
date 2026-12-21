import type { Locator, Page } from "@playwright/test";

/**
 * Makes every deck's transitions last a minute, so a test can read a phase
 * without racing its end. Call it after each `page.goto`, and end the
 * transition with `finishTransitions` before waiting for it to settle.
 */
export async function holdTransitions(page: Page): Promise<void> {
  await page.addStyleTag({
    content: ".slides { --slides-duration: 60s !important; }",
  });
}

/** The computed animation of the slide `slide` finds, once it exists. */
export function animationOf(slide: Locator): Promise<string> {
  return slide.evaluate((element) => getComputedStyle(element).animationName);
}

/**
 * Finishes every animation under `scope`, which fires `animationend` as the
 * browser would, so the deck settles the way it does after a real transition.
 */
export async function finishTransitions(scope: Locator): Promise<void> {
  await scope.evaluate((root) => {
    for (const animation of root.getAnimations({ subtree: true }))
      animation.finish();
  });
}
