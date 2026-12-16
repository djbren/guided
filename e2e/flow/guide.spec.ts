import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";

const key = "flow-demo:equipment:v1";
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true, level: 2 });
const deviceHeading = "Which Demo Hub are you setting up?";
const connectionHeading = "How would you like to connect?";
const instructionHeading = (connection: string) =>
  connection === "Wired" ? "Connect the demo cable" : "Pair the demo hub";
const instructionAction = (connection: string) =>
  connection === "Wired" ? "Cable connected" : "Pairing complete";

async function action(page: Page, label: string, destination: string) {
  await page.getByRole("button", { name: label, exact: true }).click();
  await expect(heading(page, destination)).toBeFocused();
}
async function start(
  page: Page,
  device = "Demo Hub Mini",
  connection = "Wireless",
) {
  await page.goto("/equipment.html");
  await expect(page.getByText("Step 1 of 5 · Device")).toBeVisible();
  await page.getByRole("radio", { name: new RegExp(`^${device}`) }).check();
  await action(page, "Continue", connectionHeading);
  await page.getByRole("radio", { name: new RegExp(`^${connection}`) }).check();
  await action(page, "Continue", instructionHeading(connection));
}
async function checklist(page: Page, connection = "Wireless") {
  await action(page, instructionAction(connection), "Confirm your connection");
  await action(page, "Connection confirmed", "Final checklist");
}
async function finish(page: Page) {
  await page.getByRole("button", { name: "Finish setup", exact: true }).click();
  await expect(
    page.getByText("Demo setup complete.", { exact: true }),
  ).toBeVisible();
}
async function setupPath(page: Page, testInfo: TestInfo) {
  if (testInfo.project.name.endsWith("-mobile"))
    await page.getByText("Setup path", { exact: true }).click();
  return page.getByRole("navigation", { name: "Setup steps" });
}

for (const device of ["Demo Hub Mini", "Demo Hub Studio"])
  for (const connection of ["Wired", "Wireless"])
    test(`${device} via ${connection} completes and resumes`, async ({
      page,
    }) => {
      await start(page, device, connection);
      await expect(
        page.getByRole("img", {
          name: new RegExp(`${device} ${connection.toLowerCase()}`),
        }),
      ).toBeVisible();
      await expect(page.locator(".step-screen input")).toHaveCount(0);
      await expect(page.locator(".instruction-list li")).toHaveCount(3);
      await expect(
        page.getByText(`Step 3 of 5 · ${connection} instructions`),
      ).toBeVisible();
      await checklist(page, connection);
      await expect(page.locator(".setup-checklist")).toContainText(device);
      await expect(page.locator(".setup-checklist")).toContainText(connection);
      await finish(page);
      await expect(heading(page, "Final checklist")).toBeFocused();
      await expect(
        page.getByRole("button", { name: "Finish setup", exact: true }),
      ).toBeDisabled();

      const saved = (await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? "null") as unknown,
        key,
      )) as {
        answers: unknown;
        flow: { current: unknown; completed: unknown };
      };
      expect(saved.answers).toEqual({ device, connection });
      expect(saved.flow.current).toBeNull();
      expect(saved.flow.completed).toContain("finish");

      await page.reload();
      await expect(heading(page, "Final checklist")).toBeFocused();
      await expect(
        page.getByText("Demo setup complete.", { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Review instructions", exact: true }),
      ).toBeEnabled();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    });

test("changing the connection swaps the instructions shown in the path", async ({
  page,
}, testInfo) => {
  await start(page);
  await action(page, "Pairing complete", "Confirm your connection");
  await action(page, "Change connection", connectionHeading);
  await page.getByRole("radio", { name: /^Wired/ }).check();
  const path = await setupPath(page, testInfo);
  await expect(
    path.getByRole("button", { name: "Wired instructions", exact: true }),
  ).toBeDisabled();
  await expect(
    path.getByRole("button", { name: "Wireless instructions", exact: true }),
  ).toHaveCount(0);
  await action(page, "Continue", instructionHeading("Wired"));
  await expect(
    page.getByRole("img", { name: /Demo Hub Mini wired connection/ }),
  ).toBeVisible();
  await checklist(page, "Wired");
  await expect(
    page.getByText("Demo setup complete.", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Finish setup", exact: true }),
  ).toBeEnabled();
});

test("changing the device after finishing clears every completion and keeps the connection", async ({
  page,
}) => {
  await start(page);
  await checklist(page);
  await finish(page);
  await action(page, "Change device", deviceHeading);
  await expect(page.getByText("0 of 5 steps complete")).toBeVisible();
  await page.getByRole("radio", { name: /^Demo Hub Studio/ }).check();
  await action(page, "Continue", connectionHeading);
  await expect(page.getByRole("radio", { name: /^Wireless/ })).toBeChecked();
  await action(page, "Continue", instructionHeading("Wireless"));
  await expect(
    page.getByRole("img", { name: /Demo Hub Studio wireless pairing/ }),
  ).toBeVisible();
});

test("revisiting the instructions reopens the steps after them", async ({
  page,
}) => {
  await start(page);
  await checklist(page);
  await finish(page);
  await action(page, "Review instructions", instructionHeading("Wireless"));
  await expect(page.getByText("2 of 5 steps complete")).toBeVisible();
  await expect(
    page.getByText("Demo setup complete.", { exact: true }),
  ).toHaveCount(0);
  await checklist(page);
  await expect(
    page.getByRole("button", { name: "Finish setup", exact: true }),
  ).toBeEnabled();
});

test("validation focuses the choice; a failed save stays and retries", async ({
  page,
}) => {
  await page.goto("/equipment.html");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("radio", { name: /^Demo Hub Mini/ }),
  ).toBeFocused();
  await page.getByRole("radio", { name: /^Demo Hub Studio/ }).check();
  await page.getByText("Demo controls", { exact: true }).click();
  await page.getByLabel("Fail the next save").check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Demo save failed");
  await expect(heading(page, deviceHeading)).toBeVisible();
  await expect(
    page.getByRole("radio", { name: /^Demo Hub Studio/ }),
  ).toBeChecked();
  await action(page, "Retry", connectionHeading);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("radio", { name: /^Wired/ })).toBeFocused();
});
