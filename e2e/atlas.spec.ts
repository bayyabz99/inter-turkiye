import { expect, test } from "@playwright/test";

test("loads true provincial boundaries, navigates districts and shows a detail page", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(page.locator(".boundary")).toHaveCount(81);
  await page.screenshot({ path: info.outputPath("harita.png") });
  await page.getByRole("searchbox").fill("Selcuklu");
  await page.getByRole("searchbox").press("Enter");
  await expect(page.getByRole("heading", { name: "Selçuklu" })).toBeVisible();
  await expect(page.locator(".boundary[aria-label='Selçuklu']")).toHaveCount(1);
  await page.getByRole("link", { name: "Detay sayfası" }).click();
  await expect(page).toHaveURL(/\/tr\/il\/konya\/selcuklu$/);
  await expect(page.getByRole("img", { name: "Selçuklu" })).toBeVisible();
});

test("switches thematic modes and navigates historical years", async ({
  page,
}) => {
  await page.goto("/tr/harita");
  await page.getByRole("button", { name: /Harita modu/ }).click();
  await page.getByRole("button", { name: "Nüfus", exact: true }).click();
  await expect(page.getByRole("slider", { name: "Yıl" })).toHaveValue("2025");
  await page.getByRole("button", { name: "−1", exact: true }).click();
  await expect(page.getByRole("slider", { name: "Yıl" })).toHaveValue("2024");
  await page.getByRole("button", { name: "Katmanlar", exact: true }).click();
  await page.getByRole("checkbox", { name: "İl adları" }).uncheck();
  await expect(page.locator(".place-label")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("slider", { name: "Yıl" })).toHaveValue("2024");
  await expect(page.locator(".place-label")).toHaveCount(0);
});

test("renders the 3D map and returns to SVG", async ({ page }, info) => {
  await page.goto("/tr/harita");
  await expect(page.locator(".boundary")).toHaveCount(81);
  const webgl = await page.evaluate(() =>
    Boolean(document.createElement("canvas").getContext("webgl2")),
  );
  test.skip(!webgl, "WebGL 2 is unavailable in this browser");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator(".atlas-three canvas")).toBeVisible();
  await expect(
    page.locator(".three-label").filter({ hasText: "Konya" }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("kabartma.png") });
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(page.locator(".boundary")).toHaveCount(81);
});
