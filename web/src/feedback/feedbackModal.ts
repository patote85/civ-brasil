export const FEEDBACK_TARGET_EMAIL = "patote+civBrasil@mail.grok.com";

export interface FeedbackSubmission {
  readonly name: string;
  readonly email: string;
  readonly rating: number;
  readonly category: string;
  readonly message: string;
  readonly context: string;
}

export interface FeedbackValidationResult {
  readonly ok: boolean;
  readonly error?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STORAGE_KEY = "civbr_feedback_identity_v1";

export function validateFeedback(input: FeedbackSubmission): FeedbackValidationResult {
  if (input.name.trim().length < 2) {
    return { ok: false, error: "Informe seu nome (mínimo 2 caracteres)." };
  }
  if (!EMAIL_RE.test(input.email.trim())) {
    return { ok: false, error: "Informe um e-mail válido para identificação." };
  }
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    return { ok: false, error: "Selecione uma avaliação de 1 a 5 estrelas." };
  }
  if (input.message.trim().length < 5) {
    return { ok: false, error: "Escreva sua sugestão ou avaliação (mínimo 5 caracteres)." };
  }
  return { ok: true };
}

export function buildFeedbackMailtoUrl(input: FeedbackSubmission): string {
  const subject = `[civ-brasil] ${input.category} (${input.rating}/5★) — ${input.name.trim()}`;
  const bodyLines = [
    "Avaliação / Sugestão — civ-brasil",
    "",
    `Nome: ${input.name.trim()}`,
    `E-mail: ${input.email.trim()}`,
    `Avaliação: ${input.rating}/5 estrelas`,
    `Categoria: ${input.category}`,
    input.context ? `Contexto: ${input.context}` : "",
    "",
    "Mensagem:",
    input.message.trim(),
  ].filter((line, idx, arr) => line !== "" || (idx > 0 && arr[idx - 1] !== ""));

  return `mailto:${FEEDBACK_TARGET_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join("\n"))}`;
}

function loadSavedIdentity(): { name: string; email: string } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { name: "", email: "" };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null) {
      const rec = parsed as Record<string, unknown>;
      return {
        name: typeof rec.name === "string" ? rec.name : "",
        email: typeof rec.email === "string" ? rec.email : "",
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { name: "", email: "" };
}

function saveIdentity(name: string, email: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, email }));
  } catch {
    // Ignore storage errors
  }
}

export type FeedbackSubmitter = (
  payload: FeedbackSubmission,
) => Promise<{ ok: boolean; delivered: boolean }>;

async function defaultSubmitFeedback(
  payload: FeedbackSubmission,
): Promise<{ ok: boolean; delivered: boolean }> {
  try {
    const resp = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) return { ok: false, delivered: false };
    const data: unknown = await resp.json();
    if (typeof data === "object" && data !== null && "delivered" in data) {
      return {
        ok: true,
        delivered: Boolean((data as { delivered?: unknown }).delivered),
      };
    }
    return { ok: true, delivered: false };
  } catch {
    return { ok: false, delivered: false };
  }
}

export function renderFeedbackModal(
  container: HTMLElement,
  contextLabel: string,
  onClose: () => void,
  submitter: FeedbackSubmitter = defaultSubmitFeedback,
): void {
  container.replaceChildren();
  const saved = loadSavedIdentity();
  let selectedRating = 5;

  const card = document.createElement("div");
  card.className = "modal-card feedback-card";

  const header = document.createElement("div");
  header.className = "modal-header";
  const titleWrap = document.createElement("div");
  const h2 = document.createElement("h2");
  h2.textContent = "Avaliar & Enviar Sugestão";
  const sub = document.createElement("p");
  sub.className = "feedback-subtitle";
  sub.textContent = `Identifique-se para enviar sua avaliação diretamente para ${FEEDBACK_TARGET_EMAIL}.`;
  titleWrap.append(h2, sub);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "action-btn";
  closeBtn.textContent = "Fechar";
  closeBtn.addEventListener("click", onClose);
  header.append(titleWrap, closeBtn);

  const form = document.createElement("form");
  form.className = "feedback-form";
  form.noValidate = true;

  const idGrid = document.createElement("div");
  idGrid.className = "feedback-grid";

  const nameLabel = document.createElement("label");
  nameLabel.className = "feedback-field";
  nameLabel.textContent = "Seu nome *";
  const nameInput = document.createElement("input");
  nameInput.id = "feedback-name";
  nameInput.type = "text";
  nameInput.required = true;
  nameInput.maxLength = 120;
  nameInput.placeholder = "Ex.: Maria Silva";
  nameInput.value = saved.name;
  nameLabel.appendChild(nameInput);

  const emailLabel = document.createElement("label");
  emailLabel.className = "feedback-field";
  emailLabel.textContent = "Seu e-mail *";
  const emailInput = document.createElement("input");
  emailInput.id = "feedback-email";
  emailInput.type = "email";
  emailInput.required = true;
  emailInput.maxLength = 160;
  emailInput.placeholder = "Ex.: maria@exemplo.com";
  emailInput.value = saved.email;
  emailLabel.appendChild(emailInput);

  idGrid.append(nameLabel, emailLabel);

  const ratingWrap = document.createElement("div");
  ratingWrap.className = "feedback-field";
  const ratingTitle = document.createElement("span");
  ratingTitle.textContent = "Avaliação geral *";
  const starsRow = document.createElement("div");
  starsRow.className = "feedback-stars";
  starsRow.setAttribute("role", "radiogroup");
  starsRow.setAttribute("aria-label", "Avaliação de 1 a 5 estrelas");

  const starButtons: HTMLButtonElement[] = [];
  const updateStars = (val: number): void => {
    selectedRating = val;
    starButtons.forEach((btn, idx) => {
      const active = idx + 1 <= val;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(idx + 1 === val));
    });
  };

  for (let i = 1; i <= 5; i++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "feedback-star-btn";
    btn.dataset.rating = String(i);
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-label", `${i} de 5 estrelas`);
    btn.textContent = "★";
    btn.addEventListener("click", () => updateStars(i));
    starButtons.push(btn);
    starsRow.appendChild(btn);
  }
  updateStars(selectedRating);
  ratingWrap.append(ratingTitle, starsRow);

  const catLabel = document.createElement("label");
  catLabel.className = "feedback-field";
  catLabel.textContent = "Categoria";
  const catSelect = document.createElement("select");
  catSelect.id = "feedback-category";
  for (const optText of [
    "Sugestão de melhoria",
    "Experiência / UX do mapa",
    "Bug ou dado incorreto",
    "Nova fonte de dados oficial",
    "Elogio / Geral",
  ]) {
    const opt = document.createElement("option");
    opt.value = optText;
    opt.textContent = optText;
    catSelect.appendChild(opt);
  }
  catLabel.appendChild(catSelect);

  const msgLabel = document.createElement("label");
  msgLabel.className = "feedback-field";
  msgLabel.textContent = "Sua sugestão ou comentário *";
  const msgArea = document.createElement("textarea");
  msgArea.id = "feedback-message";
  msgArea.rows = 4;
  msgArea.required = true;
  msgArea.maxLength = 4000;
  msgArea.placeholder = "Conte o que funcionou bem, o que pode melhorar ou que dados gostaria de ver…";
  msgLabel.appendChild(msgArea);

  const ctxNote = document.createElement("div");
  ctxNote.className = "feedback-context";
  ctxNote.textContent = `Contexto anexado automaticamente: ${contextLabel}`;

  const rememberLabel = document.createElement("label");
  rememberLabel.className = "feedback-remember";
  const rememberChk = document.createElement("input");
  rememberChk.type = "checkbox";
  rememberChk.id = "feedback-remember";
  rememberChk.checked = Boolean(saved.name || saved.email);
  const rememberText = document.createElement("span");
  rememberText.textContent = "Lembrar nome e e-mail neste navegador";
  rememberLabel.append(rememberChk, rememberText);

  const statusBox = document.createElement("div");
  statusBox.id = "feedback-status";
  statusBox.className = "feedback-status hidden";
  statusBox.setAttribute("role", "status");

  const actions = document.createElement("div");
  actions.className = "feedback-actions";
  const submitBtn = document.createElement("button");
  submitBtn.id = "feedback-submit";
  submitBtn.type = "submit";
  submitBtn.className = "action-btn active";
  submitBtn.textContent = "Enviar avaliação";

  const directMailLink = document.createElement("a");
  directMailLink.id = "feedback-mailto";
  directMailLink.className = "action-btn feedback-mailto-link";
  directMailLink.href = `mailto:${FEEDBACK_TARGET_EMAIL}`;
  directMailLink.textContent = "Abrir no app de e-mail";

  actions.append(submitBtn, directMailLink);

  form.append(idGrid, ratingWrap, catLabel, msgLabel, ctxNote, rememberLabel, statusBox, actions);

  const updateMailtoHref = (): void => {
    directMailLink.href = buildFeedbackMailtoUrl({
      name: nameInput.value,
      email: emailInput.value,
      rating: selectedRating,
      category: catSelect.value,
      message: msgArea.value,
      context: contextLabel,
    });
  };
  for (const el of [nameInput, emailInput, catSelect, msgArea]) {
    el.addEventListener("input", updateMailtoHref);
  }

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const payload: FeedbackSubmission = {
      name: nameInput.value.trim(),
      email: emailInput.value.trim(),
      rating: selectedRating,
      category: catSelect.value,
      message: msgArea.value.trim(),
      context: contextLabel,
    };
    const check = validateFeedback(payload);
    if (!check.ok) {
      statusBox.textContent = check.error ?? "Verifique os campos obrigatórios.";
      statusBox.className = "feedback-status error";
      return;
    }

    if (rememberChk.checked) {
      saveIdentity(payload.name, payload.email);
    } else {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    updateMailtoHref();
    submitBtn.disabled = true;
    submitBtn.textContent = "Enviando…";
    statusBox.className = "feedback-status hidden";

    void submitter(payload).then((res) => {
      submitBtn.disabled = false;
      submitBtn.textContent = "Enviar avaliação";
      if (res.delivered) {
        statusBox.textContent = `Obrigado, ${payload.name}! Sua avaliação (${payload.rating}/5★) foi enviada para ${FEEDBACK_TARGET_EMAIL}.`;
        statusBox.className = "feedback-status success";
        msgArea.value = "";
      } else {
        const mailtoUrl = buildFeedbackMailtoUrl(payload);
        directMailLink.href = mailtoUrl;
        statusBox.replaceChildren();
        const txt = document.createElement("span");
        txt.textContent = `Avaliação pronta para envio para ${FEEDBACK_TARGET_EMAIL}. Clique em "Abrir no app de e-mail" para concluir o disparo: `;
        const link = document.createElement("a");
        link.href = mailtoUrl;
        link.className = "feedback-inline-link";
        link.textContent = FEEDBACK_TARGET_EMAIL;
        statusBox.append(txt, link);
        statusBox.className = "feedback-status success";
      }
    });
  });

  card.append(header, form);
  container.appendChild(card);
}
