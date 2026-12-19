import "./styles.css";

import { renderGlobalAdvisors } from "./advisors/advisorsModal";
import {
  parseSourcesCatalog,
  renderAlmanac,
  type AlmanacTab,
  type SourcesCatalog,
} from "./almanac/almanac";
import { BIOME_ORDER, BIOME_STYLES, buildTerrainLens, TERRAIN_LENS_META } from "./art/terrain";
import {
  BR_BASE_LENSES,
  BR_UF_NAMES,
  parseBrOverview,
  parseCompactBrLens,
  type BrOverviewDataset,
} from "./br/brData";
import { renderStateView, searchUfs } from "./br/stateView";
import { renderArranjoView, renderBrMunView } from "./city-view/arranjoView";
import { renderCityView } from "./city-view/cityView";
import { computeCivicRadar } from "./city-view/civicRadar";
import { computeCityRanks } from "./compare/compare";
import { renderCompareModal } from "./compare/compareModal";
import { composeCityCardPng, composeSocialPng } from "./export/socialPng";
import { renderFeedbackModal } from "./feedback/feedbackModal";
import {
  attachCitySealsAndHome,
  attachTurnTimeline,
  loadHomeCity,
  renderDailyChallengeModal,
} from "./game/cityGame";
import { computePinchZoom, renderHelpModal, zoomAtPoint } from "./help/helpModal";
import { renderTourCard } from "./tours/tourCard";
import { BRASIL_TOURS } from "./tours/tours";
import {
  buildLegendBuckets,
  getLensDirection,
  normalizeSearchText,
  parseArranjosDataset,
  parseCitiesDataset,
  parseConselheirosUfDataset,
  parseExplorerDataset,
  parseLensIndex,
  parsePointsDataset,
  parsePositionalLens,
  parseUfGridDataset,
  rankHexMunicipalities,
  searchBrExplorer,
  tryParseOptional,
  type ArranjoProfile,
  type ArranjosDataset,
  type CityProfile,
  type ConselheirosUfDataset,
  type ExplorerDataset,
  type ExplorerRow,
  type LensIndex,
  type LensMetadata,
  type PointsDataset,
  type PositionalLensData,
  type UfGridDataset,
  type VisualMode,
} from "./data";
import { mountExplorer } from "./explorer/explorer";
import { computeContinentalCamera, HexMapRenderer, type CameraState } from "./renderer";
import {
  applyClampedPopoverPosition,
  buildTooltipHtml,
  escapeHtml,
  renderLegend,
  renderLensButtons,
  renderStatus,
  renderYieldsBar,
} from "./ui";
import {
  buildCartogramLens,
  isCartogramLensSupported,
  resolveLensAlias,
  scaleBrPopForTurno,
} from "./cartogram/cartogramLens";
import {
  markWelcomeDismissed,
  renderWelcomeCard,
  shouldShowWelcome,
} from "./onboarding/welcomeCard";
import { parseUrlState, serializeUrlState, type MapTurno, type PointsMode } from "./url-state/urlState";

const GRID_URL = "/data/br/cartogram/sp.json";
const POINTS_URL = "/data/sp/pontos.json";
const CITIES_URL = "/data/sp/cities.json";
const EXPLORER_URL = "/data/sp/explorer.json";
const SOURCES_URL = "/data/sp/sources.json";
const SOURCES_BR_URL = "/data/sources.json";
const BR_OVERVIEW_URL = "/data/br/br_res3.json";
const BR_LENS_INDEX_URL = "/data/br/lenses_index.json";
const BR_EXPLORER_URL = "/data/br/explorer_br.json";
const BR_ARRANJOS_URL = "/data/br/arranjos.json";

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ao carregar ${url}`);
  }
  return (await response.json()) as unknown;
}

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById("map-canvas");
  const minimap = document.getElementById("minimap-canvas");
  const brandSubtitle = document.getElementById("brand-subtitle");
  const yieldsBar = document.getElementById("yields-bar");
  const lensButtons = document.getElementById("lens-buttons");
  const legend = document.getElementById("legend");
  const cityDrawer = document.getElementById("city-drawer");
  const status = document.getElementById("status");
  const tooltip = document.getElementById("tooltip");
  const btnScopeBr = document.getElementById("btn-scope-br");
  const ufPopover = document.getElementById("uf-popover");
  const btnMode = document.getElementById("btn-mode");
  const btnBanners = document.getElementById("btn-banners");
  const btnPoints = document.getElementById("btn-points");
  const btnExplorer = document.getElementById("btn-explorer");
  const btnAlmanac = document.getElementById("btn-almanac");
  const btnAdvisors = document.getElementById("btn-advisors");
  const btnCompare = document.getElementById("btn-compare");
  const btnTours = document.getElementById("btn-tours");
  const btnDaily = document.getElementById("btn-daily");
  const btnHomeCity = document.getElementById("btn-home-city");
  const btnDisplayMenu = document.getElementById("btn-display-menu");
  const displayPopover = document.getElementById("display-popover");
  const btnShareMenu = document.getElementById("btn-share-menu");
  const sharePopover = document.getElementById("share-popover");
  const btnShare = document.getElementById("btn-share");
  const btnPng = document.getElementById("btn-png");
  const btnFeedback = document.getElementById("btn-feedback");
  const btnHelp = document.getElementById("btn-help");
  const btnReset = document.getElementById("btn-reset");
  const btnSearch = document.getElementById("btn-search");
  const btnCloseSearch = document.getElementById("btn-close-search");
  const searchModal = document.getElementById("search-modal");
  const explorerModal = document.getElementById("explorer-modal");
  const almanacModal = document.getElementById("almanac-modal");
  const advisorsModal = document.getElementById("advisors-modal");
  const helpModal = document.getElementById("help-modal");
  const compareModal = document.getElementById("compare-modal");
  const feedbackModal = document.getElementById("feedback-modal");
  const dailyModal = document.getElementById("daily-modal");
  const tourCard = document.getElementById("tour-card");
  const searchInput = document.getElementById("search-input");
  const searchResults = document.getElementById("search-results");

  if (
    !(canvas instanceof HTMLCanvasElement) ||
    !(minimap instanceof HTMLCanvasElement) ||
    !brandSubtitle ||
    !yieldsBar ||
    !lensButtons ||
    !legend ||
    !cityDrawer ||
    !status ||
    !tooltip ||
    !btnScopeBr ||
    !btnMode ||
    !btnBanners ||
    !btnPoints ||
    !btnExplorer ||
    !btnAlmanac ||
    !btnAdvisors ||
    !btnCompare ||
    !btnTours ||
    !btnDaily ||
    !btnHomeCity ||
    !btnShareMenu ||
    !sharePopover ||
    !btnShare ||
    !btnPng ||
    !btnFeedback ||
    !btnHelp ||
    !btnReset ||
    !btnSearch ||
    !btnCloseSearch ||
    !searchModal ||
    !explorerModal ||
    !almanacModal ||
    !advisorsModal ||
    !helpModal ||
    !compareModal ||
    !feedbackModal ||
    !dailyModal ||
    !tourCard ||
    !(searchInput instanceof HTMLInputElement) ||
    !searchResults
  ) {
    throw new Error("Elementos raiz da aplicação não encontrados");
  }

  const renderer = new HexMapRenderer(canvas, minimap);
  const lensCache = new Map<string, PositionalLensData>();
  const ufGridCache = new Map<string, UfGridDataset>();
  const initialUrlState = parseUrlState(window.location.search);

  let activeScope =
    initialUrlState.uf && (initialUrlState.uf === "BR" || initialUrlState.uf in BR_UF_NAMES)
      ? initialUrlState.uf
      : initialUrlState.cityCd?.startsWith("35")
        ? "SP"
        : "BR";
  let legendCollapsed = window.innerWidth <= 640;
  let grid: UfGridDataset;
  let lensIndex: LensIndex;
  let spGrid: UfGridDataset | null = null;
  let brLensIndex: LensIndex | null = null;
  let brOverview: BrOverviewDataset | null = null;
  let activeLensMeta: LensMetadata;
  let activeLensData: PositionalLensData;
  let pointsData: PointsDataset | null = null;
  let explorerData: ExplorerDataset | null = null;
  let brExplorerData: ExplorerDataset | null = null;
  let brRowsByCdCache: Map<string, ExplorerRow> | null = null;
  let arranjosData: ArranjosDataset | null = null;
  let sourcesCatalog: SourcesCatalog | null = null;
  let mountedExplorerScope: string | null = null;
  let activeCityCd: string | null = null;
  let activeBrMunCd: string | null = null;
  let activeArranjoSlug: string | null = null;
  let activeCompareIds: readonly [string, string] | null = initialUrlState.compareIds ?? null;
  let lastTooltipKey = "";
  const cityByCd = new Map<string, CityProfile>();
  const cityByNormName = new Map<string, CityProfile>();

  let mode: VisualMode = initialUrlState.mode ?? "civ";
  let showBanners = true;
  let pointsMode: PointsMode = initialUrlState.pointsMode ?? "auto";
  let hoverIndex: number | null = null;
  let selectedIndex: number | null = null;
  let filterBucket: number | null = null;
  let lockedBucket: number | null = null;
  let dragging = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;

  const camera: CameraState = {
    x: initialUrlState.camX ?? 500,
    y: initialUrlState.camY ?? 350,
    zoom: initialUrlState.camZ ?? 1.0,
  };

  document.body.dataset.mode = mode;
  btnMode.textContent = mode === "atlas" ? "Modo: Atlas" : "Modo: Civ";
  btnPoints.textContent =
    pointsMode === "auto" ? "Pontos: AUTO" : pointsMode === "on" ? "Pontos: ON" : "Pontos: OFF";

  let skipCameraInUrl = false;
  let activeTurno: MapTurno = initialUrlState.turno ?? "2022";
  const turnSliderWrap = document.getElementById("turn-slider-wrap");
  const turnSlider = document.getElementById("turn-slider") as HTMLInputElement | null;
  const turnLabel = document.getElementById("turn-label");
  const turnBadge = document.querySelector<HTMLElement>(".turn-badge");
  if (turnSlider) turnSlider.value = activeTurno === "2010" ? "0" : "1";
  if (turnLabel) turnLabel.textContent = activeTurno;
  const syncTurnBadge = (isPopLens: boolean): void => {
    if (!turnBadge) return;
    const is2010 = isPopLens && activeTurno === "2010";
    turnBadge.textContent = is2010 ? "Turno 2010" : "Turno 2022–2026";
    turnBadge.title = is2010
      ? "Exibindo dados históricos do Censo 2010"
      : "Ano de referência dos dados oficiais";
  };

  let isRestoringHistory = false;
  let initialBootComplete = false;
  let lastFocusedEl: HTMLElement | null = null;
  const showModal = (el: HTMLElement): void => {
    if (el.classList.contains("hidden") && document.activeElement instanceof HTMLElement) {
      lastFocusedEl = document.activeElement;
    }
    el.classList.remove("hidden");
  };
  const hideModal = (el: HTMLElement): void => {
    if (el.classList.contains("hidden")) return;
    el.classList.add("hidden");
    if (lastFocusedEl && lastFocusedEl.isConnected) {
      lastFocusedEl.focus();
    }
    lastFocusedEl = null;
  };

  const syncUrl = (push = false): void => {
    const nextHref = serializeUrlState(window.location.href, {
      uf: activeScope,
      lensId: activeLensMeta?.id ?? null,
      mode,
      pointsMode,
      turno: activeTurno,
      cityCd: activeScope === "SP" ? (activeCityCd ?? activeBrMunCd) : activeBrMunCd,
      arranjoSlug: activeArranjoSlug,
      compareIds: activeCompareIds,
      camX: skipCameraInUrl ? null : camera.x,
      camY: skipCameraInUrl ? null : camera.y,
      camZ: skipCameraInUrl ? null : camera.zoom,
    });
    const currentHref = `${window.location.pathname}${window.location.search}`;
    if (nextHref === currentHref) return;
    if (push && !isRestoringHistory && initialBootComplete) {
      window.history.pushState(null, "", nextHref);
    } else {
      window.history.replaceState(null, "", nextHref);
    }
  };

  const shouldRenderPoints = (): boolean => {
    if (activeScope === "BR") return pointsMode !== "off";
    if (activeScope !== "SP" || !pointsData) return false;
    if (pointsMode === "on") return true;
    if (pointsMode === "off") return false;
    return activeLensMeta.id === "infra" || activeLensMeta.id === "saude";
  };

  let activeHexRows: ExplorerRow[] = [];

  const attachHexMunSwitcher = (activeCd: string): void => {
    if (activeHexRows.length <= 1) return;
    const header = cityDrawer.querySelector(".city-header, .city-drawer-header");
    if (!header) return;
    const bar = document.createElement("div");
    bar.className = "hex-mun-switcher";
    bar.dataset.testid = "hex-mun-switcher";

    const label = document.createElement("span");
    label.className = "hex-mun-switcher-label";
    label.textContent = `Municípios neste hexágono (${activeHexRows.length}):`;
    bar.appendChild(label);

    const chips = document.createElement("div");
    chips.className = "hex-mun-chips";
    for (const row of activeHexRows) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = row.cd_mun === activeCd ? "hex-mun-chip active" : "hex-mun-chip";
      btn.textContent = row.nome;
      btn.dataset.cdMun = row.cd_mun;
      btn.addEventListener("click", () => {
        if (activeScope === "SP") {
          const profile =
            cityByCd.get(row.cd_mun) ?? cityByNormName.get(normalizeSearchText(row.nome));
          if (profile) {
            openCityView(profile, activeHexRows);
            return;
          }
        }
        openBrMunView(row, activeHexRows);
      });
      chips.appendChild(btn);
    }
    bar.appendChild(chips);
    header.insertAdjacentElement("afterend", bar);
  };

  const syncBreadcrumb = (cityName?: string): void => {
    brandSubtitle.replaceChildren();
    if (activeScope === "BR" && !cityName) {
      brandSubtitle.textContent = "Brasil · 27 UFs";
      return;
    }
    const brBtn = document.createElement("button");
    brBtn.type = "button";
    brBtn.className = "crumb-btn";
    brBtn.dataset.testid = "crumb-br";
    brBtn.textContent = "Brasil";
    brBtn.addEventListener("click", () => {
      void loadScope("BR", activeLensMeta?.id ?? null, true);
    });
    brandSubtitle.append(brBtn, document.createTextNode(" › "));

    const ufLabel = BR_UF_NAMES[activeScope] ?? activeScope;
    if (!cityName) {
      const ufSpan = document.createElement("span");
      ufSpan.textContent = `${ufLabel} · 1 Hex = 1 Município `;
      const ufBtn = document.createElement("button");
      ufBtn.type = "button";
      ufBtn.className = "crumb-btn";
      ufBtn.dataset.testid = "btn-state-profile";
      ufBtn.textContent = "Perfil UF";
      ufBtn.title = `Abrir ficha consolidada de ${ufLabel}`;
      ufBtn.addEventListener("click", () => {
        void Promise.all([ensureBrExplorerLoaded(), ensureBrOverviewForAlmanac()]).then(([loaded]) => {
          const muns = loaded.explorer?.municipios ?? [];
          const ufs = brOverview?.ufs ?? [];
          renderStateView(
            cityDrawer,
            activeScope,
            ufs,
            muns,
            (row) => {
              if (activeScope === "SP") {
                const p = cityByCd.get(row.cd_mun);
                if (p) openCityView(p);
                else openBrMunView(row);
              } else {
                openBrMunView(row);
              }
            },
            closeCityView,
          );
          cityDrawer.classList.remove("hidden");
        });
      });
      brandSubtitle.append(ufSpan, ufBtn);
      return;
    }

    if (activeScope !== "BR") {
      const ufBtn = document.createElement("button");
      ufBtn.type = "button";
      ufBtn.className = "crumb-btn";
      ufBtn.dataset.testid = "crumb-uf";
      ufBtn.textContent = ufLabel;
      ufBtn.addEventListener("click", () => closeCityView());
      brandSubtitle.append(ufBtn, document.createTextNode(" › "));
    }

    const citySpan = document.createElement("span");
    citySpan.textContent = cityName;
    brandSubtitle.appendChild(citySpan);
  };

  const closeCityView = (): void => {
    activeCityCd = null;
    activeBrMunCd = null;
    activeArranjoSlug = null;
    activeHexRows = [];
    cityDrawer.classList.add("hidden");
    syncBreadcrumb();
    syncUrl(true);
  };

  const conselheirosCache = new Map<string, ConselheirosUfDataset>();

  const loadConselheirosForMun = async (ufCode: string, cdMun: string) => {
    const key = ufCode.toLowerCase();
    let ds = conselheirosCache.get(key);
    if (!ds) {
      const raw = await fetchJson(`/data/br/conselheiros/${key}.json`).catch(() => null);
      const parsed = tryParseOptional(raw, parseConselheirosUfDataset);
      if (!parsed) return undefined;
      conselheirosCache.set(key, parsed);
      ds = parsed;
    }
    return Object.hasOwn(ds.by_mun, cdMun) ? ds.by_mun[cdMun] : undefined;
  };

  const resolveFullMunRow = (row: ExplorerRow): ExplorerRow => {
    const brMatch = brExplorerData?.municipios.find((r) => r.cd_mun === row.cd_mun);
    if (!brMatch) return row;
    return {
      ...row,
      ...brMatch,
      x: row.x,
      y: row.y,
      hex_idx: row.hex_idx,
      roubo_100k: row.roubo_100k ?? brMatch.roubo_100k,
    };
  };

  const syncSelectedHex = (cdMun: string): number => {
    if (grid.mode === "cartogram-1to1" && grid.cd_muns) {
      const idx = grid.cd_muns.indexOf(cdMun);
      if (idx >= 0) {
        selectedIndex = idx;
        return idx;
      }
    }
    return -1;
  };

  const syncHomeCityBtn = (): void => {
    const home = loadHomeCity();
    if (home) {
      btnHomeCity.textContent = `★ ${home.nome}`;
      btnHomeCity.classList.remove("hidden");
    } else {
      btnHomeCity.classList.add("hidden");
    }
  };
  syncHomeCityBtn();

  const downloadCityCardPng = (row: ExplorerRow, ufFallback: string): void => {
    const axes = computeCivicRadar(row);
    const canvas = composeCityCardPng({
      nome: row.nome,
      uf: (row.uf ?? ufFallback).toUpperCase(),
      pop: row.pop,
      pibMil: row.pib_mil ?? 0,
      pibPc:
        row.pib_pc ??
        (row.pop > 0 && row.pib_mil != null ? (row.pib_mil * 1000) / row.pop : null),
      axes,
    });
    const slug = row.nome
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const a = document.createElement("a");
    a.download = `civ-brasil-${slug || row.cd_mun}.png`;
    a.href = canvas.toDataURL("image/png");
    a.click();
  };

  const openCityView = (city: CityProfile, hexRows: ExplorerRow[] = []): void => {
    syncSelectedHex(city.cd_mun);
    activeArranjoSlug = null;
    activeBrMunCd = null;
    activeCityCd = city.cd_mun;
    activeHexRows = hexRows;
    const rankRows = brExplorerData?.municipios ?? explorerData?.municipios ?? [];
    const ranks = computeCityRanks(city.cd_mun, rankRows);
    const fullRow =
      brExplorerData?.municipios.find((r) => r.cd_mun === city.cd_mun) ??
      explorerData?.municipios.find((r) => r.cd_mun === city.cd_mun) ??
      null;
    const sealRow =
      fullRow ??
      ({
        cd_mun: city.cd_mun,
        nome: city.nome,
        uf: "SP",
        pop: city.pop,
        pib_mil: city.pib_mil,
        pib_pc: city.pop > 0 ? (city.pib_mil * 1000) / city.pop : null,
        vinculos: city.vinculos,
        ideb_medio: null,
        leitos: null,
        idhm: null,
        gini: null,
        participacao_pct: null,
        homicidio_100k: null,
      } as unknown as ExplorerRow);
    const onCompare = (): void => {
      void openCompare("mun", city.cd_mun);
    };
    const cached = conselheirosCache.get("sp")?.by_mun[city.cd_mun];
    const renderTop80 = (msgs = cached): void => {
      renderCityView(cityDrawer, city, closeCityView, msgs, ranks, onCompare, fullRow, () =>
        downloadCityCardPng(sealRow, "SP"),
      );
      attachCitySealsAndHome(cityDrawer, sealRow, "SP", syncHomeCityBtn);
      attachTurnTimeline(cityDrawer, sealRow, () => {
        closeCityView();
        void loadLens("crescimento");
      });
      attachHexMunSwitcher(city.cd_mun);
      syncBreadcrumb(city.nome);
    };
    renderTop80(cached);
    cityDrawer.classList.remove("hidden");
    syncUrl(true);
    if (!cached) {
      void loadConselheirosForMun("sp", city.cd_mun).then((msgs) => {
        if (activeCityCd === city.cd_mun && msgs && msgs.length > 0) {
          renderTop80(msgs);
        }
      });
    }
  };

  const ensureBrExplorerLoaded = async (): Promise<{
    explorer: ExplorerDataset | null;
    arranjos: ArranjosDataset | null;
  }> => {
    if (!brExplorerData) {
      const raw = await fetchJson(BR_EXPLORER_URL);
      brExplorerData = parseExplorerDataset(raw);
    }
    if (!arranjosData) {
      const rawArr = await fetchJson(BR_ARRANJOS_URL).catch(() => null);
      arranjosData = tryParseOptional(rawArr, parseArranjosDataset);
    }
    return { explorer: brExplorerData, arranjos: arranjosData };
  };

  const ensureBrLensIndexLoaded = async (): Promise<LensIndex> => {
    if (brLensIndex) return brLensIndex;
    const raw = await fetchJson(BR_LENS_INDEX_URL).catch(() => null);
    const parsed = tryParseOptional(raw, parseLensIndex);
    if (parsed) {
      const available = parsed.lenses.filter((l) => l.available !== false);
      brLensIndex = { uf: parsed.uf, lenses: available.length > 0 ? available : BR_BASE_LENSES };
    } else {
      brLensIndex = { uf: "BR", lenses: [TERRAIN_LENS_META, ...BR_BASE_LENSES] };
    }
    return brLensIndex;
  };

  const openArranjoView = (arranjo: ArranjoProfile): void => {
    activeCityCd = null;
    activeBrMunCd = null;
    activeArranjoSlug = arranjo.slug;
    const nucleo = arranjo.municipios.find((m) => m.is_nucleo) ?? arranjo.municipios[0];
    const cached = nucleo
      ? conselheirosCache.get(nucleo.uf.toLowerCase())?.by_mun[nucleo.cd_mun]
      : undefined;
    const renderCurrent = (msgs = cached) => {
      renderArranjoView(
        cityDrawer,
        arranjo,
        (ufTarget) => {
          void loadScope(ufTarget, activeLensMeta?.id ?? null);
        },
        closeCityView,
        msgs,
      );
    };
    renderCurrent(cached);
    cityDrawer.classList.remove("hidden");
    syncUrl(true);
    if (nucleo && !cached) {
      void loadConselheirosForMun(nucleo.uf, nucleo.cd_mun).then((msgs) => {
        if (activeArranjoSlug === arranjo.slug && msgs && msgs.length > 0) {
          renderCurrent(msgs);
        }
      });
    }
  };

  const openBrMunView = (rawRow: ExplorerRow, hexRows: ExplorerRow[] = []): void => {
    const row = resolveFullMunRow(rawRow);
    syncSelectedHex(row.cd_mun);
    activeCityCd = null;
    activeArranjoSlug = null;
    activeBrMunCd = row.cd_mun;
    activeHexRows = hexRows;
    const ufCode = (row.uf ?? activeScope).toLowerCase();
    const arranjo =
      row.arranjo && arranjosData
        ? (arranjosData.arranjos.find((a) => a.nome === row.arranjo) ?? null)
        : null;
    const rankRows = brExplorerData?.municipios ?? explorerData?.municipios ?? [];
    const ranks = computeCityRanks(row.cd_mun, rankRows);
    const onCompare = (): void => {
      void openCompare("mun", row.cd_mun);
    };
    const cached = conselheirosCache.get(ufCode)?.by_mun[row.cd_mun];
    const renderCurrent = (msgs = cached) => {
      renderBrMunView(
        cityDrawer,
        row,
        arranjo,
        (slug) => {
          const found = arranjosData?.arranjos.find((a) => a.slug === slug);
          if (found) openArranjoView(found);
        },
        closeCityView,
        msgs,
        ranks,
        onCompare,
        () => downloadCityCardPng(row, ufCode.toUpperCase()),
      );
      attachCitySealsAndHome(cityDrawer, row, ufCode.toUpperCase(), syncHomeCityBtn);
      attachTurnTimeline(cityDrawer, row, () => {
        closeCityView();
        void loadLens("crescimento");
      });
      attachHexMunSwitcher(row.cd_mun);
      syncBreadcrumb(row.nome);
    };
    renderCurrent(cached);
    cityDrawer.classList.remove("hidden");
    syncUrl(true);
    if (!cached) {
      void loadConselheirosForMun(ufCode, row.cd_mun).then((msgs) => {
        if (activeBrMunCd === row.cd_mun && msgs && msgs.length > 0) {
          renderCurrent(msgs);
        }
      });
    }
  };

  const redraw = (): void => {
    const ms = renderer.render({
      grid,
      ufDom: activeScope === "BR" ? brOverview?.ufDom : undefined,
      lensMeta: activeLensMeta,
      lensData: activeLensData,
      mode,
      showBanners,
      showPoints: shouldRenderPoints(),
      points: activeScope === "SP" ? pointsData : null,
      camera,
      hoverIndex,
      selectedIndex,
      filterBucket,
    });
    status.dataset.renderMs = ms.toFixed(1);
    renderStatus(
      status,
      `${grid.hex_count} hexes · ${activeLensMeta.source_label} (${activeLensMeta.ano_ref})`,
    );
  };

  const syncLegend = (): void => {
    renderLegend(
      legend,
      activeLensMeta,
      activeLensData,
      mode,
      filterBucket,
      (bucketIdx) => {
        filterBucket = bucketIdx ?? lockedBucket;
        redraw();
      },
      () => {
        void openAlmanac("lentes");
      },
      {
        collapsed: legendCollapsed,
        onToggleCollapse: () => {
          legendCollapsed = !legendCollapsed;
          syncLegend();
        },
        lockedBucket,
        onSelectBucket: (bucketIdx) => {
          lockedBucket = bucketIdx;
          filterBucket = bucketIdx;
          syncLegend();
          redraw();
        },
      },
    );
  };

  let loadSeq = 0;

  const loadLens = async (lensId: string, expectedSeq?: number): Promise<void> => {
    const mySeq = expectedSeq ?? ++loadSeq;
    const targetScope = activeScope;
    const targetHexCount = grid.hex_count;
    const meta = lensIndex.lenses.find((item) => item.id === lensId);
    if (!meta) return;
    const isPopLens = lensId === "populacao" || lensId === "cidadaos";
    turnSliderWrap?.classList.toggle("hidden", !isPopLens);
    syncTurnBadge(isPopLens);
    const cacheKey = isPopLens ? `${targetScope}:${lensId}:${activeTurno}` : `${targetScope}:${lensId}`;
    let data = lensCache.get(cacheKey);
    if (!data) {
      if (lensId === TERRAIN_LENS_META.id) {
        data = buildTerrainLens(grid, targetScope === "BR" ? brOverview?.ufDom : undefined);
      } else if (targetScope === "BR" && brOverview) {
        const baseBr = brOverview.lenses[lensId];
        data =
          baseBr && isPopLens
            ? scaleBrPopForTurno(baseBr, brOverview.lenses["crescimento"], activeTurno)
            : baseBr;
      } else if (grid.mode === "cartogram-1to1" && grid.cd_muns) {
        await ensureBrExplorerLoaded();
        if (mySeq !== loadSeq) return;
        if (!brRowsByCdCache) {
          brRowsByCdCache = new Map<string, ExplorerRow>();
          for (const r of brExplorerData?.municipios ?? explorerData?.municipios ?? []) {
            brRowsByCdCache.set(r.cd_mun, r);
          }
        }
        data = buildCartogramLens(lensId, meta, grid, brRowsByCdCache, activeTurno);
      } else if (targetScope === "SP") {
        const raw = await fetchJson(`/data/sp/lentes/${lensId}.json`);
        if (mySeq !== loadSeq) return;
        data = parsePositionalLens(raw, targetHexCount);
      } else {
        const raw = await fetchJson(`/data/br/${targetScope.toLowerCase()}_lenses/${lensId}.json`);
        if (mySeq !== loadSeq) return;
        data = parseCompactBrLens(raw, meta, targetHexCount);
      }
      if (!data) return;
      lensCache.set(cacheKey, data);
    }
    if (mySeq !== loadSeq) return;
    activeLensMeta = activeTurno === "2010" && isPopLens ? { ...meta, ano_ref: 2010 } : meta;
    activeLensData = data;
    filterBucket = null;
    lockedBucket = null;
    lastTooltipKey = "";
    renderYieldsBar(yieldsBar, grid, activeTurno === "2010" && isPopLens ? data.total : undefined);
    syncUrl();
    renderLensButtons(lensButtons, lensIndex.lenses, lensId, (nextId) => {
      void loadLens(nextId);
    });
    syncLegend();
    redraw();
  };

  const ensureSpLoaded = async (): Promise<void> => {
    if (spGrid) return;
    const [rawGrid, rawPoints, rawCities, rawExplorer] = await Promise.all([
      fetchJson(GRID_URL),
      fetchJson(POINTS_URL).catch(() => null),
      fetchJson(CITIES_URL).catch(() => null),
      fetchJson(EXPLORER_URL).catch(() => null),
      ensureBrExplorerLoaded().catch(() => null),
    ]);
    spGrid = parseUfGridDataset(rawGrid);
    ufGridCache.set("SP", spGrid);
    pointsData = tryParseOptional(rawPoints, parsePointsDataset);
    const parsedCities = tryParseOptional(rawCities, parseCitiesDataset);
    if (parsedCities) {
      for (const c of parsedCities.cities) {
        cityByCd.set(c.cd_mun, c);
        cityByNormName.set(normalizeSearchText(c.nome), c);
      }
    }
    explorerData = tryParseOptional(rawExplorer, parseExplorerDataset);
  };

  const loadScope = async (
    targetUf: string,
    preferredLensId: string | null = null,
    resetCamera = true,
  ): Promise<void> => {
    const mySeq = ++loadSeq;
    try {
      const normalized = targetUf.toUpperCase();
      renderStatus(status, `Carregando ${normalized}…`);
      explorerModal.classList.add("hidden");
      searchModal.classList.add("hidden");

      let nextGrid: UfGridDataset;
      let nextLensIndex: LensIndex;
      let nextScopeBtnLabel: string;

      if (normalized === "BR") {
        const idx = await ensureBrLensIndexLoaded();
        if (mySeq !== loadSeq) return;
        if (!brOverview) {
          const rawBr = await fetchJson(BR_OVERVIEW_URL);
          if (mySeq !== loadSeq) return;
          brOverview = parseBrOverview(rawBr, idx.lenses);
        }
        nextGrid = brOverview.grid;
        nextLensIndex = idx;
        nextScopeBtnLabel = "Explorar UF ▾";
      } else if (normalized === "SP") {
        const [, idx] = await Promise.all([ensureSpLoaded(), ensureBrLensIndexLoaded()]);
        if (mySeq !== loadSeq || !spGrid) return;
        nextGrid = spGrid;
        nextLensIndex = { uf: "SP", lenses: idx.lenses };
        nextScopeBtnLabel = "← Brasil (27 UFs)";
      } else if (Object.hasOwn(BR_UF_NAMES, normalized)) {
        const idx = await ensureBrLensIndexLoaded();
        if (mySeq !== loadSeq) return;
        let ufGrid = ufGridCache.get(normalized);
        if (!ufGrid) {
          const rawUf = await fetchJson(`/data/br/cartogram/${normalized.toLowerCase()}.json`);
          if (mySeq !== loadSeq) return;
          ufGrid = parseUfGridDataset(rawUf);
          ufGridCache.set(normalized, ufGrid);
        }
        nextGrid = ufGrid;
        nextLensIndex = { uf: normalized, lenses: idx.lenses };
        nextScopeBtnLabel = "← Brasil (27 UFs)";
      } else {
        renderStatus(status, `UF "${targetUf}" não encontrada. Exibindo Brasil.`, true);
        return;
      }

      if (mySeq !== loadSeq) return;
      activeScope = normalized;
      grid = nextGrid;
      const terrainEntry =
        nextLensIndex.lenses.find((l) => l.id === TERRAIN_LENS_META.id) ?? TERRAIN_LENS_META;
      const otherLenses = nextLensIndex.lenses.filter(
        (l) =>
          l.id !== TERRAIN_LENS_META.id &&
          (nextGrid.mode !== "cartogram-1to1" || isCartogramLensSupported(l.id)),
      );
      lensIndex = { uf: nextLensIndex.uf, lenses: [terrainEntry, ...otherLenses] };
      selectedIndex = null;
      hoverIndex = null;
      filterBucket = null;
      lockedBucket = null;
      lastTooltipKey = "";
      activeBrMunCd = null;
      activeCityCd = null;
      if (!activeArranjoSlug) {
        cityDrawer.classList.add("hidden");
      }
      syncBreadcrumb();
      btnScopeBr.textContent = nextScopeBtnLabel;
      ufPopover?.classList.add("hidden");
      btnScopeBr.setAttribute("aria-expanded", "false");
      btnPoints.classList.toggle("hidden", normalized !== "SP" && normalized !== "BR");
      btnExplorer.classList.remove("hidden");
      searchInput.placeholder =
        normalized === "BR"
          ? "Buscar entre os 5.570 municípios do Brasil…"
          : normalized === "SP"
            ? "Buscar entre os 645 municípios de SP (ex.: São José dos Campos)…"
            : `Buscar município em ${BR_UF_NAMES[normalized] ?? normalized}…`;

      if (resetCamera) {
        const cam = computeContinentalCamera(grid);
        camera.x = cam.x;
        camera.y = cam.y;
        camera.zoom = cam.zoom;
      }

      renderYieldsBar(yieldsBar, grid);
      renderer.resize();

      const mappedLensId = resolveLensAlias(preferredLensId);
      const lensFound = Boolean(mappedLensId && lensIndex.lenses.some((l) => l.id === mappedLensId));
      const nextLens = lensFound && mappedLensId ? mappedLensId : (lensIndex.lenses[0]?.id ?? "ouro");
      syncUrl(true);
      await loadLens(nextLens, mySeq);
      if (preferredLensId && !lensFound) {
        renderStatus(status, `Lente "${preferredLensId}" não encontrada; exibindo ${activeLensMeta?.civ_name ?? nextLens}.`);
      }
    } catch (err) {
      if (mySeq !== loadSeq) return;
      const message = err instanceof Error ? err.message : String(err);
      renderStatus(status, `Falha ao carregar ${targetUf}: ${message}`, true);
    }
  };

  try {
    const initialRawUf = new URLSearchParams(window.location.search).get("uf");
    const hasExplicitCamera =
      initialUrlState.camX !== null ||
      initialUrlState.camY !== null ||
      initialUrlState.camZ !== null;
    await loadScope(activeScope, initialUrlState.lensId, !hasExplicitCamera);
    const resolveHexIdxForCd = (cdMun: string, fallbackIdx: number): number => {
      if (grid.mode === "cartogram-1to1" && grid.cd_muns) {
        const idx = grid.cd_muns.indexOf(cdMun);
        if (idx >= 0) return idx;
      }
      return fallbackIdx;
    };
    const framePointForDrawer = (wx: number, wy: number, zoom = 2.8): void => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || window.innerWidth;
      const h = rect.height || window.innerHeight;
      const fit = Math.max(0.1, Math.min(w / 1000, h / 700));
      const isDesktop = window.innerWidth >= 720;
      camera.zoom = zoom;
      camera.x = isDesktop ? Math.min(1000, wx + 150 / (fit * zoom)) : wx;
      camera.y = isDesktop ? wy : Math.min(700, wy + 85 / (fit * zoom));
    };

    const selectAndFrameCityHex = (cdMun: string, fallbackIdx: number): void => {
      const idx = resolveHexIdxForCd(cdMun, fallbackIdx);
      if (idx >= 0) {
        selectedIndex = idx;
        if (!hasExplicitCamera) {
          const cx = grid.cx[idx];
          const cy = grid.cy[idx];
          if (cx !== undefined && cy !== undefined) {
            framePointForDrawer(cx, cy, 2.8);
            skipCameraInUrl = true;
          }
        }
      }
    };

    if (activeScope === "SP" && initialUrlState.cityCd) {
      const restoredCity = cityByCd.get(initialUrlState.cityCd);
      if (restoredCity) {
        openCityView(restoredCity);
        selectAndFrameCityHex(restoredCity.cd_mun, restoredCity.hex_idx);
        redraw();
      } else {
        const spExp = explorerData as ExplorerDataset | null;
        const restoredRow = spExp?.municipios.find(
          (m) => m.cd_mun === initialUrlState.cityCd,
        );
        if (restoredRow) {
          openBrMunView(restoredRow);
          selectAndFrameCityHex(restoredRow.cd_mun, restoredRow.hex_idx);
          redraw();
        }
      }
    } else if (activeScope !== "BR" && initialUrlState.cityCd) {
      const loaded = await ensureBrExplorerLoaded();
      const restoredRow = loaded.explorer?.municipios.find(
        (m) => m.cd_mun === initialUrlState.cityCd,
      );
      if (restoredRow) {
        openBrMunView(restoredRow);
        selectAndFrameCityHex(restoredRow.cd_mun, restoredRow.hex_idx);
        redraw();
      } else {
        renderStatus(status, `Município "${initialUrlState.cityCd}" não encontrado.`, true);
      }
    }
    if (
      initialRawUf &&
      initialRawUf.toUpperCase() !== "BR" &&
      !(initialRawUf.toUpperCase() in BR_UF_NAMES)
    ) {
      renderStatus(status, `UF "${initialRawUf}" não encontrada. Exibindo Brasil.`, true);
    } else if (activeScope === "BR" && initialUrlState.cityCd) {
      renderStatus(status, `Selecione uma UF ou busque o município "${initialUrlState.cityCd}".`, true);
    } else if (initialUrlState.arranjoSlug) {
      const loaded = await ensureBrExplorerLoaded();
      const restoredArr = loaded.arranjos?.arranjos.find(
        (a) => a.slug === initialUrlState.arranjoSlug,
      );
      if (restoredArr) {
        openArranjoView(restoredArr);
      }
    }

    const welcomeCard = document.getElementById("welcome-card");
    if (welcomeCard && shouldShowWelcome(window.location.search, window.localStorage)) {
      const dismissWelcome = (): void => {
        welcomeCard.classList.add("hidden");
        markWelcomeDismissed(window.localStorage);
      };
      renderWelcomeCard(welcomeCard, {
        onExploreLenses: () => {
          document.querySelector<HTMLButtonElement>('[data-testid="lens-more-btn"]')?.click();
        },
        onOpenSearch: () => {
          btnSearch.click();
        },
        onOpenTours: () => {
          btnTours.click();
        },
        onDismiss: dismissWelcome,
      });
      welcomeCard.classList.remove("hidden");
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    renderStatus(status, `Falha ao carregar dados: ${message}`, true);
    return;
  }

  initialBootComplete = true;
  window.addEventListener("popstate", () => {
    const nextState = parseUrlState(window.location.search);
    isRestoringHistory = true;
    void (async () => {
      try {
        const targetScope = nextState.uf ?? "BR";
        if (targetScope !== activeScope) {
          await loadScope(targetScope, nextState.lensId, true);
        } else if (nextState.lensId && nextState.lensId !== activeLensMeta?.id) {
          await loadLens(nextState.lensId);
        }
        if (nextState.cityCd) {
          if (activeScope === "SP") {
            const p = cityByCd.get(nextState.cityCd);
            if (p) openCityView(p);
          } else {
            const loaded = await ensureBrExplorerLoaded();
            const row = loaded.explorer?.municipios.find((m) => m.cd_mun === nextState.cityCd);
            if (row) openBrMunView(row);
          }
        } else {
          closeCityView();
        }
      } finally {
        isRestoringHistory = false;
      }
    })();
  });

  const activePointers = new Map<number, { x: number; y: number }>();
  let pinchStartDist = 0;
  let pinchStartZoom = 1.0;

  canvas.addEventListener("pointerdown", (e) => {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const p0 = pts[0];
      const p1 = pts[1];
      if (p0 && p1) {
        pinchStartDist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        pinchStartZoom = camera.zoom;
      }
      dragging = false;
    } else {
      dragging = true;
      downX = e.clientX;
      downY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
    }
    canvas.setPointerCapture(e.pointerId);
  });

  const inspectBrMun = async (
    ufCode: string,
    names: readonly string[],
    preferredCd?: string,
    hexCoord?: { x: number; y: number },
  ): Promise<void> => {
    const loaded = await ensureBrExplorerLoaded();
    if (activeScope !== ufCode || !loaded.explorer) return;
    let bestRow: ExplorerRow | null = null;
    let hexRows: ExplorerRow[] = [];
    if (preferredCd) {
      bestRow = loaded.explorer.municipios.find((r) => r.cd_mun === preferredCd) ?? null;
    }
    if (!bestRow && names.length > 0) {
      if (hexCoord) {
        hexRows = rankHexMunicipalities(
          hexCoord.x,
          hexCoord.y,
          names,
          loaded.explorer.municipios,
          ufCode,
        );
        bestRow = hexRows[0] ?? null;
      } else {
        const targetNames = new Set(names.map(normalizeSearchText));
        for (const r of loaded.explorer.municipios) {
          if (r.uf !== ufCode) continue;
          if (!targetNames.has(normalizeSearchText(r.nome))) continue;
          if (!bestRow || r.pop > bestRow.pop) {
            bestRow = r;
          }
        }
      }
    }
    if (bestRow) {
      openBrMunView(bestRow, hexRows);
    }
  };

  canvas.addEventListener("pointermove", (e) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (activePointers.size === 2 && pinchStartDist > 0) {
      const pts = Array.from(activePointers.values());
      const p0 = pts[0];
      const p1 = pts[1];
      if (p0 && p1) {
        const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        camera.zoom = computePinchZoom(pinchStartDist, dist, pinchStartZoom);
        redraw();
      }
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    if (dragging) {
      const [, , scale] = renderer.worldToScreen(0, 0, camera);
      camera.x -= (e.clientX - lastX) / scale;
      camera.y -= (e.clientY - lastY) / scale;
      lastX = e.clientX;
      lastY = e.clientY;
      redraw();
      return;
    }
    if (activeScope === "BR" && shouldRenderPoints()) {
      const wonder = renderer.pickBrWonderAtScreen(sx, sy, camera);
      if (wonder) {
        if (hoverIndex !== null) {
          hoverIndex = null;
          redraw();
        }
        tooltip.classList.remove("hidden");
        tooltip.style.left = `${Math.min(window.innerWidth - 280, e.clientX + 14)}px`;
        tooltip.style.top = `${Math.min(window.innerHeight - 110, e.clientY + 14)}px`;
        const wonderKey = `wonder:${wonder.id}`;
        if (lastTooltipKey !== wonderKey) {
          tooltip.innerHTML = `<div class="tooltip-title">✦ ${escapeHtml(wonder.name)} (${escapeHtml(wonder.uf)})</div><div class="tooltip-muns">${escapeHtml(wonder.summary)}</div>`;
          lastTooltipKey = wonderKey;
        }
        return;
      }
    }

    const picked = renderer.pickHex(sx, sy, grid, camera);
    if (picked !== hoverIndex) {
      hoverIndex = picked;
      redraw();
    }
    if (picked !== null) {
      tooltip.classList.remove("hidden");
      tooltip.style.left = `${Math.min(window.innerWidth - 280, e.clientX + 14)}px`;
      tooltip.style.top = `${Math.min(window.innerHeight - 110, e.clientY + 14)}px`;
      const nextTooltipKey = `${activeScope}:${activeLensMeta.id}:${picked}`;
      if (lastTooltipKey !== nextTooltipKey) {
        tooltip.innerHTML = buildTooltipHtml(grid, picked, activeLensMeta, activeLensData);
        lastTooltipKey = nextTooltipKey;
      }
    } else {
      tooltip.classList.add("hidden");
      lastTooltipKey = "";
    }
  });

  canvas.addEventListener("pointercancel", (e) => {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) pinchStartDist = 0;
    dragging = false;
  });

  canvas.addEventListener("pointerup", (e) => {
    activePointers.delete(e.pointerId);
    if (activePointers.size === 1) {
      pinchStartDist = 0;
      const remaining = Array.from(activePointers.values())[0];
      if (remaining) {
        lastX = remaining.x;
        lastY = remaining.y;
      }
      dragging = false;
      return;
    }
    const wasClick = pinchStartDist === 0 && Math.hypot(e.clientX - downX, e.clientY - downY) < 5;
    pinchStartDist = 0;
    dragging = false;
    if (!wasClick) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (activeScope === "BR" && brOverview) {
      if (shouldRenderPoints()) {
        const wonder = renderer.pickBrWonderAtScreen(sx, sy, camera);
        if (wonder && wonder.uf in BR_UF_NAMES) {
          void loadScope(wonder.uf, activeLensMeta?.id ?? null);
          return;
        }
      }
      if (showBanners) {
        const hub = renderer.pickHubAtScreen(sx, sy, grid, camera);
        if (hub && hub.cd_mun in BR_UF_NAMES) {
          void loadScope(hub.cd_mun, activeLensMeta?.id ?? null);
          return;
        }
      }
      const pickedBrHex = renderer.pickHex(sx, sy, grid, camera);
      if (pickedBrHex !== null) {
        const ufTarget = brOverview.ufDom[pickedBrHex];
        if (ufTarget && ufTarget in BR_UF_NAMES) {
          void loadScope(ufTarget, activeLensMeta?.id ?? null);
          return;
        }
      }
      return;
    }

    if (showBanners && activeScope === "SP") {
      const hub = renderer.pickHubAtScreen(sx, sy, grid, camera);
      if (hub) {
        const profile = cityByCd.get(hub.cd_mun) ?? cityByNormName.get(normalizeSearchText(hub.nome));
        if (profile) {
          syncSelectedHex(profile.cd_mun);
          openCityView(profile);
          redraw();
          return;
        }
      }
    } else if (showBanners && activeScope !== "BR") {
      const hub = renderer.pickHubAtScreen(sx, sy, grid, camera);
      if (hub) {
        void inspectBrMun(activeScope, [hub.nome], hub.cd_mun);
        return;
      }
    }

    const pickedHex = renderer.pickHex(sx, sy, grid, camera);
    if (pickedHex !== null) {
      selectedIndex = pickedHex;
      const munIds = grid.mun_idx[pickedHex] ?? [];
      const munNames = munIds
        .map((mIdx) => grid.municipios[mIdx] ?? "")
        .filter((name) => name.length > 0);
      const hexCoord = {
        x: grid.cx[pickedHex] ?? 500,
        y: grid.cy[pickedHex] ?? 350,
      };
      const directCd = grid.mode === "cartogram-1to1" ? grid.cd_muns?.[pickedHex] : undefined;
      if (directCd) {
        if (activeScope === "SP") {
          const profile = cityByCd.get(directCd);
          if (profile) {
            openCityView(profile);
          } else {
            const directRow =
              brExplorerData?.municipios.find((r) => r.cd_mun === directCd) ??
              explorerData?.municipios.find((r) => r.cd_mun === directCd);
            if (directRow) {
              openBrMunView(directRow);
            } else {
              void inspectBrMun("SP", munNames, directCd, hexCoord);
            }
          }
        } else {
          void inspectBrMun(activeScope, munNames, directCd, hexCoord);
        }
        redraw();
        return;
      }
      if (activeScope === "SP") {
        const ranked = explorerData
          ? rankHexMunicipalities(hexCoord.x, hexCoord.y, munNames, explorerData.municipios, "SP")
          : [];
        const primaryRow = ranked[0];
        if (primaryRow) {
          const profile =
            cityByCd.get(primaryRow.cd_mun) ??
            cityByNormName.get(normalizeSearchText(primaryRow.nome));
          if (profile) {
            openCityView(profile, ranked);
          } else {
            openBrMunView(primaryRow, ranked);
          }
        } else {
          let bestCity: CityProfile | null = null;
          for (const mName of munNames) {
            const candidate = cityByNormName.get(normalizeSearchText(mName));
            if (candidate && (!bestCity || candidate.pop > bestCity.pop)) {
              bestCity = candidate;
            }
          }
          if (bestCity) openCityView(bestCity);
        }
      } else {
        void inspectBrMun(activeScope, munNames, undefined, hexCoord);
      }
      redraw();
    }
  });

  canvas.addEventListener("pointerleave", () => {
    dragging = false;
    hoverIndex = null;
    lastTooltipKey = "";
    tooltip.classList.add("hidden");
    redraw();
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const [wx, wy] = renderer.screenToWorld(e.clientX - rect.left, e.clientY - rect.top, camera);
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      const nextCam = zoomAtPoint(camera, wx, wy, camera.zoom * factor);
      camera.x = nextCam.x;
      camera.y = nextCam.y;
      camera.zoom = nextCam.zoom;
      syncUrl();
      redraw();
    },
    { passive: false },
  );

  canvas.addEventListener("dblclick", (e) => {
    const rect = canvas.getBoundingClientRect();
    const [wx, wy] = renderer.screenToWorld(e.clientX - rect.left, e.clientY - rect.top, camera);
    const nextCam = zoomAtPoint(camera, wx, wy, camera.zoom * 1.65);
    camera.x = nextCam.x;
    camera.y = nextCam.y;
    camera.zoom = nextCam.zoom;
    syncUrl();
    redraw();
  });

  let minimapDragging = false;
  const jumpMinimap = (e: PointerEvent): void => {
    const rect = minimap.getBoundingClientRect();
    const mw = Math.max(1, rect.width);
    const mh = Math.max(1, rect.height);
    camera.x = Math.max(0, Math.min(1000, ((e.clientX - rect.left) / mw) * 1000));
    camera.y = Math.max(0, Math.min(700, ((e.clientY - rect.top) / mh) * 700));
    syncUrl();
    redraw();
  };
  minimap.addEventListener("pointerdown", (e) => {
    minimapDragging = true;
    minimap.setPointerCapture(e.pointerId);
    jumpMinimap(e);
  });
  minimap.addEventListener("pointermove", (e) => {
    if (minimapDragging) jumpMinimap(e);
  });
  minimap.addEventListener("pointerup", () => {
    minimapDragging = false;
  });
  minimap.addEventListener("pointercancel", () => {
    minimapDragging = false;
  });

  const toggleMode = (): void => {
    mode = mode === "atlas" ? "civ" : "atlas";
    document.body.dataset.mode = mode;
    btnMode.textContent = mode === "atlas" ? "Modo: Atlas" : "Modo: Civ";
    syncUrl();
    syncLegend();
    redraw();
  };

  const cyclePoints = (): void => {
    pointsMode = pointsMode === "auto" ? "on" : pointsMode === "on" ? "off" : "auto";
    btnPoints.textContent =
      pointsMode === "auto" ? "Pontos: AUTO" : pointsMode === "on" ? "Pontos: ON" : "Pontos: OFF";
    syncUrl();
    redraw();
  };

  const closePopoverMenu = (btn: HTMLElement | null, pop: HTMLElement | null): void => {
    pop?.classList.add("hidden");
    btn?.setAttribute("aria-expanded", "false");
  };
  const closeSharePopover = (): void => closePopoverMenu(btnShareMenu, sharePopover);
  const closeDisplayPopover = (): void => closePopoverMenu(btnDisplayMenu, displayPopover);
  const closeUfPopover = (): void => closePopoverMenu(btnScopeBr, ufPopover);

  const ensureUfPopoverBuilt = (): void => {
    if (!ufPopover || ufPopover.childElementCount > 0) return;
    const entries = Object.entries(BR_UF_NAMES).sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
    for (const [uf, nome] of entries) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "share-item uf-opt-btn";
      item.role = "menuitem";
      item.dataset.testid = `uf-opt-${uf}`;
      item.dataset.uf = uf;
      const code = document.createElement("strong");
      code.textContent = uf;
      const label = document.createElement("span");
      label.textContent = nome;
      item.append(code, label);
      item.addEventListener("click", () => {
        closeUfPopover();
        void loadScope(uf);
      });
      ufPopover.appendChild(item);
    }
  };

  btnScopeBr.addEventListener("click", (e) => {
    e.stopPropagation();
    closeSharePopover();
    closeDisplayPopover();
    if (activeScope === "BR" && ufPopover) {
      ensureUfPopoverBuilt();
      const willOpen = ufPopover.classList.contains("hidden");
      ufPopover.classList.toggle("hidden", !willOpen);
      btnScopeBr.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) {
        applyClampedPopoverPosition(btnScopeBr, ufPopover);
      }
      return;
    }
    closeUfPopover();
    activeArranjoSlug = null;
    activeBrMunCd = null;
    cityDrawer.classList.add("hidden");
    void loadScope("BR");
  });
  btnMode.addEventListener("click", toggleMode);
  btnBanners.addEventListener("click", () => {
    showBanners = !showBanners;
    btnBanners.textContent = showBanners ? "Cidades: ON" : "Cidades: OFF";
    redraw();
  });
  btnPoints.addEventListener("click", cyclePoints);
  btnReset.addEventListener("click", () => {
    const cam = computeContinentalCamera(grid);
    camera.x = cam.x;
    camera.y = cam.y;
    camera.zoom = cam.zoom;
    selectedIndex = null;
    closeCityView();
    redraw();
  });
  const bindMenuToggle = (btn: HTMLElement | null, pop: HTMLElement | null): void => {
    btn?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!pop) return;
      if (pop !== ufPopover) closeUfPopover();
      const isHidden = pop.classList.contains("hidden");
      pop.classList.toggle("hidden", !isHidden);
      btn.setAttribute("aria-expanded", String(isHidden));
      if (isHidden) {
        applyClampedPopoverPosition(btn, pop);
      }
    });
  };
  bindMenuToggle(btnShareMenu, sharePopover);
  bindMenuToggle(btnDisplayMenu, displayPopover);
  const closeLensPopover = (): void => {
    const pop = lensButtons.querySelector<HTMLElement>('[data-testid="lens-popover"]');
    const btn = lensButtons.querySelector<HTMLElement>('[data-testid="lens-more-btn"]');
    if (pop && !pop.classList.contains("hidden")) {
      pop.classList.add("hidden");
      btn?.setAttribute("aria-expanded", "false");
    }
  };
  document.addEventListener("click", (e) => {
    const target = e.target;
    if (!sharePopover.classList.contains("hidden")) {
      if (target instanceof Node && !sharePopover.contains(target) && target !== btnShareMenu) {
        closeSharePopover();
      }
    }
    if (displayPopover && !displayPopover.classList.contains("hidden")) {
      if (target instanceof Node && !displayPopover.contains(target) && target !== btnDisplayMenu) {
        closeDisplayPopover();
      }
    }
    if (ufPopover && !ufPopover.classList.contains("hidden")) {
      if (target instanceof Node && !ufPopover.contains(target) && target !== btnScopeBr) {
        closeUfPopover();
      }
    }
    if (target instanceof Node && !lensButtons.contains(target)) {
      closeLensPopover();
    }
  });

  const shareDefaultLabel = btnShare.textContent?.trim() || "Copiar link desta visão";
  let shareResetTimer: number | null = null;
  const setShareFeedback = (label: string): void => {
    if (shareResetTimer !== null) {
      window.clearTimeout(shareResetTimer);
    }
    btnShare.textContent = label;
    shareResetTimer = window.setTimeout(() => {
      btnShare.textContent = shareDefaultLabel;
      shareResetTimer = null;
    }, 1500);
  };
  btnShare.addEventListener("click", () => {
    syncUrl();
    const shareHref = window.location.href;
    if (!navigator.clipboard?.writeText) {
      setShareFeedback("Falha ao copiar");
      return;
    }
    void navigator.clipboard.writeText(shareHref).then(
      () => setShareFeedback("Link copiado!"),
      () => setShareFeedback("Falha ao copiar"),
    );
  });
  btnPng.addEventListener("click", () => {
    closeSharePopover();
    const legendStops =
      activeLensMeta.id === TERRAIN_LENS_META.id
        ? BIOME_ORDER.map((b) => ({ label: BIOME_STYLES[b].label, color: BIOME_STYLES[b].base }))
        : buildLegendBuckets(activeLensData, activeLensMeta.palette, mode);
    const directionLabel = getLensDirection(activeLensMeta.id, activeLensMeta.kind).label;
    const turnoAno =
      activeTurno === "2010" &&
      (activeLensMeta.id === "populacao" || activeLensMeta.id === "cidadaos")
        ? 2010
        : activeLensMeta.ano_ref;
    const outCanvas = composeSocialPng(canvas, {
      scopeLabel: brandSubtitle.textContent ?? grid.uf,
      lensCivName: activeLensMeta.civ_name,
      lensBrName: activeLensMeta.br_name,
      sourceLabel: activeLensMeta.source_label,
      anoRef: turnoAno,
      legendStops,
      directionLabel,
    });
    const link = document.createElement("a");
    const safeUf = grid.uf.toLowerCase().replace(/[^a-z0-9_-]/g, "") || "mapa";
    const safeLens = activeLensMeta.id.toLowerCase().replace(/[^a-z0-9_-]/g, "") || "lente";
    link.download = `civ-brasil-${safeUf}-${safeLens}${activeTurno === "2010" ? "-2010" : ""}.png`;
    link.href = outCanvas.toDataURL("image/png");
    link.click();
  });

  turnSlider?.addEventListener("input", () => {
    activeTurno = turnSlider.value === "0" ? "2010" : "2022";
    if (turnLabel) turnLabel.textContent = activeTurno;
    if (activeLensMeta) void loadLens(activeLensMeta.id);
  });

  const RECENT_SEARCHES_KEY = "civbr_recent_searches";
  const loadRecentSearches = (): { cd_mun: string; nome: string; uf: string }[] => {
    try {
      const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (x): x is { cd_mun: string; nome: string; uf: string } =>
          typeof x === "object" &&
          x !== null &&
          typeof (x as Record<string, unknown>).cd_mun === "string" &&
          typeof (x as Record<string, unknown>).nome === "string" &&
          typeof (x as Record<string, unknown>).uf === "string",
      );
    } catch {
      return [];
    }
  };
  const saveRecentSearch = (row: { cd_mun: string; nome: string; uf: string }): void => {
    try {
      const prev = loadRecentSearches().filter((r) => r.cd_mun !== row.cd_mun);
      window.localStorage.setItem(
        RECENT_SEARCHES_KEY,
        JSON.stringify([{ cd_mun: row.cd_mun, nome: row.nome, uf: row.uf }, ...prev].slice(0, 5)),
      );
    } catch {
      // ignore storage errors
    }
  };

  let activeSearchIdx = -1;
  const renderSearchList = (query: string): void => {
    activeSearchIdx = -1;
    if (query.trim().length > 0) {
      const targetQuery = query;
      void ensureBrExplorerLoaded().then((loaded) => {
        if (searchInput.value !== targetQuery) return;
        const allMatches = loaded.explorer ? searchBrExplorer(loaded.explorer, targetQuery, 40) : [];
        const prioritized =
          activeScope !== "BR"
            ? [
                ...allMatches.filter((r) => r.uf === activeScope),
                ...allMatches.filter((r) => r.uf !== activeScope),
              ].slice(0, 25)
            : allMatches.slice(0, 25);

        searchResults.replaceChildren();
        const ufMatches = searchUfs(targetQuery);
        for (const ufm of ufMatches) {
          const li = document.createElement("li");
          li.className = "search-result-item";
          li.dataset.testid = `search-uf-${ufm.uf}`;
          li.tabIndex = 0;
          const nameSpan = document.createElement("span");
          nameSpan.textContent = `${ufm.name} (${ufm.uf})`;
          const tagSpan = document.createElement("span");
          tagSpan.textContent = "Estado (UF)";
          li.append(nameSpan, tagSpan);
          const selectUf = (): void => {
            closeSearch();
            void loadScope(ufm.uf, activeLensMeta?.id ?? null);
          };
          li.addEventListener("click", selectUf);
          li.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") selectUf();
          });
          searchResults.appendChild(li);
        }
        if (prioritized.length === 0 && ufMatches.length === 0) {
          const empty = document.createElement("li");
          empty.className = "search-result-item";
          empty.textContent = "Nenhum município encontrado.";
          searchResults.appendChild(empty);
          return;
        }
        for (const row of prioritized) {
          const li = document.createElement("li");
          li.className = "search-result-item";
          li.tabIndex = 0;
          const nameSpan = document.createElement("span");
          nameSpan.textContent = `${row.nome} (${row.uf ?? ""})`;
          const popSpan = document.createElement("span");
          popSpan.textContent = `${Math.round(row.pop).toLocaleString("pt-BR")} hab.`;
          li.append(nameSpan, popSpan);
          const selectBrMatch = (): void => {
            searchModal.classList.add("hidden");
            const targetUf = row.uf;
            if (!targetUf || !(targetUf in BR_UF_NAMES)) return;
            saveRecentSearch({ cd_mun: row.cd_mun, nome: row.nome, uf: targetUf });
            const openSelected = (): void => {
              const cIdx = syncSelectedHex(row.cd_mun);
              if (cIdx < 0 && row.hex_idx >= 0) selectedIndex = row.hex_idx;
              camera.x = cIdx >= 0 ? (grid.cx[cIdx] ?? row.x) : row.x;
              camera.y = cIdx >= 0 ? (grid.cy[cIdx] ?? row.y) : row.y;
              camera.zoom = 2.8;
              if (row.uf === "SP") {
                const profile =
                  cityByCd.get(row.cd_mun) ?? cityByNormName.get(normalizeSearchText(row.nome));
                if (profile) openCityView(profile);
                else openBrMunView(row);
              } else {
                openBrMunView(row);
              }
              redraw();
            };
            if (activeScope === targetUf) {
              openSelected();
            } else {
              void loadScope(targetUf, activeLensMeta?.id ?? null).then(openSelected);
            }
          };
          li.addEventListener("click", selectBrMatch);
          li.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") selectBrMatch();
          });
          searchResults.appendChild(li);
        }
      });
      return;
    }

    searchResults.replaceChildren();
    const recents = loadRecentSearches();
    if (recents.length > 0) {
      const recHeader = document.createElement("li");
      recHeader.className = "search-section-label";
      recHeader.textContent = "Buscas recentes";
      searchResults.appendChild(recHeader);
      for (const rec of recents) {
        const li = document.createElement("li");
        li.className = "search-result-item";
        li.dataset.testid = "recent-search-item";
        li.tabIndex = 0;
        const nameSpan = document.createElement("span");
        nameSpan.textContent = `${rec.nome} (${rec.uf})`;
        const tagSpan = document.createElement("span");
        tagSpan.textContent = "Recente";
        li.append(nameSpan, tagSpan);
        const jumpRecent = (): void => {
          searchModal.classList.add("hidden");
          void ensureBrExplorerLoaded().then((loaded) => {
            const row = loaded.explorer?.municipios.find((m) => m.cd_mun === rec.cd_mun);
            if (!row) return;
            const runOpen = (): void => {
              const cIdx = syncSelectedHex(row.cd_mun);
              camera.x = cIdx >= 0 ? (grid.cx[cIdx] ?? row.x) : row.x;
              camera.y = cIdx >= 0 ? (grid.cy[cIdx] ?? row.y) : row.y;
              camera.zoom = 2.8;
              if (rec.uf === "SP") {
                const profile = cityByCd.get(row.cd_mun);
                if (profile) openCityView(profile);
                else openBrMunView(row);
              } else {
                openBrMunView(row);
              }
              redraw();
            };
            if (activeScope === rec.uf) runOpen();
            else void loadScope(rec.uf, activeLensMeta?.id ?? null).then(runOpen);
          });
        };
        li.addEventListener("click", jumpRecent);
        li.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") jumpRecent();
        });
        searchResults.appendChild(li);
      }
    }

    if (recents.length === 0) {
      const hint = document.createElement("li");
      hint.className = "search-result-item";
      hint.textContent = "Digite o nome de qualquer município do Brasil…";
      searchResults.appendChild(hint);
    }
  };

  const closeSearch = (): void => {
    hideModal(searchModal);
  };

  const openSearch = (): void => {
    showModal(searchModal);
    searchInput.value = "";
    renderSearchList("");
    searchInput.focus();
  };

  const closeExplorer = (): void => {
    hideModal(explorerModal);
  };

  const openExplorer = async (): Promise<void> => {
    const scopeKey = activeScope === "SP" ? "SP" : "BR";
    let targetDataset: ExplorerDataset | null = null;
    if (scopeKey === "SP") {
      targetDataset = explorerData;
    } else {
      await ensureBrExplorerLoaded();
      targetDataset = brExplorerData;
    }
    if (!targetDataset) return;

    if (mountedExplorerScope !== scopeKey) {
      mountExplorer(
        explorerModal,
        targetDataset,
        (row) => {
          closeExplorer();
          if (scopeKey === "SP") {
            const cIdx = syncSelectedHex(row.cd_mun);
            if (cIdx < 0 && row.hex_idx >= 0) selectedIndex = row.hex_idx;
            camera.x = cIdx >= 0 ? (grid.cx[cIdx] ?? row.x) : row.x;
            camera.y = cIdx >= 0 ? (grid.cy[cIdx] ?? row.y) : row.y;
            camera.zoom = 2.8;
            const profile =
              cityByCd.get(row.cd_mun) ?? cityByNormName.get(normalizeSearchText(row.nome));
            if (profile) {
              openCityView(profile);
            } else {
              openBrMunView(row);
            }
            redraw();
          } else if (row.uf && row.uf in BR_UF_NAMES) {
            void loadScope(row.uf, activeLensMeta?.id ?? null).then(() => {
              const cIdx = syncSelectedHex(row.cd_mun);
              if (cIdx < 0 && row.hex_idx >= 0) selectedIndex = row.hex_idx;
              camera.x = cIdx >= 0 ? (grid.cx[cIdx] ?? row.x) : row.x;
              camera.y = cIdx >= 0 ? (grid.cy[cIdx] ?? row.y) : row.y;
              camera.zoom = 2.8;
              if (row.uf === "SP") {
                const profile =
                  cityByCd.get(row.cd_mun) ?? cityByNormName.get(normalizeSearchText(row.nome));
                if (profile) openCityView(profile);
                else openBrMunView(row);
              } else {
                openBrMunView(row);
              }
              redraw();
            });
          }
        },
        closeExplorer,
        (arranjoNome) => {
          const found = arranjosData?.arranjos.find((a) => a.nome === arranjoNome);
          if (found) {
            closeExplorer();
            openArranjoView(found);
          }
        },
      );
      mountedExplorerScope = scopeKey;
    }
    showModal(explorerModal);
  };

  const closeAlmanac = (): void => {
    hideModal(almanacModal);
  };

  const ensureSourcesLoaded = async (): Promise<SourcesCatalog | null> => {
    if (sourcesCatalog) return sourcesCatalog;
    const raw = await fetchJson(SOURCES_BR_URL)
      .catch(() => fetchJson(SOURCES_URL))
      .catch(() => null);
    sourcesCatalog = tryParseOptional(raw, parseSourcesCatalog);
    return sourcesCatalog;
  };

  const ensureBrOverviewForAlmanac = async (): Promise<void> => {
    if (brOverview) return;
    const idx = await ensureBrLensIndexLoaded();
    const rawBr = await fetchJson(BR_OVERVIEW_URL).catch(() => null);
    if (rawBr) {
      brOverview = tryParseOptional(rawBr, (r) => parseBrOverview(r, idx.lenses));
    }
  };

  const openAlmanac = async (initialTab: AlmanacTab = "sobre"): Promise<void> => {
    const [catalog] = await Promise.all([ensureSourcesLoaded(), ensureBrOverviewForAlmanac()]);
    renderAlmanac(almanacModal, grid, catalog, closeAlmanac, {
      initialTab,
      activeLensId: activeLensMeta.id,
      lenses: lensIndex.lenses,
      ufs: brOverview?.ufs,
      onSelectUf: (ufTarget) => {
        void loadScope(ufTarget, activeLensMeta?.id ?? null);
      },
    });
    showModal(almanacModal);
  };

  btnAlmanac.addEventListener("click", () => {
    void openAlmanac("sobre");
  });
  almanacModal.addEventListener("click", (e) => {
    if (e.target === almanacModal) closeAlmanac();
  });

  btnExplorer.addEventListener("click", () => {
    void openExplorer();
  });
  explorerModal.addEventListener("click", (e) => {
    if (e.target === explorerModal) closeExplorer();
  });

  const closeAdvisors = (): void => {
    hideModal(advisorsModal);
  };
  const openAdvisors = async (): Promise<void> => {
    let targetRows: readonly ExplorerRow[] = [];
    if (activeScope === "SP" && explorerData) {
      targetRows = explorerData.municipios;
    } else {
      const loaded = await ensureBrExplorerLoaded();
      const allRows = loaded.explorer?.municipios ?? [];
      targetRows =
        activeScope === "BR" ? allRows : allRows.filter((r) => r.uf === activeScope);
    }
    const scopeLabel =
      activeScope === "BR" ? "Brasil (27 UFs)" : (BR_UF_NAMES[activeScope] ?? activeScope);
    renderGlobalAdvisors(
      advisorsModal,
      scopeLabel,
      targetRows,
      (row) => {
        if (activeScope === "SP") {
          const cIdx = syncSelectedHex(row.cd_mun);
          if (cIdx < 0 && row.hex_idx >= 0) selectedIndex = row.hex_idx;
          camera.x = cIdx >= 0 ? (grid.cx[cIdx] ?? row.x) : row.x;
          camera.y = cIdx >= 0 ? (grid.cy[cIdx] ?? row.y) : row.y;
          camera.zoom = 2.8;
          const profile =
            cityByCd.get(row.cd_mun) ?? cityByNormName.get(normalizeSearchText(row.nome));
          if (profile) openCityView(profile);
          else openBrMunView(row);
          redraw();
        } else if (activeScope === "BR" && row.uf && row.uf in BR_UF_NAMES) {
          void loadScope(row.uf, activeLensMeta?.id ?? null).then(() => {
            openBrMunView(row);
          });
        } else {
          void inspectBrMun(activeScope, [row.nome], row.cd_mun);
        }
      },
      closeAdvisors,
    );
    showModal(advisorsModal);
  };

  btnAdvisors.addEventListener("click", () => {
    void openAdvisors();
  });
  advisorsModal.addEventListener("click", (e) => {
    if (e.target === advisorsModal) closeAdvisors();
  });

  function closeCompare(): void {
    if (!compareModal) return;
    hideModal(compareModal);
    activeCompareIds = null;
    syncUrl();
  }
  async function openCompare(
    initialMode: "mun" | "uf" = "mun",
    initialA?: string,
    initialB?: string,
  ): Promise<void> {
    if (!compareModal) return;
    const [loaded] = await Promise.all([
      ensureBrExplorerLoaded(),
      ensureBrOverviewForAlmanac(),
    ]);
    const municipios = loaded.explorer?.municipios ?? explorerData?.municipios ?? [];
    const ufs = brOverview?.ufs ?? [];
    renderCompareModal(compareModal, {
      mode: initialMode,
      municipios,
      ufs,
      initialA,
      initialB,
      onStateChange: (pair) => {
        activeCompareIds = pair;
        syncUrl();
      },
      onClose: closeCompare,
    });
    showModal(compareModal);
  }
  btnCompare.addEventListener("click", () => {
    const prefill = activeCityCd ?? activeBrMunCd ?? undefined;
    void openCompare(activeScope === "BR" && !prefill ? "uf" : "mun", prefill);
  });
  compareModal.addEventListener("click", (e) => {
    if (e.target === compareModal) closeCompare();
  });
  if (initialUrlState.compareIds) {
    const [idA, idB] = initialUrlState.compareIds;
    const cmpMode = /^\d{7}$/.test(idA) ? "mun" : "uf";
    void openCompare(cmpMode, idA, idB);
  }

  let activeTourIdx = 0;
  const closeTour = (): void => {
    tourCard.classList.add("hidden");
  };
  const applyTourStep = async (idx: number): Promise<void> => {
    activeTourIdx = Math.max(0, Math.min(BRASIL_TOURS.length - 1, idx));
    const tour = BRASIL_TOURS[activeTourIdx];
    if (!tour) return;
    renderTourCard(
      tourCard,
      BRASIL_TOURS,
      activeTourIdx,
      (nextIdx) => void applyTourStep(nextIdx),
      closeTour,
    );
    tourCard.classList.remove("hidden");
    camera.x = tour.camX;
    camera.y = tour.camY;
    camera.zoom = tour.camZ;
    if (activeScope !== tour.uf) {
      await loadScope(tour.uf, tour.lensId, false);
    } else if (activeLensMeta.id !== tour.lensId) {
      await loadLens(tour.lensId);
    } else {
      syncUrl();
      redraw();
    }
  };
  btnTours.addEventListener("click", () => {
    if (tourCard.classList.contains("hidden")) {
      void applyTourStep(activeTourIdx);
    } else {
      closeTour();
    }
  });

  const closeFeedback = (): void => {
    hideModal(feedbackModal);
  };
  const openFeedback = (): void => {
    const scopeText =
      activeScope === "BR" ? "Brasil (27 UFs)" : `${activeScope} (${BR_UF_NAMES[activeScope] ?? activeScope})`;
    const lensText = activeLensMeta ? `${activeLensMeta.civ_name} (${activeLensMeta.id})` : "nenhuma";
    const ctx = `Escopo: ${scopeText} · Lente: ${lensText}`;
    renderFeedbackModal(feedbackModal, ctx, closeFeedback);
    showModal(feedbackModal);
  };
  btnFeedback.addEventListener("click", openFeedback);
  feedbackModal.addEventListener("click", (e) => {
    if (e.target === feedbackModal) closeFeedback();
  });

  const jumpToExplorerRow = (row: ExplorerRow): void => {
    const targetUf = (row.uf ?? "BR").toUpperCase();
    const openFound = (): void => {
      const cIdx = syncSelectedHex(row.cd_mun);
      camera.x = cIdx >= 0 ? (grid.cx[cIdx] ?? row.x) : row.x;
      camera.y = cIdx >= 0 ? (grid.cy[cIdx] ?? row.y) : row.y;
      camera.zoom = 2.8;
      if (targetUf === "SP") {
        const profile = cityByCd.get(row.cd_mun);
        if (profile) openCityView(profile);
        else openBrMunView(row);
      } else {
        openBrMunView(row);
      }
      redraw();
    };
    if (activeScope === targetUf) openFound();
    else void loadScope(targetUf, activeLensMeta?.id ?? null).then(openFound);
  };

  btnHomeCity.addEventListener("click", () => {
    const home = loadHomeCity();
    if (!home) return;
    void ensureBrExplorerLoaded().then((loaded) => {
      const row = loaded.explorer?.municipios.find((m) => m.cd_mun === home.cd_mun);
      if (row) jumpToExplorerRow(row);
    });
  });

  const closeDaily = (): void => {
    hideModal(dailyModal);
  };
  btnDaily.addEventListener("click", () => {
    document.getElementById("welcome-card")?.classList.add("hidden");
    void ensureBrExplorerLoaded().then((loaded) => {
      const rows = loaded.explorer?.municipios ?? explorerData?.municipios ?? [];
      renderDailyChallengeModal(dailyModal, rows, jumpToExplorerRow, closeDaily);
      showModal(dailyModal);
    });
  });
  dailyModal.addEventListener("click", (e) => {
    if (e.target === dailyModal) closeDaily();
  });

  const closeHelp = (): void => {
    hideModal(helpModal);
  };
  const openHelp = (): void => {
    renderHelpModal(helpModal, closeHelp);
    showModal(helpModal);
  };
  btnHelp.addEventListener("click", openHelp);
  helpModal.addEventListener("click", (e) => {
    if (e.target === helpModal) closeHelp();
  });

  btnSearch.addEventListener("click", openSearch);
  btnCloseSearch.addEventListener("click", closeSearch);
  searchModal.addEventListener("click", (e) => {
    if (e.target === searchModal) closeSearch();
  });
  searchInput.addEventListener("input", () => renderSearchList(searchInput.value));
  searchInput.addEventListener("keydown", (e) => {
    const items = Array.from(
      searchResults.querySelectorAll<HTMLLIElement>('.search-result-item[tabindex="0"]'),
    );
    if (items.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      activeSearchIdx = (activeSearchIdx + 1) % items.length;
      items.forEach((el, idx) => el.classList.toggle("active", idx === activeSearchIdx));
      items[activeSearchIdx]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      activeSearchIdx = activeSearchIdx <= 0 ? items.length - 1 : activeSearchIdx - 1;
      items.forEach((el, idx) => el.classList.toggle("active", idx === activeSearchIdx));
      items[activeSearchIdx]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = items[activeSearchIdx >= 0 ? activeSearchIdx : 0];
      target?.click();
    }
  });

  window.addEventListener("keydown", (e) => {
    const target = e.target;
    const isInput =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement;
    if (isInput) {
      if (e.key === "Escape") {
        closeSearch();
        closeExplorer();
        closeAlmanac();
        closeAdvisors();
        closeCompare();
        closeFeedback();
        closeDaily();
        closeHelp();
      }
      return;
    }
    const lower = e.key.toLowerCase();
    const panStep = 45 / camera.zoom;

    if (e.key === "?" || (e.shiftKey && e.key === "/")) {
      e.preventDefault();
      if (helpModal.classList.contains("hidden")) openHelp();
      else closeHelp();
    } else if (e.key === "/" || ((e.ctrlKey || e.metaKey) && lower === "k")) {
      e.preventDefault();
      openSearch();
    } else if (lower === "e") {
      e.preventDefault();
      void openExplorer();
    } else if (lower === "m") {
      toggleMode();
    } else if (lower === "r") {
      cyclePoints();
    } else if (lower === "l") {
      const idx = lensIndex.lenses.findIndex((l) => l.id === activeLensMeta.id);
      const step = e.shiftKey ? -1 : 1;
      const next = lensIndex.lenses[(idx + step + lensIndex.lenses.length) % lensIndex.lenses.length];
      if (next) void loadLens(next.id);
    } else if (e.key === "ArrowUp" || lower === "w") {
      e.preventDefault();
      camera.y -= panStep;
      syncUrl();
      redraw();
    } else if (e.key === "ArrowDown" || lower === "s") {
      e.preventDefault();
      camera.y += panStep;
      syncUrl();
      redraw();
    } else if (e.key === "ArrowLeft" || lower === "a") {
      e.preventDefault();
      camera.x -= panStep;
      syncUrl();
      redraw();
    } else if (e.key === "ArrowRight" || lower === "d") {
      e.preventDefault();
      camera.x += panStep;
      syncUrl();
      redraw();
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      camera.zoom = Math.max(0.75, Math.min(7.0, camera.zoom * 1.25));
      syncUrl();
      redraw();
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      camera.zoom = Math.max(0.75, Math.min(7.0, camera.zoom / 1.25));
      syncUrl();
      redraw();
    } else if (e.key === "Escape") {
      const lensPop = lensButtons.querySelector<HTMLElement>('[data-testid="lens-popover"]');
      if (lensPop && !lensPop.classList.contains("hidden")) {
        closeLensPopover();
      } else if (ufPopover && !ufPopover.classList.contains("hidden")) {
        closeUfPopover();
      } else if (!sharePopover.classList.contains("hidden")) {
        closeSharePopover();
      } else if (displayPopover && !displayPopover.classList.contains("hidden")) {
        closeDisplayPopover();
      } else if (!feedbackModal.classList.contains("hidden")) {
        closeFeedback();
      } else if (!dailyModal.classList.contains("hidden")) {
        closeDaily();
      } else if (!helpModal.classList.contains("hidden")) {
        closeHelp();
      } else if (!compareModal.classList.contains("hidden")) {
        closeCompare();
      } else if (!advisorsModal.classList.contains("hidden")) {
        closeAdvisors();
      } else if (!almanacModal.classList.contains("hidden")) {
        closeAlmanac();
      } else if (!explorerModal.classList.contains("hidden")) {
        closeExplorer();
      } else if (!searchModal.classList.contains("hidden")) {
        closeSearch();
      } else if (!tourCard.classList.contains("hidden")) {
        closeTour();
      } else if (!cityDrawer.classList.contains("hidden")) {
        closeCityView();
      } else if (lockedBucket !== null) {
        lockedBucket = null;
        filterBucket = null;
        syncLegend();
        redraw();
      } else {
        closeCityView();
      }
    }
  });

  window.addEventListener("resize", () => {
    renderer.resize();
    redraw();
  });
}

void bootstrap();
