import { expect, test } from "@playwright/test";

test("the demos load without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "SlideDeck demos" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("the gallery loops from the last scene to the first", async ({ page }) => {
  await page.goto("/");
  const gallery = page.getByRole("region", { name: "Fictional landscapes" });
  await gallery.getByRole("button", { name: "Previous slide" }).click();
  await expect(
    gallery.getByText("Dunes at dusk", { exact: true }),
  ).toBeVisible();
  await expect(gallery.locator(".slides-slide")).toHaveCount(1);
});

test("the deck follows its contents list and its controls", async ({
  page,
}) => {
  await page.goto("/");
  const deck = page.getByRole("region", { name: "A fictional plan" });
  await page
    .getByRole("navigation", { name: "Deck contents" })
    .getByRole("button", { name: "What people said" })
    .click();
  await expect(
    deck.getByText("“We would walk it every weekend.”"),
  ).toBeVisible();
  await deck.getByRole("button", { name: "Next slide" }).click();
  await expect(deck.getByRole("heading", { name: "Next steps" })).toBeVisible();
  await expect(deck.locator(".slides-position")).toHaveText("4 of 4");
});

test("the full-viewport deck fills the window and never scrolls", async ({
  page,
}) => {
  await page.goto("/fullscreen.html");
  const size = page.viewportSize();
  if (!size) throw new Error("No viewport size.");
  const box = await page.locator(".slides-viewport").boundingBox();
  expect(box?.width).toBeCloseTo(size.width, 0);
  expect(box?.height).toBeCloseTo(size.height, 0);
  await expect(page.locator(".slides-viewport")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("heading", { name: "The problem", level: 1 }),
  ).toBeVisible();
  await expect(page.locator(".slides-slide")).toHaveCount(1);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= window.innerWidth &&
        document.documentElement.scrollHeight <= window.innerHeight,
    ),
  ).toBe(true);
});
