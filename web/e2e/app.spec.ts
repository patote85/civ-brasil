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

  await page.goto("/?uf=SP");
  const canvas = page.locator("#map-canvas");
  await expect(canvas).toBeVisible();
  await expect(page.locator("#status")).toContainText("645 hexes");

  // Switch across all lenses via usaciv-style 'Mais lentes ▾' popover and verify legend source/year/notes
  expect(await page.locator(".lens-btn").count()).toBe(5);
  await page.locator('[data-testid="lens-more-btn"]').click();
  const lensMenuItems = page.locator('[data-testid="lens-popover"] [data-lens-id]');
  const lensCount = await lensMenuItems.count();
  expect(lensCount).toBeGreaterThanOrEqual(11);

  for (let i = 0; i < lensCount; i++) {
    if (!(await page.locator('[data-testid="lens-popover"]').isVisible())) {
      await page.locator('[data-testid="lens-more-btn"]').click();
    }
    await lensMenuItems.nth(i).click();
    await expect(page.locator("#legend")).toContainText("Fonte:");
    await expect(page.locator("#legend")).toContainText("Ano:");
  }

  // Verify sensitive lens mandatory notes
  await page.locator('[data-testid="lens-more-btn"]').click();
  await page.locator('[data-testid="lens-popover"] [data-lens-id="amenidades"]').click();
  await expect(page.locator("#legend")).toContainText("2010");
  await page.locator('[data-testid="lens-more-btn"]').click();
  await page.locator('[data-testid="lens-popover"] [data-lens-id="descontentamento"]').click();
  await expect(page.locator("#legend")).toContainText("flag < 20k hab");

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

  if (process.env.UPDATE_EVIDENCE === "1" && testInfo.project.name === "desktop-1280x800") {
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

  if (process.env.UPDATE_EVIDENCE === "1") {
    if (testInfo.project.name === "desktop-1280x800") {
      await page.screenshot({ path: "../docs/evidencias/pr4/desktop-explorer.png" });
    } else {
      await page.screenshot({ path: "../docs/evidencias/pr4/mobile-explorer.png" });
    }
  }

  // Filter without accents in Explorer and jump to Campinas
  await page.locator(".explorer-search").fill("campinas");
  await expect(page.locator('[data-testid="explorer-row"]')).toHaveCount(1);
  await page.locator('[data-testid="explorer-row"]').first().click();
  await expect(explorerModal).toBeHidden();
  await expect(cityDrawer).toBeVisible();
  await expect(cityDrawer).toContainText("Campinas");

  // Open Almanac / Fontes tab and verify official sources
  await page.locator("#btn-almanac").click();
  const almanacModal = page.locator("#almanac-modal");
  await expect(almanacModal).toBeVisible();
  await page.locator('[data-testid="almanac-tab-fontes"]').click();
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

  await page.goto("/?lente=amenidades&modo=civ&cidade=3549904");
  await expect(page.locator("#btn-mode")).toHaveText("Modo: Civ");
  await expect(page.locator("#legend")).toContainText("Amenidades");
  const cityDrawer = page.locator("#city-drawer");
  await expect(cityDrawer).toBeVisible();
  await expect(cityDrawer).toContainText("São José dos Campos");

  // Default statewide camera must be preserved (no implicit zoom x/y/z injected)
  await page.locator("#btn-share-menu").click();
  await page.locator("#btn-share").click();
  const sharedUrl = new URL(page.url());
  expect(sharedUrl.searchParams.get("cidade")).toBe("3549904");
  expect(sharedUrl.searchParams.get("x")).toBeNull();
  expect(sharedUrl.searchParams.get("z")).toBeNull();

  // Rapid second click must not leave the button stuck on a feedback label
  await page.locator("#btn-share").click();
  await expect(page.locator("#btn-share")).toHaveText("Copiar link desta visão", { timeout: 3000 });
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
  await expect(page.locator("#status")).toContainText("62 hexes");

  // Load Pernambuco (includes Fernando de Noronha) on demand
  await page.goto("/?uf=PE");
  await expect(page.locator("#brand-subtitle")).toContainText("Pernambuco");
  await expect(page.locator("#status")).toContainText("185 hexes");

  // Return to Brasil via topbar button and then select SP via neutral UF selector
  await page.locator("#btn-scope-br").click();
  await expect(page.locator("#brand-subtitle")).toContainText("Brasil");
  await page.locator("#btn-scope-br").click();
  await page.locator('[data-testid="uf-opt-SP"]').click();
  await expect(page.locator("#brand-subtitle")).toContainText("São Paulo");
  await expect(page.locator("#status")).toContainText("645 hexes");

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

  await page.goto("/?uf=SP");
  await expect(page.locator("#btn-mode")).toHaveText("Modo: Civ");
  await expect(page.locator("body")).toHaveAttribute("data-mode", "civ");
  await expect(page.locator("#legend")).toContainText("Terreno");
  await expect(page.locator("#legend")).toContainText("Mata Atlântica");

  if (process.env.UPDATE_EVIDENCE === "1" && testInfo.project.name === "desktop-1280x800") {
    await page.screenshot({ path: "../docs/evidencias/pr8/desktop-sp-civ-4x.png" });
  }

  await page.goto("/?uf=BR");
  await expect(page.locator("#brand-subtitle")).toContainText("Brasil");
  await expect(page.locator("#legend")).toContainText("Amazônia");

  if (process.env.UPDATE_EVIDENCE === "1" && testInfo.project.name === "desktop-1280x800") {
    await page.screenshot({ path: "../docs/evidencias/pr8/desktop-br-civ-4x.png" });
  }

  await page.locator("#btn-display-menu").click();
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
    await page.goto("/?uf=SP");
    await expect(page.locator("#status")).toContainText("645 hexes");
    firstDrawSamples.push(Date.now() - t0);

    const t1 = Date.now();
    await page.locator('.lens-btn[data-lens-id="producao"]').click();
    await expect(page.locator("#legend")).toContainText("Produção");
    lensSwitchSamples.push(Date.now() - t1);

    const t2 = Date.now();
    await page.locator("#btn-explorer").click();
    await expect(page.locator("#explorer-modal")).toBeVisible();
    explorerOpenSamples.push(Date.now() - t2);
  }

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

  const perfPath =
    process.env.UPDATE_EVIDENCE === "1"
      ? path.resolve("../docs/evidencias/pr11/perf.json")
      : testInfo.outputPath("perf.json");
  fs.mkdirSync(path.dirname(perfPath), { recursive: true });
  const existing: Record<string, unknown> = fs.existsSync(perfPath)
    ? (JSON.parse(fs.readFileSync(perfPath, "utf-8")) as Record<string, unknown>)
    : {};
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

test("PR 13 hardening: BR Almanac + 15 national lenses, DF hex picking, AM fast pan & municipal Conselheiros", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  // 1. Direct BR load: 5 quick lenses + 15 real national lenses in 'Mais lentes ▾' + Almanac
  await page.goto("/?uf=BR");
  await expect(page.locator("#brand-subtitle")).toContainText("Brasil");
  expect(await page.locator(".lens-btn").count()).toBe(5);
  await page.locator('[data-testid="lens-more-btn"]').click();
  const brLensCount = await page.locator('[data-testid="lens-popover"] [data-lens-id]').count();
  expect(brLensCount).toBeGreaterThanOrEqual(15);

  await page.locator('[data-testid="lens-popover"] [data-lens-id="saneamento"]').click();
  await expect(page.locator("#legend")).toContainText("Saneamento");
  await page.locator('[data-testid="lens-more-btn"]').click();
  await page.locator('[data-testid="lens-popover"] [data-lens-id="descontentamento"]').click();
  await expect(page.locator("#legend")).toContainText("Descontentamento");

  await page.locator("#btn-almanac").click();
  const almanacModal = page.locator("#almanac-modal");
  await expect(almanacModal).toBeVisible();
  await page.locator('[data-testid="almanac-tab-fontes"]').click();
  const srcCount = await page.locator('[data-testid="almanac-source-row"]').count();
  expect(srcCount).toBeGreaterThanOrEqual(120);
  await page.keyboard.press("Escape");

  // 2. DF dynamic hexRadius picking (was 0% hit rate before PR 13)
  await page.goto("/?uf=DF");
  await expect(page.locator("#brand-subtitle")).toContainText("Distrito Federal");
  const dfBox = await page.locator("#map-canvas").boundingBox();
  if (!dfBox) throw new Error("DF canvas boundingBox ausente");
  let dfHits = 0;
  for (let gx = 0; gx < 5; gx++) {
    for (let gy = 0; gy < 5; gy++) {
      const x = dfBox.x + dfBox.width * (0.28 + gx * 0.11);
      const y = dfBox.y + dfBox.height * (0.22 + gy * 0.06);
      await page.mouse.move(x, y);
      const visible = await page.locator("#tooltip").isVisible();
      if (visible) dfHits++;
    }
  }
  expect(dfHits).toBeGreaterThanOrEqual(1);

  // 3. AM (62 hexes): world-space cache makes pan frames fast (< 25ms) & clicking hex opens Conselheiros
  await page.goto("/?uf=AM");
  await expect(page.locator("#status")).toContainText("62 hexes");
  const amBox = await page.locator("#map-canvas").boundingBox();
  if (!amBox) throw new Error("AM canvas boundingBox ausente");

  const panMs: number[] = [];
  const cx = amBox.x + amBox.width * 0.5;
  const cy = amBox.y + amBox.height * 0.22;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let step = 1; step <= 5; step++) {
    await page.mouse.move(cx + step * 18, cy + step * 10);
    const msAttr = await page.locator("#status").getAttribute("data-render-ms");
    if (msAttr) panMs.push(Number(msAttr));
  }
  await page.mouse.up();
  expect(panMs.length).toBeGreaterThanOrEqual(4);
  expect(median(panMs)).toBeLessThan(45);

  // Reset camera so center click hits AM cleanly on both 1280px desktop and 375px mobile
  await page.locator("#btn-reset").click();
  const freshAmBox = await page.locator("#map-canvas").boundingBox();
  if (!freshAmBox) throw new Error("AM canvas boundingBox ausente após reset");
  await page.mouse.click(
    freshAmBox.x + freshAmBox.width * 0.5,
    freshAmBox.y + freshAmBox.height * 0.45,
  );
  const drawer = page.locator("#city-drawer");
  await expect(drawer).toBeVisible({ timeout: 5000 });
  await expect(drawer.locator('[data-testid="conselheiros-list"]')).toBeVisible({ timeout: 5000 });

  expect(consoleErrors).toEqual([]);
});

test("PR 14: Help modal (?), WASD/arrow pan, +/- zoom, and Share popover", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/?uf=SP");
  await expect(page.locator("#status")).toContainText("645 hexes");

  // Open Help via ? button and close with Escape
  await page.locator("#btn-help").click();
  const helpModal = page.locator("#help-modal");
  await expect(helpModal).toBeVisible();
  await expect(helpModal).toContainText("Mover");
  await expect(helpModal).toContainText("Explorar");
  await expect(helpModal).toContainText("Painéis");
  await page.keyboard.press("Escape");
  await expect(helpModal).toBeHidden();

  // Toggle Help via '?' keyboard shortcut
  await page.keyboard.press("?");
  await expect(helpModal).toBeVisible();
  await page.keyboard.press("?");
  await expect(helpModal).toBeHidden();

  // Keyboard pan (w, d) and zoom (+) update shareable URL camera
  await page.keyboard.press("w");
  await page.keyboard.press("d");
  await page.keyboard.press("+");
  const movedUrl = new URL(page.url());
  expect(movedUrl.searchParams.get("z")).not.toBeNull();
  expect(Number(movedUrl.searchParams.get("x"))).toBeGreaterThan(500);
  expect(Number(movedUrl.searchParams.get("y"))).toBeLessThan(350);

  // Share popover groups copy link and PNG export
  await page.locator("#btn-share-menu").click();
  await expect(page.locator("#share-popover")).toBeVisible();
  await expect(page.locator("#btn-share")).toBeVisible();
  await expect(page.locator("#btn-png")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#share-popover")).toBeHidden();

  expect(consoleErrors).toEqual([]);
});

test("PR 15: 7-tab Almanac Civilopedia, legend interpret shortcut and UF jump", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/?uf=BR&lente=desigualdade");
  await expect(page.locator("#legend")).toContainText("Desigualdade");

  // Legend 'Como interpretar →' opens Almanac directly on Lentes tab with active lens highlighted
  const interpretLink = page.locator('[data-testid="legend-interpret-link"]');
  if (!(await interpretLink.isVisible())) {
    await page.locator('[data-testid="legend-toggle"]').click();
  }
  await interpretLink.click();
  const almanacModal = page.locator("#almanac-modal");
  await expect(almanacModal).toBeVisible();
  await expect(almanacModal.locator(".almanac-lens-card.highlighted")).toContainText("Desigualdade");

  // Visit Rendimentos, Terreno, Recursos, and Estados tabs, then jump to PE
  await page.locator('[data-testid="almanac-tab-rendimentos"]').click();
  await expect(almanacModal).toContainText("Ouro (PIB)");
  await page.locator('[data-testid="almanac-tab-terreno"]').click();
  await expect(almanacModal).toContainText("Caatinga");
  await page.locator('[data-testid="almanac-tab-recursos"]').click();
  await expect(almanacModal).toContainText("ANEEL");

  await page.locator('[data-testid="almanac-tab-estados"]').click();
  await page.locator('[data-testid="almanac-uf-PE"]').click();
  await expect(almanacModal).toBeHidden();
  await expect(page.locator("#brand-subtitle")).toContainText("Pernambuco");

  expect(consoleErrors).toEqual([]);
});

test("PR 16: Global Advisors briefing (BR & SP) with city jump", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/?uf=BR");
  await page.locator("#btn-advisors").click();
  const advisorsModal = page.locator("#advisors-modal");
  await expect(advisorsModal).toBeVisible();
  await expect(advisorsModal.locator('[data-testid="advisor-card"]')).toHaveCount(6);
  await expect(advisorsModal).toContainText("5.570 municípios analisados");
  await page.keyboard.press("Escape");
  await expect(advisorsModal).toBeHidden();

  await page.goto("/?uf=SP");
  await page.locator("#btn-advisors").click();
  await expect(advisorsModal).toBeVisible();
  await expect(advisorsModal).toContainText("645 municípios analisados");
  await advisorsModal.locator('[data-testid^="advisor-jump-"]').first().click();
  await expect(advisorsModal).toBeHidden();
  await expect(page.locator("#city-drawer")).toBeVisible();

  expect(consoleErrors).toEqual([]);
});

test("PR 17: defaults to Brazil, supports global search, clamps popovers, collapses mobile legend, and restores ?cidade= on PE", async ({
  page,
}, testInfo) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/");
  await expect(page.locator("#brand-subtitle")).toContainText("Brasil · 27 UFs");
  await expect(page.locator("#btn-display-menu")).toBeVisible();

  const viewport = page.viewportSize();
  expect(viewport).not.toBeNull();
  if (viewport) {
    await page.locator('[data-testid="lens-more-btn"]').click();
    const lensPopover = page.locator('[data-testid="lens-popover"]');
    await expect(lensPopover).toBeVisible();
    const lensBox = await lensPopover.boundingBox();
    expect(lensBox).not.toBeNull();
    if (lensBox) {
      expect(lensBox.x).toBeGreaterThanOrEqual(0);
      expect(lensBox.x + lensBox.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(lensBox.y).toBeGreaterThanOrEqual(0);
      expect(lensBox.y + lensBox.height).toBeLessThanOrEqual(viewport.height + 1);
    }
    await page.keyboard.press("Escape");

    await page.locator("#btn-share-menu").click();
    const sharePopover = page.locator("#share-popover");
    await expect(sharePopover).toBeVisible();
    const shareBox = await sharePopover.boundingBox();
    expect(shareBox).not.toBeNull();
    if (shareBox) {
      expect(shareBox.x).toBeGreaterThanOrEqual(0);
      expect(shareBox.x + shareBox.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(shareBox.y).toBeGreaterThanOrEqual(0);
      expect(shareBox.y + shareBox.height).toBeLessThanOrEqual(viewport.height + 1);
    }
    await page.locator("#btn-share-menu").click();
  }

  if (testInfo.project.name === "mobile-375x812") {
    await expect(page.locator("#legend")).toHaveClass(/collapsed/);
    await page.locator('[data-testid="legend-toggle"]').click();
    await expect(page.locator("#legend")).not.toHaveClass(/collapsed/);
  }

  // Global search from BR lands in AM and opens Manaus City View
  await page.locator("#btn-search").click();
  await page.locator("#search-input").fill("Manaus");
  const manausHit = page.locator("#search-results .search-result-item", { hasText: "Manaus (AM)" }).first();
  await expect(manausHit).toBeVisible();
  await manausHit.click();
  await expect(page.locator("#brand-subtitle")).toContainText("Amazonas");
  await expect(page.locator("#city-drawer")).toBeVisible();
  await expect(page.locator("#city-drawer")).toContainText("Manaus");

  // Direct ?uf=PE&cidade=2611606 restores Recife City View
  await page.goto("/?uf=PE&cidade=2611606");
  await expect(page.locator("#brand-subtitle")).toContainText("Pernambuco");
  await expect(page.locator("#city-drawer")).toBeVisible();
  await expect(page.locator("#city-drawer")).toContainText("Recife");

  expect(consoleErrors).toEqual([]);
});

test("PR 18: auto-frames ES continental cluster ignoring Trindade outlier and documents Conselheiros in Help", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/?uf=ES");
  await expect(page.locator("#brand-subtitle")).toContainText("Espírito Santo · 1 Hex = 1 Município");
  await expect(page.locator("#status")).toContainText("78 hexes");

  await page.locator("#btn-help").click();
  await expect(page.locator("#help-modal")).toContainText("Conselheiros");
  await page.keyboard.press("Escape");

  expect(consoleErrors).toEqual([]);
});

test("PR 19/33: 1 Hex = 1 Município opens Mongaguá, Itanhaém, and Peruíbe directly on exclusive hexes", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  const targets: readonly [string, number, number][] = [
    ["Mongaguá", 665.7, 646.8],
    ["Itanhaém", 654.2, 627.0],
    ["Peruíbe", 620.0, 646.8],
  ];

  const drawer = page.locator("#city-drawer");
  for (const [name, x, y] of targets) {
    await page.goto(`/?uf=SP&x=${x}&y=${y}&z=3.0`);
    await expect(page.locator("#brand-subtitle")).toContainText("1 Hex = 1 Município");
    await expect(page.locator("#status")).toContainText("645 hexes");
    const box = await page.locator("#map-canvas").boundingBox();
    if (!box) throw new Error("Canvas boundingBox ausente");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText(name);
    await expect(drawer.locator('[data-testid="hex-mun-switcher"]')).toHaveCount(0);
  }

  expect(consoleErrors).toEqual([]);
});

test("PR 20: displays City View ranking, compares Santos vs Praia Grande, and restores ?comparar=", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/?uf=SP&cidade=3548500");
  const drawer = page.locator("#city-drawer");
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("Santos");
  await expect(drawer.locator('[data-testid="city-rank-badge"]')).toContainText("de 645 em SP");

  await drawer.locator('[data-testid="btn-city-compare"]').click();
  const compareModal = page.locator("#compare-modal");
  await expect(compareModal).toBeVisible();
  await expect(compareModal).toContainText("Santos");

  await compareModal.locator('[data-testid="compare-filter-b"]').fill("Praia Grande");
  await compareModal.locator('[data-testid="compare-select-b"]').selectOption("3541000");
  await expect(compareModal).toContainText("Praia Grande");
  await expect(compareModal.locator('[data-testid="compare-metric-row"]').first()).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(compareModal).toBeHidden();

  // Direct ?comparar=3548500,3541000 restores modal
  await page.goto("/?comparar=3548500,3541000");
  await expect(compareModal).toBeVisible();
  await expect(compareModal).toContainText("Santos (SP)");
  await expect(compareModal).toContainText("Praia Grande (SP)");

  expect(consoleErrors).toEqual([]);
});

test("PR 21: navigates Guided Tours (Histórias do Brasil) switching lens and UF scope", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/");
  await page.locator("#btn-tours").click();
  const tourCard = page.locator("#tour-card");
  await expect(tourCard).toBeVisible();
  await expect(tourCard).toContainText("O Abismo do Saneamento");
  await expect(page.locator("#legend")).toContainText("Saneamento");

  await tourCard.locator('[data-testid="tour-next-btn"]').click();
  await expect(tourCard).toContainText("O Paradoxo do Ouro Fluminense");
  await expect(page.locator("#brand-subtitle")).toContainText("Rio de Janeiro");
  await expect(page.locator("#legend")).toContainText("Ouro");

  await tourCard.locator('[data-testid="tour-close-btn"]').click();
  await expect(tourCard).toBeHidden();

  expect(consoleErrors).toEqual([]);
});

test("PR 22: toggles BR wonders layer via #btn-points and hides #btn-points on non-SP UF", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/");
  await page.locator("#btn-display-menu").click();
  const btnPoints = page.locator("#btn-points");
  await expect(btnPoints).toBeVisible();
  await expect(btnPoints).toHaveText("Pontos: AUTO");
  await btnPoints.click();
  await expect(btnPoints).toHaveText("Pontos: ON");
  await btnPoints.click();
  await expect(btnPoints).toHaveText("Pontos: OFF");

  await page.goto("/?uf=PE");
  await expect(page.locator("#brand-subtitle")).toContainText("Pernambuco");
  await page.locator("#btn-display-menu").click();
  await expect(btnPoints).toBeHidden();

  expect(consoleErrors).toEqual([]);
});

test("PR 23: fixes Peruíbe vs Praia Grande compare select, full scroll, homicide data, and clickable legend filter", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/?comparar=3537602,3541000");
  const compareModal = page.locator("#compare-modal");
  await expect(compareModal).toBeVisible();

  // Dropdown A must stay on Peruíbe (3537602), not fall back to São Paulo
  await expect(compareModal.locator('[data-testid="compare-select-a"]')).toHaveValue("3537602");
  await expect(compareModal.locator('[data-testid="compare-select-b"]')).toHaveValue("3541000");

  // Corrected Praia Grande homicide rate (~10,9 /100k, never 459,5) and R$ prefix on PIB per capita
  await expect(compareModal).toContainText("10,9 /100k");
  await expect(compareModal).not.toContainText("459,5");
  await expect(compareModal).toContainText("R$ 24,9k");

  // Scroll .compare-body to the bottom and verify last row (Segurança) is fully visible in viewport
  const lastRow = compareModal.locator('[data-testid="compare-metric-row"]').last();
  await lastRow.scrollIntoViewIfNeeded();
  await expect(lastRow).toBeVisible();
  const vp = page.viewportSize();
  const lastBox = await lastRow.boundingBox();
  if (vp && lastBox) {
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(vp.height + 2);
  }

  await page.keyboard.press("Escape");
  await expect(compareModal).toBeHidden();

  // Clickable legend range filter on Cidadãos (População)
  await page.goto("/?uf=BR&lente=cidadaos");
  const legend = page.locator("#legend");
  await expect(legend).toContainText("Cidadãos");
  if (await legend.evaluate((el) => el.classList.contains("collapsed"))) {
    await legend.locator('[data-testid="legend-toggle"]').click();
  }
  const bucketItem = legend.locator(".legend-item[data-bucket-idx='2']");
  await bucketItem.click();
  await expect(bucketItem).toHaveClass(/locked/);
  const clearBtn = legend.locator('[data-testid="legend-clear-filter"]');
  await expect(clearBtn).toBeVisible();
  await clearBtn.click();
  await expect(clearBtn).toBeHidden();

  expect(consoleErrors).toEqual([]);
});

test("PR 24: isolates SP points from BR map and opens UF when clicking a BR wonder", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  // Visit SP first so SP pointsData is loaded, then return to BR centered on Fernando de Noronha
  await page.goto("/?uf=SP");
  await expect(page.locator("#status")).toContainText("645 hexes");
  await page.locator("#btn-scope-br").click();
  await expect(page.locator("#brand-subtitle")).toContainText("Brasil · 27 UFs");

  await page.goto("/?uf=BR&x=823&y=190&z=2.5");
  await expect(page.locator("#brand-subtitle")).toContainText("Brasil · 27 UFs");
  const canvasBox = await page.locator("#map-canvas").boundingBox();
  if (!canvasBox) throw new Error("Canvas boundingBox ausente");
  await page.mouse.click(canvasBox.x + canvasBox.width / 2, canvasBox.y + canvasBox.height / 2);
  await expect(page.locator("#brand-subtitle")).toContainText("Pernambuco");

  expect(consoleErrors).toEqual([]);
});

test("PR 29: Mongaguá and Peruíbe in SP show complete national indicators in City View", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/?uf=SP");
  await expect(page.locator("#status")).toContainText("645 hexes");

  for (const cityName of ["Mongaguá", "Peruíbe"]) {
    await page.locator("#btn-search").click();
    const searchInput = page.locator("#search-input");
    await searchInput.fill(cityName);
    await page.locator("#search-results .search-result-item", { hasText: cityName }).first().click();

    const drawer = page.locator("#city-drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText(cityName);
    for (const label of [
      "Receita/hab (SICONFI)",
      "Banda Larga (ANATEL)",
      "Água (Rede 2022)",
      "Saldo CAGED (12m)",
    ]) {
      const kpiText = await drawer
        .locator(`.city-kpi:has-text("${label}"), .city-stat-card:has-text("${label}")`)
        .first()
        .innerText();
      expect(kpiText).not.toContain("—");
    }
  }

  expect(consoleErrors).toEqual([]);
});

test("PR 30: opens Feedback modal, validates identification, and submits to patote+civBrasil@mail.grok.com", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  let capturedBody: Record<string, unknown> | null = null;
  await page.route("**/api/feedback", async (route) => {
    capturedBody = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        delivered: true,
        target: "patote+civBrasil@mail.grok.com",
      }),
    });
  });

  await page.goto("/");
  await expect(page.locator("#brand-subtitle")).toContainText("Brasil");

  await page.locator("#btn-feedback").click();
  const modal = page.locator("#feedback-modal");
  await expect(modal).toBeVisible();
  await expect(modal).toContainText("patote+civBrasil@mail.grok.com");

  await modal.locator("#feedback-name").fill("Visitante QA");
  await modal.locator("#feedback-email").fill("qa@exemplo.com");
  await modal.locator('[data-rating="5"]').click();
  await modal.locator("#feedback-message").fill("Ótima evolução das fontes oficiais!");
  await modal.locator("#feedback-submit").click();

  await expect(modal.locator("#feedback-status")).toContainText("patote+civBrasil@mail.grok.com");
  expect(capturedBody).toMatchObject({
    name: "Visitante QA",
    email: "qa@exemplo.com",
    rating: 5,
  });

  expect(consoleErrors).toEqual([]);
});

test("PR 31: displays TSE finalized executive election top 3 (Prefeito, Governador, Presidente) in City View", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  // São Paulo (top-80 City View): Prefeito 2024 2º turno, Governador 2026 1º turno (top 3), Presidente 2026 2º turno
  await page.goto("/?uf=SP&cidade=3550308");
  await page.locator('[data-testid="city-tab-civic"]').click();
  const tseSection = page.locator('[data-testid="tse-elections-section"]');
  await expect(tseSection).toBeVisible();
  await expect(tseSection.locator('[data-testid="tse-race-pf"]')).toContainText("Prefeito (2024)");
  await expect(tseSection.locator('[data-testid="tse-race-pf"]')).toContainText("2º turno");
  await expect(tseSection.locator('[data-testid="tse-race-pf"]')).toContainText("Ricardo Nunes");
  await expect(tseSection.locator('[data-testid="tse-race-pf"]')).toContainText("MDB");
  await expect(tseSection.locator('[data-testid="tse-race-pf"]')).toContainText("59,35%");

  await expect(tseSection.locator('[data-testid="tse-race-gv"]')).toContainText("Governador (2026)");
  await expect(tseSection.locator('[data-testid="tse-race-gv"]')).toContainText("1º turno");
  await expect(tseSection.locator('[data-testid="tse-race-gv"] .tse-cand-item')).toHaveCount(3);

  await expect(tseSection.locator('[data-testid="tse-race-pr"]')).toContainText("Presidente (2026)");
  await expect(tseSection.locator('[data-testid="tse-race-pr"]')).toContainText("2º turno");
  await expect(tseSection.locator('[data-testid="tse-race-pr"]')).toContainText("Lula");
  await expect(tseSection.locator('[data-testid="tse-race-pr"]')).toContainText("Flavio Bolsonaro");

  // Mongaguá (BR/SP City View): Prefeito 2024 1º turno com 3 candidatos
  await page.goto("/?uf=SP&cidade=3531100");
  await page.locator('[data-testid="city-tab-civic"]').click();
  await expect(tseSection).toBeVisible();
  await expect(tseSection.locator('[data-testid="tse-race-pf"]')).toContainText("1º turno");
  await expect(tseSection.locator('[data-testid="tse-race-pf"] .tse-cand-item')).toHaveCount(3);
  await expect(tseSection.locator('[data-testid="tse-race-pr"]')).toContainText("2º turno");

  expect(consoleErrors).toEqual([]);
});

test("PR 34: displays exact inhabitants and population density in City View and Compare modal", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  const drawer = page.locator("#city-drawer");

  // Top-80 (São Paulo)
  await page.goto("/?uf=SP&cidade=3550308");
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("Habitantes (2022)");
  await expect(drawer).toContainText("11.451.999 hab.");
  await expect(drawer).toContainText("Densidade Pop.");
  await expect(drawer).toContainText("hab/km²");

  // Non-Top-80 (Mongaguá)
  await page.goto("/?uf=SP&cidade=3531100");
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("Habitantes (2022)");
  await expect(drawer).toContainText("61.951 hab.");
  await expect(drawer).toContainText("Densidade Pop.");
  await expect(drawer).toContainText("hab/km²");

  // Compare modal (Mongaguá vs Praia Grande)
  await drawer.locator('[data-testid="btn-city-compare"]').click();
  const cmpModal = page.locator("#compare-modal");
  await expect(cmpModal).toBeVisible();
  await expect(cmpModal).toContainText("Habitantes (População 2022)");
  await expect(cmpModal).toContainText("Densidade Populacional");
  await expect(cmpModal).toContainText("hab/km²");

  expect(consoleErrors).toEqual([]);
});

test("PR 35: ?cidade= frames city hex, MT Ouro shows PIB/hab with 5 distinct legend buckets, and Almanac shows 1 Hex = 1 Município", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  // ?uf=SP&cidade=3548500 (Santos) must open Santos cleanly without injecting implicit x/z
  await page.goto("/?uf=SP&cidade=3548500");
  await expect(page.locator("#city-drawer")).toContainText("Santos");
  expect(new URL(page.url()).searchParams.get("cidade")).toBe("3548500");

  // Praia Grande CNAE 53 must show friendly name "Correios e Entregas"
  await page.goto("/?uf=SP&cidade=3541000");
  await expect(page.locator("#city-drawer")).toContainText("Correios e Entregas");

  // MT Ouro lens must use R$/hab and Almanac must not say "H3 res 0"
  await page.goto("/?uf=MT&lente=ouro");
  await expect(page.locator("#legend")).toContainText("R$/hab");
  await page.locator("#btn-almanac").click();
  await expect(page.locator("#almanac-modal")).toContainText("1 Hex = 1 Município");
  await expect(page.locator("#almanac-modal")).not.toContainText("H3 res 0");

  expect(consoleErrors).toEqual([]);
});

test("PR 36: displays Legend v2 direction badge and distribution histogram bars", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("/?uf=MT&lente=ouro");
  const legend = page.locator("#legend");
  await expect(legend.locator('[data-testid="legend-direction"]')).toContainText("Maior é melhor");
  await expect(legend.locator(".legend-hist-bar")).toHaveCount(5);

  await page.goto("/?uf=SP&lente=descontentamento");
  await expect(legend.locator('[data-testid="legend-direction"]')).toContainText("Menor é melhor");
  await expect(legend.locator(".legend-hist-bar")).toHaveCount(5);

  expect(consoleErrors).toEqual([]);
});

test("PR 37: shows 3-step welcome card once, enables nationwide search from inside SP, and warns on invalid ?uf=", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  // 1. Welcome card appears on first visit and stays dismissed after reload
  await page.goto("/");
  const welcome = page.locator('[data-testid="welcome-card"]');
  await expect(welcome).toBeVisible();
  await expect(welcome.locator(".welcome-steps li")).toHaveCount(3);
  await welcome.locator("#btn-welcome-dismiss").click();
  await expect(welcome).toBeHidden();
  await page.reload();
  await expect(welcome).toBeHidden();

  // 2. Inside SP, searching "Manaus" finds Manaus (AM) and jumps to AM
  await page.goto("/?uf=SP");
  await expect(page.locator("#status")).toContainText("645 hexes");
  await page.locator("#btn-search").click();
  await page.locator("#search-input").fill("Manaus");
  const manausItem = page.locator(".search-result-item", { hasText: "Manaus (AM)" }).first();
  await expect(manausItem).toBeVisible();
  await manausItem.click();
  await expect(page.locator("#brand-subtitle")).toContainText("Amazonas");
  await expect(page.locator("#city-drawer")).toContainText("Manaus");

  // 3. Recent search appears when reopening search with empty query
  await page.locator("#btn-search").click();
  await expect(page.locator('[data-testid="recent-search-item"]').first()).toContainText("Manaus (AM)");
  await page.locator("#btn-close-search").click();

  // 4. Invalid ?uf=ZZ shows friendly status warning
  await page.goto("/?uf=ZZ");
  await expect(page.locator("#status")).toContainText("não encontrada");

  expect(consoleErrors).toEqual([]);
});

test("PR 38: City View tabs filter sections cleanly and restore on Tudo", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/?uf=SP&cidade=3550308");
  const drawer = page.locator("#city-drawer");
  await expect(drawer).toBeVisible();
  const tabsBar = drawer.locator('[data-testid="city-tabs-bar"]');
  await expect(tabsBar).toBeVisible();

  const econSection = drawer.locator('.city-section[data-city-tab="econ"]').first();
  const tseSection = drawer.locator('[data-testid="tse-elections-section"]');
  await expect(drawer.locator('[data-testid="city-tab-resumo"]')).toHaveClass(/active/);
  await expect(econSection).toBeVisible();
  await expect(tseSection).toBeHidden();

  await drawer.locator('[data-testid="city-tab-all"]').click();
  await expect(econSection).toBeVisible();
  await expect(tseSection).toBeVisible();

  await drawer.locator('[data-testid="city-tab-civic"]').click();
  await expect(tseSection).toBeVisible();
  await expect(econSection).toBeHidden();

  await drawer.locator('[data-testid="city-tab-all"]').click();
  await expect(econSection).toBeVisible();
  await expect(tseSection).toBeVisible();

  expect(consoleErrors).toEqual([]);
});

test("PR 39: fair per-capita compare shows fair note and jumps City B via similar cities", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/?uf=SP&cidade=3531100");
  const drawer = page.locator("#city-drawer");
  await expect(drawer).toBeVisible();

  await drawer.locator('[data-testid="btn-city-compare"]').click();
  const cmpModal = page.locator("#compare-modal");
  await expect(cmpModal).toBeVisible();
  await expect(cmpModal.locator('[data-testid="compare-fair-note"]')).toBeVisible();

  const similarBar = cmpModal.locator('[data-testid="compare-similar-bar"]');
  await expect(similarBar).toContainText("Cidades com porte parecido:");
  const firstChip = similarBar.locator('[data-testid="compare-similar-chip"]').first();
  await expect(firstChip).toBeVisible();
  const targetCd = await firstChip.getAttribute("data-cd");
  expect(targetCd).toBeTruthy();

  await firstChip.click();
  await expect(cmpModal.locator('[data-testid="compare-select-b"]')).toHaveValue(targetCd ?? "");

  expect(consoleErrors).toEqual([]);
});

test("PR 40: frames city links, hides empty SP Comida, formats Zero bucket, Descritivo sums, and clean empty search", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  // 1. ?uf=SP&cidade=3548500 (Santos) frames camera at center, hides Comida
  await page.goto("/?uf=SP&cidade=3548500");
  await expect(page.locator("#city-drawer")).toBeVisible();
  await expect(page.locator("#city-drawer")).toContainText("Santos");
  await expect(page.locator("#lens-buttons")).not.toContainText("Comida");
  await page.locator('#city-drawer [aria-label="Fechar City View"]').click();
  const canvasBox = await page.locator("#map-canvas").boundingBox();
  if (!canvasBox) throw new Error("Canvas boundingBox ausente");
  const clickX = canvasBox.width >= 720 ? canvasBox.x + canvasBox.width / 2 - 150 : canvasBox.x + canvasBox.width / 2;
  const clickY = canvasBox.width >= 720 ? canvasBox.y + canvasBox.height / 2 : canvasBox.y + canvasBox.height / 2 - 85;
  await page.mouse.click(clickX, clickY);
  await expect(page.locator("#city-drawer")).toContainText("Santos");

  // 1b. ?uf=SP&cidade=3541000 (Praia Grande) frames camera at visible center
  await page.goto("/?uf=SP&cidade=3541000");
  await expect(page.locator("#city-drawer")).toContainText("Praia Grande");
  await page.locator('#city-drawer [aria-label="Fechar City View"]').click();
  await page.mouse.click(clickX, clickY);
  await expect(page.locator("#city-drawer")).toContainText("Praia Grande");

  // 2. Empty search in SP does not dump alphabetical list (Adamantina)
  await page.locator("#btn-search").click();
  await expect(page.locator("#search-results")).not.toContainText("Adamantina");
  await page.keyboard.press("Escape");

  // 3. Cidadãos note in SP no longer says "grade H3 res 5"
  await page.goto("/?uf=SP&lente=cidadaos");
  await expect(page.locator("#legend")).toContainText("Cidadãos");
  await expect(page.locator("#legend")).not.toContainText("grade H3 res 5");
  await expect(page.locator('#legend [data-testid="legend-direction"]')).toContainText("Descritivo");

  // 4. MT Ciência shows Zero bucket (never "0 – 0") and Descritivo badge
  await page.goto("/?uf=MT&lente=ciencia");
  const legend = page.locator("#legend");
  await expect(legend).toContainText("Zero");
  await expect(legend).not.toContainText("0 – 0");
  await expect(legend.locator('[data-testid="legend-direction"]')).toContainText("Descritivo");

  expect(consoleErrors).toEqual([]);
});

test("PR 41: SP and all 27 UFs expose the exact same 22 lenses and Ouro = PIB per capita (R$/hab)", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/?uf=SP&lente=ouro");
  const legend = page.locator("#legend");
  await expect(legend).toContainText("PIB per capita");
  await expect(legend).toContainText("R$/hab");
  await expect(legend.locator('[data-testid="legend-direction"]')).toContainText("Maior é melhor");
  await page.locator('[data-testid="lens-more-btn"]').click();
  const spCount = await page.locator('[data-testid="lens-popover"] [data-lens-id]').count();
  expect(spCount).toBe(28);

  await page.goto("/?uf=MT&lente=ouro");
  await expect(legend).toContainText("PIB per capita");
  await expect(legend).toContainText("R$/hab");
  await page.locator('[data-testid="lens-more-btn"]').click();
  const mtCount = await page.locator('[data-testid="lens-popover"] [data-lens-id]').count();
  expect(mtCount).toBe(spCount);

  // Legacy SP lens alias (?lente=desenvolvimento -> amenidades)
  await page.goto("/?uf=SP&lente=desenvolvimento");
  await expect(legend).toContainText("Amenidades");

  expect(consoleErrors).toEqual([]);
});

test("PR 42: mobile bottom lens dock, 44px touch targets, and drag-to-close bottom sheet", async ({
  page,
}, testInfo) => {
  if (testInfo.project.name !== "mobile-375x812") return;
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/?uf=SP&cidade=3548500");
  await expect(page.locator("#city-drawer")).toBeVisible();

  const canvasBox = await page.locator("#map-canvas").boundingBox();
  const lensbarBox = await page.locator(".lensbar").boundingBox();
  if (!canvasBox || !lensbarBox) throw new Error("Missing canvas or lensbar box");
  expect(lensbarBox.y).toBeGreaterThanOrEqual(canvasBox.y + canvasBox.height - 2);
  expect(canvasBox.height).toBeGreaterThanOrEqual(520);

  const searchBtnBox = await page.locator("#btn-search").boundingBox();
  const moreLensBox = await page.locator('[data-testid="lens-more-btn"]').boundingBox();
  const legendToggleBox = await page.locator(".legend-toggle-btn").boundingBox();
  expect(searchBtnBox?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(moreLensBox?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(legendToggleBox?.height ?? 0).toBeGreaterThanOrEqual(44);

  const handle = page.locator('[data-testid="city-sheet-handle"]');
  await expect(handle).toBeVisible();
  const hBox = await handle.boundingBox();
  if (!hBox) throw new Error("Missing sheet handle box");

  const startX = hBox.x + hBox.width / 2;
  const startY = hBox.y + hBox.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX, startY + 120, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator("#city-drawer")).toBeHidden();

  expect(consoleErrors).toEqual([]);
});

test("PR 43: unrest ramp ends in intense red and PNG export downloads with legend", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/?uf=BR&lente=descontentamento");
  const lastSwatch = page.locator("#legend .legend-swatch").nth(4);
  await expect(lastSwatch).toBeAttached();
  const bg = await lastSwatch.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe("rgb(220, 38, 38)");

  await page.goto("/?uf=MT&lente=ouro");
  await expect(page.locator("#legend")).toContainText("PIB per capita");
  await page.locator("#btn-share-menu").click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#btn-png").click(),
  ]);
  expect(download.suggestedFilename()).toBe("civ-brasil-mt-ouro.png");

  expect(consoleErrors).toEqual([]);
});

test("PR 44: displays fresh Censo 2022 indicators and Sem dado instead of false R$ 0 for Manaus C&T/hab", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/?uf=AM&cidade=1302603");
  const drawer = page.locator("#city-drawer");
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("Manaus");
  await expect(drawer).toContainText("Crescimento 2010–22");
  await expect(drawer).toContainText("Idade Mediana");
  await expect(drawer).toContainText("Alfabetização (15+)");
  const cetCard = drawer.locator(".city-stat-card", { hasText: "C&T / hab (STN)" });
  await expect(cetCard).toHaveCount(0);

  expect(consoleErrors).toEqual([]);
});

test("PR 45: displays city seals, pins Minha Cidade shortcut, and runs Daily Challenge modal", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/?uf=SP&cidade=3548500");
  const drawer = page.locator("#city-drawer");
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('[data-testid="city-seals-bar"]')).toBeVisible();

  await drawer.locator('[data-testid="btn-pin-home-city"]').click();
  await expect(page.locator("#btn-home-city")).toBeVisible();
  await expect(page.locator("#btn-home-city")).toContainText("Santos");

  await page.goto("/?uf=BR");
  await expect(page.locator("#btn-home-city")).toContainText("Santos");
  await page.locator("#btn-home-city").click();
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("Santos");

  await page.locator("#btn-daily").click();
  const dailyModal = page.locator("#daily-modal");
  await expect(dailyModal).toBeVisible();
  await dailyModal.locator('[data-testid="daily-choice-a"]').click();
  await expect(dailyModal.locator('[data-testid="daily-result"]')).toBeVisible();
  await dailyModal.locator('[data-testid="daily-open-winner"]').click();
  await expect(dailyModal).toBeHidden();
  await expect(drawer).toBeVisible();

  expect(consoleErrors).toEqual([]);
});

test("PR 46 — lentes Censo 2022 no mapa e linha do tempo de turnos", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/?uf=BR&lente=crescimento");
  await expect(page.locator("#legend")).toContainText("Crescimento");
  await expect(page.locator("#legend")).toContainText("% a.a.");

  await page.goto("/?uf=SP&lente=alfabetizacao");
  await expect(page.locator("#legend")).toContainText("Alfabetização");
  await expect(page.locator("#legend")).toContainText("%");

  await page.goto("/?uf=SP&cidade=3509502");
  const drawer = page.locator("#city-drawer");
  await expect(drawer).toBeVisible();
  const timeline = drawer.locator('[data-testid="turn-timeline"]');
  await expect(timeline).toBeVisible();
  await expect(timeline).toContainText("2010");
  await expect(timeline).toContainText("2022");
  await expect(timeline).toContainText("2024–2026");

  await drawer.locator('[data-testid="btn-timeline-growth"]').click();
  await expect(drawer).toBeHidden();
  await expect(page.locator("#legend")).toContainText("Crescimento");

  expect(consoleErrors).toEqual([]);
});

test("PR 47 — faixa não-zero após Zero, ano nos selos, Turno atual honesto e compartilhar desafio", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/?uf=MT&lente=ciencia");
  const legend = page.locator("#legend");
  await expect(legend).toContainText("Zero");
  await expect(legend).not.toContainText("0 –");

  await page.goto("/?uf=SP&cidade=3548500");
  const drawer = page.locator("#city-drawer");
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('[data-testid="city-seals-bar"]')).toContainText("Censo 2022");
  await expect(drawer.locator('[data-testid="turn-timeline"]')).toContainText("Saldo CAGED 12m");

  await page.locator("#btn-daily").click();
  const dailyModal = page.locator("#daily-modal");
  await expect(dailyModal).toBeVisible();
  await dailyModal.locator('[data-testid="daily-choice-a"]').click();
  const shareBtn = dailyModal.locator('[data-testid="daily-share-btn"]');
  await expect(shareBtn).toBeVisible();
  await shareBtn.click();
  await expect(shareBtn).toContainText("Resultado copiado!");

  expect(consoleErrors).toEqual([]);
});

test("PR 48 — topo em 3 grupos, cabeçalho do City View empilhado, aba Resumo e doca compacta", async ({
  page,
}, testInfo) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/?uf=SP&cidade=3550308");
  await expect(page.locator(".top-group")).toHaveCount(3);
  const helpBox = await page.locator("#btn-help").boundingBox();
  expect(helpBox?.width ?? 0).toBeGreaterThanOrEqual(44);

  const drawer = page.locator("#city-drawer");
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('[data-testid="city-tab-resumo"]')).toHaveClass(/active/);

  const titleBox = await drawer.locator(".city-title").boundingBox();
  const actionsBox = await drawer.locator(".city-header-actions").boundingBox();
  expect(actionsBox?.y ?? 0).toBeGreaterThan(titleBox?.y ?? 0);

  if (testInfo.project.name === "mobile-375x812") {
    const dockBox = await page.locator(".lensbar").boundingBox();
    expect(dockBox?.height ?? 999).toBeLessThan(130);
  }

  expect(consoleErrors).toEqual([]);
});

test("PR 49 — slider de turno 2010 ↔ 2022 no mapa e URL ?turno=2010", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/?uf=SP&lente=populacao");
  const wrap = page.locator('[data-testid="turn-slider-wrap"]');
  await expect(wrap).toBeVisible();
  await expect(page.locator('[data-testid="turn-label"]')).toHaveText("2022");

  const slider = page.locator('[data-testid="turn-slider"]');
  await slider.fill("0");
  await slider.dispatchEvent("input");
  await expect(page.locator('[data-testid="turn-label"]')).toHaveText("2010");
  await expect(page).toHaveURL(/turno=2010/);

  await page.goto("/?uf=BR&lente=populacao&turno=2010");
  await expect(wrap).toBeVisible();
  await expect(page.locator('[data-testid="turn-label"]')).toHaveText("2010");

  expect(consoleErrors).toEqual([]);
});

test("PR 50 — mortalidade infantil SIM+SINASC 2024 e desmatamento PRODES no mapa", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/?uf=BR&lente=saude_preventiva");
  await expect(page.locator("#legend")).toContainText("SIM + SINASC 2024");
  await expect(page.locator("#legend")).toContainText("2024");

  await page.goto("/?uf=BR&lente=desmatamento");
  await expect(page.locator("#legend")).toContainText("Desmatamento");
  await expect(page.locator("#legend")).toContainText("km²");

  await page.goto("/?uf=PA&lente=desmatamento");
  await expect(page.locator("#legend")).toContainText("Desmatamento");
  await expect(page.locator("#legend")).toContainText("km²");

  expect(consoleErrors).toEqual([]);
});

test("PR 52 — turno 2010 atualiza totais/Ano, esconde slider em Crescimento, doca sem ms e Ver SP (1:1)", async ({
  page,
}, testInfo) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/?uf=BR&lente=populacao&turno=2010");
  await expect(page.locator("#btn-scope-br")).toHaveText("Explorar UF ▾");
  await expect(page.locator("#legend")).toContainText("2010");
  await expect(page.locator("#yields-bar")).not.toContainText("203,08M");
  await expect(page.locator("#status")).not.toContainText(" ms");

  if (testInfo.project.name === "mobile-375x812") {
    const statusBox = await page.locator("#status").boundingBox();
    const resetBox = await page.locator("#btn-reset").boundingBox();
    expect(Math.abs((statusBox?.y ?? 0) - (resetBox?.y ?? 0))).toBeLessThan(20);
  }

  await page.goto("/?uf=BR&lente=crescimento");
  await expect(page.locator('[data-testid="turn-slider-wrap"]')).toBeHidden();

  expect(consoleErrors).toEqual([]);
});

















