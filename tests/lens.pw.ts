import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
for (const width of [1440, 768, 375])
  test("report at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    const nav = async (text: string) =>
      page.locator("nav").getByText(text).click();
    for (const section of [
      "Overview",
      "Financials",
      "Company Journey",
      "Data Quality",
      "Filings",
    ]) {
      await nav(section);
      if (section === "Financials")
        await expect(page.locator(".recharts-line-curve")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect
        .soft(await page.evaluate(() => document.documentElement.scrollWidth))
        .toBe(width);
      if (section === "Overview" || section === "Financials")
        await page.screenshot({
          path: "test-results/" + section + width + ".png",
          fullPage: true,
        });
      if (width === 1440) {
        const results = await new AxeBuilder({ page }).analyze();
        expect
          .soft(results.violations.map((v) => [v.id, v.nodes[0]?.target]))
          .toEqual([]);
      }
      if (section === "Financials") {
        expect(
          await page.locator(".recharts-line-curve").getAttribute("d"),
        ).toMatch(/M.*M/);
        await expect(
          page.locator("tr").filter({ hasText: "2023-24" }),
        ).toContainText("8.91");
        const dots = page.locator("circle[data-fy]");
        await expect(dots).toHaveCount(8);
        const coords = await dots.evaluateAll((elements) =>
          elements.map((el) => Number(el.getAttribute("cy"))),
        );
        const scale = (coords[6]! - coords[7]!) / (1124.6 - 8.91);
        expect(scale).toBeGreaterThan(0);
        [18.4, 96.4, 214.7, 198.3, 412.9, 638, 8.91, 1124.6].forEach((n, i) =>
          expect((coords[6]! - coords[i]!) / scale + 8.91).toBeCloseTo(n, 3),
        );
        for (const k of ["Profit", "Profit margin"]) {
          await page.getByRole("button", { name: k, exact: true }).click();
          const baseline = page.locator(".recharts-reference-line-line");
          expect(
            await baseline.evaluate(
              (el) =>
                Number(el.getAttribute("x2")) > Number(el.getAttribute("x1")) &&
                el.getAttribute("y1") === el.getAttribute("y2") &&
                Number(el.getAttribute("y1")) > 0 &&
                Number(el.getAttribute("y1")) < 275,
            ),
          ).toBe(true);
        }
      }
      if (section === "Company Journey") {
        await page.locator("select").selectOption("2019");
        await page.locator("summary").first().click();
        await expect(page.locator("details[open]")).toContainText("S1077");
      }
      if (section === "Data Quality") {
        await page.getByText("Revised accounts", { exact: true }).click();
        await expect(page.locator("details[open]")).toContainText("402.90");
        await page.locator("select").selectOption("S1239");
        await expect(page.locator(".scenario")).toContainText("891.00");
      }
    }
    await page.getByRole("searchbox").fill("S1081");
    await expect(page.locator("tbody tr")).toHaveCount(2);
    await page
      .getByRole("combobox", { name: "Status" })
      .selectOption("Duplicate · excluded");
    const link = page.locator("tbody button").first();
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toContainText("2019-10-29");
    await page.keyboard.press("Escape");
    await expect(link).toBeFocused();
    await nav("Financials");
    await expect(
      page.locator("tr").filter({ hasText: "2023-24" }),
    ).toContainText("8.91");
    expect(errors).toEqual([]);
  });
test("upload and reset", async ({ page }) => {
  await page.goto("/");
  const upload = (s: string) =>
    page.locator("input[type=file]").setInputFiles({
      name: "data.json",
      mimeType: "application/json",
      buffer: Buffer.from(s),
    });
  await upload("{");
  await expect(page.getByRole("alert")).toContainText("Invalid JSON");
  await upload('{"filings":[]}');
  await expect(page.getByText(/No filings found/)).toBeVisible();
  const row = { form: "Director joined", name: "A", filed: "2001-01-01" };
  await upload(
    JSON.stringify({
      company: "Test",
      filings: [
        null,
        ...Array.from({ length: 50000 }, (_, i) => ({ ...row, id: String(i) })),
      ],
    }),
  );
  await expect(page.getByRole("status")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("1 invalid", {
    timeout: 20000,
  });
  await page.locator("nav").getByText("Filings").click();
  await expect(page.locator("tbody tr")).toHaveCount(15);
  await page.getByText("Reset to sample").click();
  await expect(page.getByText("Financial snapshot")).toBeVisible();
});

test("long uploaded name and zero base on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 850 });
  await page.goto("/");
  await expect(page.locator(".hero")).toContainText("₹11.25 Cr");
  await expect(page.locator('.spark circle[fill="#c77608"]')).toHaveCount(9);
  await page.locator(".preview button").first().click();
  await expect(page.locator("summary").first()).toContainText("Incorporation");
  const name = "LongCompany".repeat(30);
  const base = {
    form: "Accounts",
    profit: -10,
    unit: "rupees",
    filed: "2004-10-01",
  };
  await page.locator("input[type=file]").setInputFiles({
    name: "other.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        company: name,
        filings: [
          { ...base, id: "x", financial_year: "2001-02", revenue: 0 },
          { ...base, id: "y", financial_year: "2002-03", revenue: 100 },
        ],
      }),
    ),
  });
  await expect(page.locator("h1")).toHaveText(name);
  await expect(page.locator(".hero")).not.toContainText("×");
  await expect(page.locator(".hero")).toContainText("loss of ₹10");
  await expect(page.locator(".sample-note")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});
