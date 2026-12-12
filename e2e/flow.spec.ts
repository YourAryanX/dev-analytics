import { createServer } from "node:http";
import { test, expect } from "@playwright/test";
import postgres from "postgres";
import { randomUUID } from "node:crypto";
process.loadEnvFile();
test.use({ launchOptions: { executablePath: process.env.CHROMIUM_PATH } });
test("local workspace → script → measurements and diagnosis", async ({
  page,
  context,
  request,
}) => {
  const base = process.env.APP_ORIGIN!;
  if (!process.env.LOCAL_PASSWORD || !base.startsWith("http://localhost:"))
    throw Error("Use a disposable local test installation");
  const db = postgres(process.env.DATABASE_URL!);
  const origin = "http://localhost:4212";
  const name = "Synthetic " + randomUUID();
  const server = createServer();
  try {
    await page.goto(base);
    await page.getByLabel("Password").fill(process.env.LOCAL_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByText("Add project").first().click();
    await page.getByLabel("Project name").fill(name);
    await page.getByLabel("Website origin").fill(origin);
    await page.getByText("Create project").click();
    const script = await page.locator("code").innerText();
    const project = new URL(page.url()).searchParams.get("project")!;
    const site = await context.newPage();
    server.on("request", (_, res) => {
      res.setHeader("Content-Type", "text/html");
      res.end(script + script);
    });
    await new Promise<void>((resolve) =>
      server.listen(4212, "localhost", resolve),
    );
    await site.goto(origin + "/shop?key=secret");
    await site.evaluate(() => {
      history.pushState(null, "", "/order/123");
      setTimeout(() => {
        throw Error("synthetic");
      }, 10);
    });
    await expect
      .poll(async () =>
        Number(
          (
            await db`select count(*) from omni.events where project_id=${project}`
          )[0].count,
        ),
      )
      .toBe(4);
    const [view] =
      await db`select id,path from omni.events where project_id=${project} and kind='view' order by path`;
    expect(view.path).toBe("/order/:id");
    const post = (source: string) =>
      request.post(base + "/api/v1/collect", {
        headers: { Origin: source },
        data: {
          id: view.id,
          kind: "view",
          project,
          time: new Date().toISOString(),
          path: "/",
        },
      });
    expect((await post("https://invalid.example")).status()).toBe(403);
    expect((await post(origin)).status()).toBe(204);
    await db.begin(async (tx) => {
      await tx`set local role omni_reader`;
      await tx`select set_config('omni.uid',${randomUUID()},true)`;
      expect(
        await tx`select * from omni.events where project_id=${project}`,
      ).toHaveLength(0);
    });
    await site.close();
    await page.reload();
    await expect(page.getByText("JavaScript errors detected")).toBeVisible();
    await expect(page.getByText(/2 views · 1 error/)).toBeVisible();
    await page.getByText("Sign out").click();
    await expect(page.getByLabel("Password")).toBeVisible();
  } finally {
    server.close();
    await db`delete from omni.projects where name=${name} and origin=${origin}`;
    await db.end();
  }
});
