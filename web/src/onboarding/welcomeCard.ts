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
  const title = document.createElement("strong");
  title.className = "welcome-title";
  title.textContent = "Bem-vindo ao civ-brasil";
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "welcome-close";
  closeBtn.ariaLabel = "Fechar boas-vindas";
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", callbacks.onDismiss);
  header.append(title, closeBtn);

  const steps = document.createElement("ol");
  steps.className = "welcome-steps";
  const items: readonly [string, string][] = [
    ["1. Escolha uma lente", "PIB, Saúde, Educação, Terreno, Queimadas e mais."],
    ["2. Busque sua cidade", "Pesquise entre todos os 5.570 municípios do país."],
    ["3. Clique em um hexágono", "1 Hex = 1 Município com dados oficiais e TSE."],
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

  const btnSearch = document.createElement("button");
  btnSearch.type = "button";
  btnSearch.className = "action-btn";
  btnSearch.textContent = "Buscar cidade";
  btnSearch.addEventListener("click", () => {
    callbacks.onDismiss();
    callbacks.onOpenSearch();
  });

  const btnTours = document.createElement("button");
  btnTours.type = "button";
  btnTours.className = "action-btn";
  btnTours.textContent = "Histórias";
  btnTours.addEventListener("click", () => {
    callbacks.onDismiss();
    callbacks.onOpenTours();
  });

  const btnLenses = document.createElement("button");
  btnLenses.type = "button";
  btnLenses.className = "action-btn";
  btnLenses.textContent = "Lentes";
  btnLenses.addEventListener("click", () => {
    callbacks.onDismiss();
    callbacks.onExploreLenses();
  });

  const btnStart = document.createElement("button");
  btnStart.type = "button";
  btnStart.id = "btn-welcome-dismiss";
  btnStart.className = "action-btn feedback-submit-btn";
  btnStart.textContent = "Começar";
  btnStart.addEventListener("click", callbacks.onDismiss);

  actions.append(btnSearch, btnLenses, btnTours, btnStart);
  container.append(header, steps, actions);
}
