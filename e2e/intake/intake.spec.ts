import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const shown = (page: Page) =>
  page.locator(".slides-slide:not([data-slides-phase=leaving]) h2");
const next = (page: Page) =>
  page.getByRole("button", { name: "Next slide" }).click();
const previous = (page: Page) =>
  page.getByRole("button", { name: "Previous slide" }).click();
const position = (page: Page) => page.locator(".slides-position");

test("Flow validates before SlideDeck moves", async ({ page }) => {
  await page.goto("/");
  await expect(shown(page)).toHaveText("Your name");
  await next(page);
  await expect(page.getByText("Please enter a name.")).toBeVisible();
  await expect(shown(page)).toHaveText("Your name");
  await page.getByLabel("Name").fill("Robin");
  await next(page);
  await expect(shown(page)).toHaveText("How you will join");
  await expect(page.locator(".slides-status")).toHaveText(
    "Slide 2 of 3: How you will join",
  );
});

test("the conditional step appears and disappears with the answer", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Name").fill("Robin");
  await next(page);
  await expect(position(page)).toHaveText("2 of 3");
  await page.getByLabel("Volunteering").check();
  await expect(position(page)).toHaveText("2 of 4");
  await next(page);
  await expect(shown(page)).toHaveText("Volunteering days");
  await previous(page);
  await expect(shown(page)).toHaveText("How you will join");
  await page.getByLabel("Visiting").check();
  await expect(position(page)).toHaveText("2 of 3");
  await next(page);
  await expect(shown(page)).toHaveText("Review");
});

test("finishing completes the journey, and going back reopens it", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Name").fill("Robin");
  await next(page);
  await page.getByLabel("Visiting").check();
  await next(page);
  await expect(page.getByRole("button", { name: "Next slide" })).toBeDisabled();
  await page.getByRole("button", { name: "Send sign-up" }).click();
  await expect(
    page.getByRole("heading", { name: "Thanks, Robin" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Change something" }).click();
  await expect(shown(page)).toHaveText("Review");
});

test("a reload resumes where the journey left off", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Name").fill("Robin");
  await next(page);
  await page.getByLabel("Volunteering").check();
  await next(page);
  await expect(shown(page)).toHaveText("Volunteering days");
  await page.reload();
  await expect(shown(page)).toHaveText("Volunteering days");
  await expect(position(page)).toHaveText("3 of 4");
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(shown(page)).toHaveText("Your name");
  await expect(page.getByLabel("Name")).toHaveValue("");
});
