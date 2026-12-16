import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { emptyAnswers } from "../../examples/flow/src/brief-builder/model.js";

const key = "flow-demo:brief:v1";
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true, level: 2 });
const sections = (page: Page) =>
  page.getByRole("navigation", { name: "Brief sections" });

async function saved(page: Page) {
  return page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "null") as unknown,
    key,
  ) as Promise<{
    answers: Record<string, unknown>;
    flow: { revision: string; current: string | null; completed: string[] };
  } | null>;
}
async function next(page: Page, title: string) {
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(heading(page, title)).toBeFocused();
}
async function start(page: Page, type = "Website") {
  await page.goto("/");
  await page.getByRole("radio", { name: type, exact: true }).check();
  await next(page, "What is your idea?");
  await page
    .getByLabel("Describe your project", { exact: true })
    .fill("A fictional community project");
  await next(
    page,
    type === "Website"
      ? "What should visitors accomplish?"
      : type === "App"
        ? "Who uses the app, and what do they do?"
        : "What needs to connect?",
  );
}
async function website(page: Page) {
  await page
    .getByLabel("What should the website help people do?")
    .fill("Find community activities");
  await next(page, "What does your website need?");
  await page.getByRole("checkbox", { name: "Contact", exact: true }).check();
  await page.getByRole("checkbox", { name: "Home", exact: true }).check();
  await page.getByRole("radio", { name: "Partly ready", exact: true }).check();
}
async function goals(page: Page) {
  await next(page, "Who will this project serve?");
  await page
    .getByLabel("Who is the intended audience?")
    .fill("Local volunteers");
  await next(page, "What would success look like?");
  await page
    .getByLabel("What would success look like?", { exact: true })
    .fill("More shared activities");
  await next(page, "Review your brief");
}

test("website journey resumes, reviews, downloads, finishes and resets", async ({
  page,
}) => {
  await start(page);
  await website(page);
  await goals(page);
  await page.reload();
  await expect(heading(page, "Review your brief")).toBeFocused();
  await expect(sections(page).getByRole("button")).toHaveCount(4);
  await expect(page.getByText("Step 7 of 7 · Review")).toBeVisible();
  const review = page.locator(".brief-summary-review");
  await expect(review).toContainText("Home, Contact");
  await expect(review).toContainText("No additional features selected");
  await expect(review).not.toContainText("Constraints");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download brief" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("project-brief.txt");
  let text = "";
  for await (const chunk of await file.createReadStream())
    text += String(chunk);
  expect(text).toContain("Pages: Home, Contact");
  expect(text).not.toContain("Constraints:");

  await page.getByRole("button", { name: "Finish brief" }).click();
  await expect(page.getByText("Your brief is complete.")).toBeVisible();
  await expect(heading(page, "Review your brief")).toBeFocused();
  await expect(page.getByText("7 of 7 steps complete")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Finish brief" }),
  ).toBeDisabled();

  await page.getByRole("button", { name: "Reset draft", exact: true }).click();
  await page.getByRole("button", { name: "Yes, delete draft" }).click();
  await expect(heading(page, "What are you planning?")).toBeFocused();
  await expect(
    page.getByRole("radio", { name: "Website", exact: true }),
  ).not.toBeChecked();
  const draft = await saved(page);
  expect(draft?.answers["type"]).toBe("");
  expect(draft?.flow.current).toBe("project-type");
});

test("validation focuses the first problem; a failed save stays and retries", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("radio", { name: "Website", exact: true }),
  ).toBeFocused();
  await page.getByRole("radio", { name: "App", exact: true }).check();
  await page.getByText("Demo controls", { exact: true }).click();
  await page.getByLabel("Fail the next save").check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Demo save failed");
  await expect(heading(page, "What are you planning?")).toBeVisible();
  await expect(
    page.getByRole("radio", { name: "App", exact: true }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(heading(page, "What is your idea?")).toBeFocused();
  expect((await saved(page))?.flow.current).toBe("description");
});

test("Other details are required only when selected and kept when hidden", async ({
  page,
}) => {
  await start(page);
  await website(page);
  const pages = page.getByRole("group", {
    name: "Which pages do you need?",
    exact: true,
  });
  await pages.getByRole("checkbox", { name: "Other", exact: true }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByLabel("Other pages", { exact: true })).toBeFocused();
  await page
    .getByLabel("Other pages", { exact: true })
    .fill("A fictional archive");
  await pages.getByRole("checkbox", { name: "Other", exact: true }).uncheck();
  await expect(page.getByLabel("Other pages", { exact: true })).toHaveCount(0);
  await goals(page);
  await expect(page.locator(".brief-summary-review")).not.toContainText(
    "A fictional archive",
  );
  await page
    .getByRole("button", {
      name: "Edit What does your website need?",
      exact: true,
    })
    .click();
  await expect(heading(page, "What does your website need?")).toBeFocused();
  await pages.getByRole("checkbox", { name: "Other", exact: true }).check();
  await expect(page.getByLabel("Other pages", { exact: true })).toHaveValue(
    "A fictional archive",
  );
  // Going back cleared the later completions, so the review is out of reach.
  await expect(
    sections(page).getByRole("button", { name: "Review" }),
  ).toBeDisabled();
});

test("going back to change the project type switches branches without leaking answers", async ({
  page,
}) => {
  await start(page);
  await page
    .getByLabel("What should the website help people do?")
    .fill("WEBSITE_ONLY");
  await sections(page).getByRole("button", { name: "Project" }).click();
  await expect(heading(page, "What are you planning?")).toBeFocused();
  await page.getByRole("radio", { name: "Integration", exact: true }).check();
  await next(page, "What is your idea?");
  await next(page, "What needs to connect?");
  await page.getByLabel("Which fictional systems").fill("Atlas and Beacon");
  await page.getByLabel("What information").fill("Fictional event listings");
  await next(page, "How should information move?");
  await page.getByRole("radio", { name: "One way", exact: true }).check();
  await page.getByRole("radio", { name: "Daily", exact: true }).check();
  await goals(page);
  await expect(page.locator(".brief-summary-review")).not.toContainText(
    "WEBSITE_ONLY",
  );
  await page
    .getByRole("button", { name: "Edit What are you planning?", exact: true })
    .click();
  await expect(heading(page, "What are you planning?")).toBeFocused();
  await page.getByRole("radio", { name: "Website", exact: true }).check();
  await next(page, "What is your idea?");
  await next(page, "What should visitors accomplish?");
  await expect(
    page.getByLabel("What should the website help people do?"),
  ).toHaveValue("WEBSITE_ONLY");
});

test("editing a finished brief reopens it until the review is reached again", async ({
  page,
}) => {
  await start(page, "App");
  await page.getByLabel("Who will use the app?").fill("Fictional coordinators");
  await page.getByLabel("What is their main task?").fill("Organize activities");
  await next(page, "What should your app support?");
  await page
    .getByRole("checkbox", { name: "Track status", exact: true })
    .check();
  await page.getByRole("radio", { name: "Web browser", exact: true }).check();
  await goals(page);
  await page.getByRole("button", { name: "Finish brief" }).click();
  await expect(page.getByText("Your brief is complete.")).toBeVisible();
  await page
    .getByRole("button", {
      name: "Edit Who uses the app, and what do they do?",
      exact: true,
    })
    .click();
  await expect(
    heading(page, "Who uses the app, and what do they do?"),
  ).toBeFocused();
  await expect(page.getByText("Your brief is complete.")).toHaveCount(0);
  await page
    .getByLabel("What is their main task?")
    .fill("Organize and review activities");
  await next(page, "What should your app support?");
  await expect(
    page.getByRole("checkbox", { name: "Track status", exact: true }),
  ).toBeChecked();
  await next(page, "Who will this project serve?");
  await expect(page.getByLabel("Who is the intended audience?")).toHaveValue(
    "Local volunteers",
  );
  await next(page, "What would success look like?");
  await next(page, "Review your brief");
  await expect(page.getByText("Your brief is complete.")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Finish brief" }),
  ).toBeEnabled();
});

test("a saved draft resumes where it left off", async ({ page }) => {
  const draft = JSON.stringify({
    answers: { ...emptyAnswers(), type: "App", description: "A fictional app" },
    flow: {
      schema: 1,
      flow: "project-brief",
      revision: "1",
      current: "app-purpose",
      completed: ["project-type", "description"],
    },
  });
  await page.goto("/");
  await page.evaluate(
    ({ key, draft }) => {
      localStorage.setItem(key, draft);
    },
    { key, draft },
  );
  await page.reload();
  await expect(
    heading(page, "Who uses the app, and what do they do?"),
  ).toBeFocused();
  await expect(page.getByText("2 of 7 steps complete")).toBeVisible();
});

for (const [name, stored, reason] of [
  ["unreadable", "{bad json", "The saved draft cannot be read."],
  [
    "outdated",
    JSON.stringify({
      answers: emptyAnswers(),
      flow: {
        schema: 1,
        flow: "project-brief",
        revision: "0",
        current: "description",
        completed: ["project-type"],
      },
    }),
    "The questions have changed since this draft was saved.",
  ],
] as const)
  test(`an ${name} draft is reported and kept until the user starts over`, async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(
      ({ key, stored }) => {
        localStorage.setItem(key, stored);
      },
      { key, stored },
    );
    await page.reload();
    await expect(page.getByRole("alert")).toHaveText(reason);
    await expect(
      page.getByRole("button", { name: "Continue", exact: true }),
    ).toBeDisabled();
    expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(
      stored,
    );
    await page.getByRole("button", { name: "Start over" }).click();
    await expect(heading(page, "What are you planning?")).toBeFocused();
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect((await saved(page))?.flow.revision).toBe("1");
  });

test("native keys work and the layout never scrolls sideways", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "Website", exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("radio", { name: "App", exact: true }),
  ).toBeChecked();
  await next(page, "What is your idea?");
  const description = page.getByLabel("Describe your project", { exact: true });
  await description.focus();
  await page.keyboard.type("Line one");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Line two");
  await expect(description).toHaveValue("Line one\nLine two");
  await next(page, "Who uses the app, and what do they do?");
  await page.getByLabel("Who will use the app?").fill("Coordinators");
  await page.getByLabel("What is their main task?").fill("Organize activities");
  await page.getByLabel("What is their main task?").press("Enter");
  await expect(heading(page, "What should your app support?")).toBeFocused();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
