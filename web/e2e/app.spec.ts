import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

test("renders SP hex map, switches all lenses with notes, opens City View and Explorer (645 rows)", async ({
  page,
}, testInfo) => {
  const consoleErrors: string[] = [];
  const externalRequests: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    consoleErrors.push(err.message);
  });
  page.on("request", (req) => {
    const url = req.url();
    if (!url.startsWith("http://127.0.0.1:4173") && !url.startsWith("data:") && !url.startsWith("blob:")) {
      externalRequests.push(url);
    }
  });

  await page.goto("/");
  const canvas = page.locator("#map-canvas");
  await expect(canvas).toBeVisible();
  await expect(page.locator("#status")).toContainText("1091 hexes");

  // Switch across all lenses and verify legend source/year/notes
  const lensBtns = page.locator(".lens-btn");
  const lensCount = await lensBtns.count();
  expect(lensCount).toBeGreaterThanOrEqual(11);

  for (let i = 0; i < lensCount; i++) {
    const btn = lensBtns.nth(i);
    await btn.click();
    await expect(page.locator("#legend")).toContainText("Fonte:");
    await expect(page.locator("#legend")).toContainText("Ano:");
  }

  // Verify sensitive lens mandatory notes
  await page.locator('[data-lens-id="desenvolvimento"]').click();
  await expect(page.locator("#legend")).toContainText("2010");
  await page.locator('[data-lens-id="descontentamento"]').click();
  await expect(page.locator("#legend")).toContainText("subnotificação");

  // Search for São José dos Campos and verify City View opens
  await page.locator("#btn-search").click();
  await page.locator("#search-input").fill("Sao Jose dos Campos");
  const firstResult = page.locator(".search-result-item").first();
  await expect(firstResult).toContainText("São José dos Campos");
  await firstResult.click();

  const cityDrawer = page.locator("#city-drawer");
  await expect(cityDrawer).toBeVisible();
  await expect(cityDrawer).toContainText("São José dos Campos");
  await expect(cityDrawer).toContainText("Aeroespacial");

  if (testInfo.project.name === "desktop-1280x800") {
    await page.screenshot({ path: "../docs/evidencias/pr4/desktop-city-view.png" });
  }
  await page.keyboard.press("Escape");
  await expect(cityDrawer).toBeHidden();

  // Open Explorer and verify 645 rows + 645 scatter points
  await page.locator("#btn-explorer").click();
  const explorerModal = page.locator("#explorer-modal");
  await expect(explorerModal).toBeVisible();
  await expect(page.locator('[data-testid="explorer-row"]')).toHaveCount(645);
  await expect(page.locator('[data-testid="explorer-scatter"]')).toHaveAttribute(
    "data-point-count",
    "645",
  );

  if (testInfo.project.name === "desktop-1280x800") {
    await page.screenshot({ path: "../docs/evidencias/pr4/desktop-explorer.png" });
  } else {
    await page.screenshot({ path: "../docs/evidencias/pr4/mobile-explorer.png" });
  }

  // Filter without accents in Explorer and jump to Campinas
  await page.locator(".explorer-search").fill("campinas");
  await expect(page.locator('[data-testid="explorer-row"]')).toHaveCount(1);
  await page.locator('[data-testid="explorer-row"]').first().click();
  await expect(explorerModal).toBeHidden();
  await expect(cityDrawer).toBeVisible();
  await expect(cityDrawer).toContainText("Campinas");

  // Open Almanac / Fontes modal and verify official sources
  await page.locator("#btn-almanac").click();
  const almanacModal = page.locator("#almanac-modal");
  await expect(almanacModal).toBeVisible();
  await expect(almanacModal).toContainText("IBGE");
  await expect(almanacModal).toContainText("TSE");
  await expect(almanacModal).toContainText("SSP-SP");
  await page.keyboard.press("Escape");
  await expect(almanacModal).toBeHidden();

  expect(externalRequests).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test("restores shareable URL state (lens, Civ mode, and City View)", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/?lente=distritos&modo=civ&cidade=3549904");
  await expect(page.locator("#btn-mode")).toHaveText("Modo: Civ");
  await expect(page.locator("#legend")).toContainText("Distritos");
  const cityDrawer = page.locator("#city-drawer");
  await expect(cityDrawer).toBeVisible();
  await expect(cityDrawer).toContainText("São José dos Campos");

  // Default statewide camera must be preserved (no implicit zoom x/y/z injected)
  await page.locator("#btn-share").click();
  const sharedUrl = new URL(page.url());
  expect(sharedUrl.searchParams.get("cidade")).toBe("3549904");
  expect(sharedUrl.searchParams.get("x")).toBeNull();
  expect(sharedUrl.searchParams.get("z")).toBeNull();

  // Rapid second click must not leave the button stuck on a feedback label
  await page.locator("#btn-share").click();
  await expect(page.locator("#btn-share")).toHaveText("Compartilhar", { timeout: 3000 });
  expect(consoleErrors).toEqual([]);
});

test("loads Brazil H3 res 3 overview and drills down on-demand into AM, PE, and SP", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/?uf=BR");
  await expect(page.locator("#brand-subtitle")).toContainText("Brasil");
  await expect(page.locator("#status")).toContainText("hexes");

  // Load Amazonas (largest UF) on demand
  await page.goto("/?uf=AM");
  await expect(page.locator("#brand-subtitle")).toContainText("Amazonas");
  await expect(page.locator("#status")).toContainText("6256 hexes");

  // Load Pernambuco (includes Fernando de Noronha) on demand
  await page.goto("/?uf=PE");
  await expect(page.locator("#brand-subtitle")).toContainText("Pernambuco");
  await expect(page.locator("#status")).toContainText("415 hexes");

  // Return to Brasil via topbar button and then back to SP pilot
  await page.locator("#btn-scope-br").click();
  await expect(page.locator("#brand-subtitle")).toContainText("Brasil");
  await page.locator("#btn-scope-br").click();
  await expect(page.locator("#brand-subtitle")).toContainText("São Paulo");
  await expect(page.locator("#status")).toContainText("1091 hexes");

  expect(consoleErrors).toEqual([]);
});

test("defaults to Civ 4X mode with Terreno biome lens and toggles cleanly to Atlas", async ({
  page,
}, testInfo) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/");
  await expect(page.locator("#btn-mode")).toHaveText("Modo: Civ");
  await expect(page.locator("body")).toHaveAttribute("data-mode", "civ");
  await expect(page.locator("#legend")).toContainText("Terreno");
  await expect(page.locator("#legend")).toContainText("Mata Atlântica");

  if (testInfo.project.name === "desktop-1280x800") {
    await page.screenshot({ path: "../docs/evidencias/pr8/desktop-sp-civ-4x.png" });
  }

  await page.goto("/?uf=BR");
  await expect(page.locator("#brand-subtitle")).toContainText("Brasil");
  await expect(page.locator("#legend")).toContainText("Amazônia");

  if (testInfo.project.name === "desktop-1280x800") {
    await page.screenshot({ path: "../docs/evidencias/pr8/desktop-br-civ-4x.png" });
  }

  await page.locator("#btn-mode").click();
  await expect(page.locator("#btn-mode")).toHaveText("Modo: Atlas");
  await expect(page.locator("body")).toHaveAttribute("data-mode", "atlas");
  expect(consoleErrors).toEqual([]);
});

test("opens BR Explorer (5570 municipalities) with UF/Region filters and Arranjo City Views", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/?uf=BR&lente=ouro");
  await page.locator("#btn-explorer").click();
  const explorerModal = page.locator("#explorer-modal");
  await expect(explorerModal).toBeVisible();
  await expect(explorerModal).toContainText("5570 Municípios (BR)");
  await expect(page.locator('[data-testid="explorer-row"]')).toHaveCount(100);
  const pointCount = await page
    .locator('[data-testid="explorer-scatter"]')
    .getAttribute("data-point-count");
  expect(Number(pointCount)).toBeGreaterThanOrEqual(5500);

  // Filter by Region N and verify Manaus (outside arranjo) appears cleanly
  await page.locator('[data-testid="explorer-region-filter"]').selectOption("N");
  await page.locator(".explorer-search").fill("manaus");
  await expect(page.locator('[data-testid="explorer-row"]')).toHaveCount(1);
  await expect(page.locator(".arranjo-pill")).toHaveCount(0);

  // Open Arranjo City Views for São Paulo/SP, Recife/PE and Belém/PA while preserving active lens
  for (const [slug, expectedName] of [
    ["sao-paulo-sp", "São Paulo/SP"],
    ["recife-pe", "Recife/PE"],
    ["belem-pa", "Belém/PA"],
  ] as const) {
    await page.goto(`/?uf=BR&lente=ouro&arranjo=${slug}`);
    const drawer = page.locator("#city-drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText(expectedName);
    await expect(drawer).toContainText("Top 5 destaques");
    await page.locator("#btn-close-arranjo").click();
    await expect(drawer).toBeHidden();
    await expect(page.locator("#legend")).toContainText("Ouro");
  }

  expect(consoleErrors).toEqual([]);
});

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return Number((sorted[mid] ?? 0).toFixed(1));
}

test("displays deterministic Conselheiros and meets performance budget (5-run median)", async ({
  page,
}, testInfo) => {
  await page.goto("/?lente=ouro&cidade=3549904");
  const drawer = page.locator("#city-drawer");
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('[data-testid="conselheiros-list"]')).toBeVisible({ timeout: 5000 });
  await expect(drawer).toContainText("Conselheiro de Economia");

  const firstDrawSamples: number[] = [];
  const lensSwitchSamples: number[] = [];
  const explorerOpenSamples: number[] = [];

  for (let i = 0; i < 5; i++) {
    const t0 = Date.now();
    await page.goto("/");
    await expect(page.locator("#status")).toContainText("1091 hexes");
    firstDrawSamples.push(Date.now() - t0);

    const t1 = Date.now();
    await page.locator('[data-lens-id="producao"]').click();
    await expect(page.locator("#legend")).toContainText("Produção");
    lensSwitchSamples.push(Date.now() - t1);

    const t2 = Date.now();
    await page.locator("#btn-explorer").click();
    await expect(page.locator("#explorer-modal")).toBeVisible();
    explorerOpenSamples.push(Date.now() - t2);
  }

  const perfPath = path.resolve("../docs/evidencias/pr11/perf.json");
  fs.mkdirSync(path.dirname(perfPath), { recursive: true });
  const existing: Record<string, unknown> = fs.existsSync(perfPath)
    ? (JSON.parse(fs.readFileSync(perfPath, "utf-8")) as Record<string, unknown>)
    : {};

  const firstMed = median(firstDrawSamples);
  const lensMed = median(lensSwitchSamples);
  const expMed = median(explorerOpenSamples);

  const budgets = {
    first_draw_ms: 2500,
    lens_switch_ms: 800,
    explorer_open_ms: 1000,
  };

  expect(firstMed).toBeLessThanOrEqual(budgets.first_draw_ms);
  expect(lensMed).toBeLessThanOrEqual(budgets.lens_switch_ms);
  expect(expMed).toBeLessThanOrEqual(budgets.explorer_open_ms);

  existing[testInfo.project.name] = {
    first_draw_ms: firstMed,
    lens_switch_ms: lensMed,
    explorer_open_ms: expMed,
    samples: {
      first_draw_ms: firstDrawSamples,
      lens_switch_ms: lensSwitchSamples,
      explorer_open_ms: explorerOpenSamples,
    },
  };
  existing.budgets_ms = budgets;
  existing.note =
    "Mediana de 5 execuções locais no Vite preview; orçamento fixado com folga >=30% para variância de CI.";
  fs.writeFileSync(perfPath, `${JSON.stringify(existing, null, 2)}\n`, "utf-8");
});



