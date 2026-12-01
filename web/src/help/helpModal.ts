import { escapeHtml } from "../ui";

export interface CamCoords {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
}

export function computePinchZoom(
  initialDistance: number,
  currentDistance: number,
  initialZoom: number,
  minZoom = 0.75,
  maxZoom = 7.0,
): number {
  if (!Number.isFinite(initialDistance) || initialDistance <= 0) {
    return initialZoom;
  }
  if (!Number.isFinite(currentDistance) || currentDistance <= 0) {
    return initialZoom;
  }
  const scaled = initialZoom * (currentDistance / initialDistance);
  return Math.max(minZoom, Math.min(maxZoom, scaled));
}

export function zoomAtPoint(
  camera: CamCoords,
  worldX: number,
  worldY: number,
  nextZoom: number,
  minZoom = 0.75,
  maxZoom = 7.0,
): CamCoords {
  const clampedZoom = Math.max(minZoom, Math.min(maxZoom, nextZoom));
  const ratio = camera.zoom / clampedZoom;
  return {
    x: worldX - (worldX - camera.x) * ratio,
    y: worldY - (worldY - camera.y) * ratio,
    zoom: clampedZoom,
  };
}

interface ControlRow {
  readonly keys: readonly string[];
  readonly desc: string;
}

const CONTROL_SECTIONS: readonly { readonly title: string; readonly rows: readonly ControlRow[] }[] = [
  {
    title: "Mover",
    rows: [
      { keys: ["Arrastar", "WASD", "←↑→↓"], desc: "Mover o mapa (pan)" },
      { keys: ["Scroll", "+", "–"], desc: "Aproximar e afastar o zoom" },
      { keys: ["Duplo clique"], desc: "Aproximar no ponto clicado" },
      { keys: ["2 dedos"], desc: "Pinça para zoom e arraste (touch)" },
      { keys: ["Minimapa"], desc: "Clicar ou arrastar para saltar" },
    ],
  },
  {
    title: "Explorar",
    rows: [
      { keys: ["Clique no hex/cidade"], desc: "Abrir City View ou entrar na UF" },
      { keys: ["/", "Ctrl+K"], desc: "Buscar municípios no escopo ativo" },
      { keys: ["L", "Shift+L"], desc: "Próxima / anterior lente" },
      { keys: ["Legenda"], desc: "Passar o mouse para isolar uma faixa" },
      { keys: ["R"], desc: "Mostrar ou ocultar recursos e infraestrutura" },
      { keys: ["M"], desc: "Alternar modo visual Civ 4X ↔ Atlas" },
    ],
  },
  {
    title: "Painéis",
    rows: [
      { keys: ["?"], desc: "Abrir esta ajuda e lista de controles" },
      { keys: ["Almanaque"], desc: "Metodologia, rendimentos, biomas, UFs e fontes" },
      { keys: ["Conselheiros"], desc: "Diagnóstico estratégico e prioridades do território" },
      { keys: ["E"], desc: "Abrir Explorer tabular e gráfico de dispersão" },
      { keys: ["Esc"], desc: "Fechar ajuda, busca, Almanaque, Explorer ou City View" },
    ],
  },
];

export function renderHelpModal(container: HTMLElement, onClose: () => void): void {
  const sectionsHtml = CONTROL_SECTIONS.map((sec) => {
    const rowsHtml = sec.rows
      .map((row) => {
        const keysHtml = row.keys.map((k) => `<kbd>${escapeHtml(k)}</kbd>`).join(" ");
        return `
          <div class="help-row">
            <span class="help-keys">${keysHtml}</span>
            <span class="help-desc">${escapeHtml(row.desc)}</span>
          </div>`;
      })
      .join("");
    return `
      <section class="help-section">
        <h3>${escapeHtml(sec.title)}</h3>
        <div class="help-rows">${rowsHtml}</div>
      </section>`;
  }).join("");

  container.innerHTML = `
    <div class="help-card">
      <div class="explorer-header">
        <div>
          <h2>Controles & Atalhos · civ-brasil</h2>
          <span class="explorer-count">O Brasil em linguagem de estratégia 4X com dados públicos oficiais</span>
        </div>
        <button type="button" class="action-btn" data-testid="help-close" id="btn-close-help">Fechar (Esc)</button>
      </div>

      <div class="help-grid">${sectionsHtml}</div>

      <p class="almanac-note">
        Todos os números vêm de bases públicas oficiais (IBGE, RAIS, INEP, CNES, TSE, MapBiomas, ANEEL, ANTAQ) processadas por scripts determinísticos.
        O link na barra de endereços sempre reabre exatamente esta visão.
        Código-fonte e contratos de dados:
        <a class="almanac-link" href="https://github.com/patote85/civ-brasil" target="_blank" rel="noopener noreferrer">github.com/patote85/civ-brasil</a>.
      </p>
    </div>
  `;

  container.querySelector("#btn-close-help")?.addEventListener("click", onClose);
}
