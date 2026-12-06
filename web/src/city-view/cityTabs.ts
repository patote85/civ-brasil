export type CityTabId = "resumo" | "all" | "econ" | "social" | "civic";

export interface CityTabSpec {
  readonly id: CityTabId;
  readonly label: string;
}

const CITY_TABS: readonly CityTabSpec[] = [
  { id: "resumo", label: "Resumo" },
  { id: "all", label: "Tudo" },
  { id: "econ", label: "Economia" },
  { id: "social", label: "Social & Infra" },
  { id: "civic", label: "Eleições & Civ" },
];

export function attachCityTabs(
  container: HTMLElement,
  insertAfterEl: Element | null,
  activeTab: CityTabId = "all",
): void {
  const sections = Array.from(container.querySelectorAll<HTMLElement>(".city-section"));
  if (sections.length === 0) return;

  const bar = document.createElement("div");
  bar.className = "city-tabs-bar";
  bar.role = "tablist";
  bar.dataset.testid = "city-tabs-bar";

  const applyTab = (tabId: CityTabId): void => {
    for (const btn of bar.querySelectorAll<HTMLButtonElement>(".city-tab-btn")) {
      const isSelected = btn.dataset.tabId === tabId;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-selected", String(isSelected));
    }
    const currentSections = Array.from(container.querySelectorAll<HTMLElement>(".city-section"));
    const hasResumo = currentSections.some((s) => s.dataset.cityTab === "resumo");
    currentSections.forEach((sec, idx) => {
      const secTab = (sec.dataset.cityTab as CityTabId | undefined) ?? "all";
      const show =
        tabId === "all" ||
        (tabId === "resumo"
          ? secTab === "resumo" ||
            (!hasResumo && idx === 0) ||
            sec.querySelector('[data-testid="conselheiros-list"]') !== null
          : secTab === tabId);
      sec.classList.toggle("hidden", !show);
    });
  };

  for (const tab of CITY_TABS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "tab";
    btn.className = "city-tab-btn";
    btn.dataset.tabId = tab.id;
    btn.dataset.testid = `city-tab-${tab.id}`;
    btn.textContent = tab.label;
    btn.addEventListener("click", () => applyTab(tab.id));
    bar.appendChild(btn);
  }

  if (insertAfterEl && insertAfterEl.parentNode === container) {
    insertAfterEl.after(bar);
  } else {
    container.prepend(bar);
  }
  applyTab(activeTab);
}
