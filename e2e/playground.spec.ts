import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const drawer = (page: Page) =>
  page.getByRole("complementary", { name: "Settings" });
const code = (page: Page) =>
  page.getByRole("region", { name: "Code for this example" });
const deck = (page: Page) => page.locator(".slides");
const position = (page: Page) => page.locator(".slides-position");

async function openDrawer(page: Page) {
  if (!(await drawer(page).isVisible()))
    await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(drawer(page)).toBeVisible();
}

test("every example loads without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type()))
      errors.push(message.text());
  });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Examples" });
  for (const [name, text] of [
    ["Gallery", "Harbour at dawn"],
    ["Cards", "A walking trail for the valley"],
    ["Flow", "Your name"],
    ["Flow with Slides", "Your name"],
  ] as const) {
    await nav.getByRole("button", { name, exact: true }).click();
    await expect(page.locator(".stage").getByText(text).first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});

for (const example of ["gallery", "cards", "flow", "together"])
  test(`${example} never scrolls sideways`, async ({ page }) => {
    await page.goto(`/?example=${example}`);
    await openDrawer(page);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });

test("settings apply at once and keep the shown slide", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Next slide" }).click();
  await expect(position(page)).toHaveText("2 of 4");
  await openDrawer(page);
  await drawer(page)
    .getByLabel("Transition", { exact: true })
    .selectOption("zoom");
  await drawer(page).getByLabel("Duration").fill("800");
  await drawer(page).getByLabel("Next button").fill("Onward");
  await expect(position(page)).toHaveText("2 of 4");
  await expect(deck(page)).toHaveAttribute("data-slides-transition", "zoom");
  await expect(deck(page)).toHaveCSS("--slides-duration", "800ms");
  await expect(page.getByRole("button", { name: "Onward" })).toBeVisible();
  await expect(code(page)).toContainText('transition="zoom"');
  await expect(code(page)).toContainText("--slides-duration: 800ms;");
  await drawer(page).getByRole("button", { name: "Reset" }).click();
  await expect(deck(page)).toHaveAttribute("data-slides-transition", "fade");
  await expect(code(page)).not.toContainText("--slides-duration");
});

test("removing slides falls back, down to the empty slot", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Next slide" }).click();
  await page.getByRole("button", { name: "Next slide" }).click();
  await openDrawer(page);
  const count = drawer(page).getByLabel("Number of slides");
  await count.fill("2");
  await expect(position(page)).toHaveText("2 of 2");
  await count.fill("0");
  await expect(
    page.getByText("No slides to show.", { exact: true }),
  ).toBeVisible();
  await count.fill("6");
  await expect(position(page)).toHaveText("3 of 6");
});

test("the address restores the setup and ignores bad values", async ({
  page,
}) => {
  await page.goto("/?example=cards&loop=true&count=3&duration=abc&easing=nope");
  await page.getByRole("button", { name: "Previous slide" }).click();
  await expect(position(page)).toHaveText("3 of 3");
  await expect(deck(page)).toHaveCSS("--slides-duration", "300ms");
  await expect(deck(page)).toHaveCSS("--slides-easing", "ease");
  await openDrawer(page);
  await drawer(page).getByLabel("Right to left").check();
  await expect(page).toHaveURL(/rtl=true/);
  await page.reload();
  await expect(page.locator(".stage")).toHaveAttribute("dir", "rtl");
});

test("the drawer leaves the example in view, and Escape closes it", async ({
  page,
}) => {
  await page.goto("/");
  await openDrawer(page);
  const panel = await drawer(page).boundingBox();
  const stage = await page.locator(".slides-viewport").boundingBox();
  if (!panel || !stage) throw new Error("Nothing to measure.");
  expect(
    stage.x + stage.width <= panel.x || stage.y + stage.height <= panel.y,
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Settings", exact: true }),
  ).toBeFocused();
});

for (const [example, next] of [
  ["flow", "Next"],
  ["together", "Next slide"],
] as const)
  test(`${example}: step settings apply partway through`, async ({ page }) => {
    await page.goto(`/?example=${example}`);
    const stage = page.locator(".stage");
    const heading = (name: string) => stage.getByRole("heading", { name });
    const forward = stage.getByRole("button", { name: next, exact: true });
    await forward.click();
    await expect(stage.getByText("Enter a name.")).toBeVisible();
    await expect(stage.getByLabel("Name")).toBeFocused();
    await openDrawer(page);
    await drawer(page).getByLabel("Check answers before moving on").uncheck();
    await forward.click();
    await expect(heading("How you will join")).toBeVisible();

    await drawer(page).getByLabel("Make saving fail").check();
    await forward.click();
    await expect(
      stage.getByText("That could not be saved. Try again."),
    ).toBeVisible();
    await drawer(page).getByLabel("Make saving fail").uncheck();

    await drawer(page)
      .getByLabel("Ask for volunteering days")
      .selectOption("always");
    await forward.click();
    await expect(heading("Volunteering days")).toBeVisible();
    await forward.click();
    await stage.getByRole("button", { name: "Send sign-up" }).click();
    await expect(heading("You are signed up")).toBeVisible();
    await stage.getByRole("button", { name: "Start over" }).click();
    await expect(heading("Your name")).toBeVisible();
  });

/** Answers the sign-up as a volunteer, up to the review. */
async function review(page: Page, next: string) {
  const stage = page.locator(".stage");
  const forward = stage.getByRole("button", { name: next, exact: true });
  await stage.getByLabel("Name").fill("Robin");
  await forward.click();
  await stage.getByLabel("Volunteering").check();
  await forward.click();
  await stage.getByLabel("Sunday").check();
  await forward.click();
  await expect(stage.getByRole("heading", { name: "Review" })).toBeVisible();
}

test("an answer adds and removes a step", async ({ page }) => {
  await page.goto("/?example=together");
  await page.getByLabel("Name").fill("Robin");
  await page.getByRole("button", { name: "Next slide" }).click();
  await expect(position(page)).toHaveText("2 of 3");
  await page.getByRole("radio", { name: "Volunteering" }).check();
  await expect(position(page)).toHaveText("2 of 4");
  await page.getByLabel("Visiting").check();
  await expect(position(page)).toHaveText("2 of 3");
});

for (const [example, next] of [
  ["flow", "Next"],
  ["together", "Next slide"],
] as const) {
  test(`${example}: editing from the review returns to that step`, async ({
    page,
  }) => {
    await page.goto(`/?example=${example}`);
    await review(page, next);
    const stage = page.locator(".stage");
    await stage.getByRole("button", { name: "Edit Joining as" }).click();
    await expect(
      stage.getByRole("heading", { name: "How you will join" }),
    ).toBeVisible();
    await stage.getByLabel("Visiting").check();
    await stage.getByRole("button", { name: next, exact: true }).click();
    await expect(stage.getByRole("heading", { name: "Review" })).toBeVisible();
    await expect(stage.getByText("Robin")).toBeVisible();
    await expect(stage.getByText("Sunday")).toHaveCount(0);
  });

  test(`${example}: a draft resumes, and an outdated one is kept until the user starts over`, async ({
    page,
  }) => {
    await page.goto(`/?example=${example}&draft=true`);
    await review(page, next);
    await page.reload();
    const stage = page.locator(".stage");
    await expect(stage.getByRole("heading", { name: "Review" })).toBeVisible();
    await expect(stage.getByText("Sunday")).toBeVisible();

    await openDrawer(page);
    const version = drawer(page).getByLabel("Version of the questions");
    await version.selectOption("2");
    await expect(stage.getByRole("alert")).toHaveText(
      "The questions have changed since this draft was saved.",
    );
    await version.selectOption("1");
    await expect(stage.getByRole("heading", { name: "Review" })).toBeVisible();
    await version.selectOption("2");
    await stage.getByRole("button", { name: "Start over" }).click();
    await expect(stage.getByLabel("Name")).toHaveValue("");
    await drawer(page).getByLabel("Keep a draft in this browser").uncheck();
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
  });
}

test("an unreadable draft is reported", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("guided-playground:sign-up", "{bad json");
  });
  await page.goto("/?example=flow&draft=true");
  await expect(page.getByRole("alert")).toHaveText(
    "The saved draft cannot be read.",
  );
});

for (const example of ["gallery", "cards", "flow", "together"])
  test(`${example} can fill the whole window`, async ({ page }) => {
    await page.goto(`/?example=${example}&width=window`);
    const size = page.viewportSize();
    if (!size) throw new Error("No viewport size.");
    if (await drawer(page).isVisible()) await page.keyboard.press("Escape");
    const box = await page.locator(".stage").boundingBox();
    expect(box).toEqual({ x: 0, y: 0, ...size });
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= window.innerWidth &&
          document.documentElement.scrollHeight <= window.innerHeight,
      ),
    ).toBe(true);
    await openDrawer(page);
    await drawer(page).getByLabel("Width").selectOption("full");
    await expect(
      page.getByRole("heading", { name: "Guided playground" }),
    ).toBeVisible();
  });
