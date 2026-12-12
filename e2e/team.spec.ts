import { test, expect } from "@playwright/test";
import postgres from "postgres";
import { randomUUID } from "node:crypto";
process.loadEnvFile();
test.use({ launchOptions: { executablePath: process.env.CHROMIUM_PATH } });
test("register, change password, grant and revoke viewer access", async ({
  page,
  browser,
}) => {
  test.skip(process.env.LOCAL_SIGNUP !== "true");
  const base = process.env.APP_ORIGIN!;
  if (!process.env.LOCAL_PASSWORD || !base.startsWith("http://localhost:"))
    throw Error("Use disposable local test installation");
  const db = postgres(process.env.DATABASE_URL!);
  const email = randomUUID() + "@example.test";
  const other = await browser.newPage();
  const pass = randomUUID();
  try {
    await other.goto(base);
    await other.getByLabel("Email").fill(email);
    await other.getByLabel("Password").fill(pass);
    await other.getByText("Create account").click();
    await other.getByText("Account & team").click();
    const [row] = await db`select uid from omni.accounts where email=${email}`;
    await other.getByText("Change password").click();
    await other.getByLabel("New password").fill(pass + "NEW");
    await other.getByRole("button", { name: /Save and sign/ }).click();
    await expect(other.getByText(/Password changed/)).toBeVisible();
    await other.getByLabel("Email").fill(email);
    await other.getByLabel("Password").fill(pass + "NEW");
    await other.getByRole("button", { name: "Sign in" }).click();
    await expect(other.getByText("Account & team")).toBeVisible();
    await page.goto(base);
    await page.getByLabel("Password").fill(process.env.LOCAL_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    for (const role of ["viewer", "admin", "remove"]) {
      const panel = page.locator("details");
      if (
        !(await panel
          .evaluate((el) => el.hasAttribute("open"))
          .catch(() => false))
      )
        await page.getByText("Account & team").click();
      await page.getByLabel("Member account ID").fill(row.uid);
      await page.getByLabel("Role", { exact: true }).selectOption(role);
      await page.getByText("Update access").click();
      await expect
        .poll(
          async () =>
            (await db`select role from omni.members where uid=${row.uid}`)[0]
              ?.role ?? "remove",
        )
        .toBe(role);
      await other.goto(base);
      if (role === "remove")
        await expect(other.getByText(/^Shared/)).toHaveCount(0);
      else {
        await other.getByText(/^Shared/).click();
        await expect(
          other.getByText(new RegExp(role + " /", "i")),
        ).toBeVisible();
        await expect(
          other.getByRole("button", { name: "Add project" }),
        ).toHaveCount(role === "viewer" ? 0 : 1);
      }
    }
  } finally {
    await other.close();
    const [account] =
      await db`delete from omni.accounts where email=${email} returning uid`;
    if (account) {
      await db`delete from omni.sessions where owner_id=${account.uid}`;
      await db`delete from omni.members where uid=${account.uid}`;
      await db`delete from omni.workspaces where owner_id=${account.uid}`;
    }
    await db.end();
  }
});
