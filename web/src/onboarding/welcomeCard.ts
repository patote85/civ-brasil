export const WELCOME_STORAGE_KEY = "civbr_welcomed";

export function shouldShowWelcome(
  search: string,
  storage: Pick<Storage, "getItem"> | null | undefined,
): boolean {
  const params = new URLSearchParams(search);
  if (params.has("cidade") || params.has("comparar") || params.has("arranjo")) {
    return false;
  }
  try {
    return storage?.getItem(WELCOME_STORAGE_KEY) !== "1";
  } catch {
    return true;
  }
}

export function markWelcomeDismissed(
  storage: Pick<Storage, "setItem"> | null | undefined,
): void {
  try {
    storage?.setItem(WELCOME_STORAGE_KEY, "1");
  } catch {
    // ignore storage quota errors
  }
}

export interface WelcomeCardCallbacks {
  readonly onExploreLenses: () => void;
  readonly onOpenSearch: () => void;
  readonly onOpenTours: () => void;
  readonly onDismiss: () => void;
}

export function renderWelcomeCard(
  container: HTMLElement,
  callbacks: WelcomeCardCallbacks,
): void {
  container.replaceChildren();

  const header = document.createElement("div");
  header.className = "welcome-header";
  const title = document.createElement("h2");
  title.className = "welcome-title";
  title.textContent = "Explore o Brasil em hexágonos";
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "welcome-close";
  closeBtn.ariaLabel = "Fechar boas-vindas";
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", callbacks.onDismiss);
  header.append(title, closeBtn);

  const steps = document.createElement("ul");
  steps.className = "welcome-steps";
  const items: readonly [string, string][] = [
    ["Escolha uma lente", "PIB, Saúde, Educação, Terreno, Queimadas e mais."],
    ["Busque sua cidade", "Pesquise entre todos os 5.570 municípios do país."],
    ["Clique em um hexágono", "Cada célula mostra indicadores oficiais e eleições."],
  ];
  for (const [lead, desc] of items) {
    const li = document.createElement("li");
    const b = document.createElement("strong");
    b.textContent = lead;
    const span = document.createElement("span");
    span.textContent = desc;
    li.append(b, span);
    steps.appendChild(li);
  }

  const actions = document.createElement("div");
  actions.className = "welcome-actions";

  const btnStart = document.createElement("button");
  btnStart.type = "button";
  btnStart.id = "btn-welcome-dismiss";
  btnStart.className = "action-btn feedback-submit-btn";
  btnStart.textContent = "Começar";
  btnStart.addEventListener("click", callbacks.onDismiss);

  const secondary = document.createElement("div");
  secondary.className = "welcome-secondary-actions";

  const makeLinkBtn = (label: string, onClick: () => void): HTMLButtonElement => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "welcome-secondary-link";
    b.textContent = label;
    b.addEventListener("click", () => {
      callbacks.onDismiss();
      onClick();
    });
    return b;
  };

  secondary.append(
    makeLinkBtn("Buscar cidade", callbacks.onOpenSearch),
    makeLinkBtn("Lentes", callbacks.onExploreLenses),
    makeLinkBtn("Histórias", callbacks.onOpenTours),
  );

  actions.append(btnStart, secondary);
  container.append(header, steps, actions);
}
