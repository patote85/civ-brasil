const DEFAULT_TARGET_EMAIL = "patote+civBrasil@mail.grok.com";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BODY_BYTES = 16 * 1024;
const ALLOWED_CATEGORIES = new Set([
  "Sugestão de melhoria",
  "Experiência / UX do mapa",
  "Bug ou dado incorreto",
  "Nova fonte de dados oficial",
  "Elogio / Geral",
  "Sugestão",
]);
const DEFAULT_ALLOWED_ORIGINS = new Set([
  "https://civ-brasil.vercel.app",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function stripControlChars(text, allowNewline) {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 127) continue;
    if (code < 32 && !(allowNewline && code === 10)) continue;
    out += text[i];
  }
  return out;
}

export function sanitizeSingleLine(value, maxLen = 200) {
  return stripControlChars(String(value ?? "").replace(/[\r\n\t]+/g, " "), false)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function sanitizeMultiline(value, maxLen = 4000) {
  return stripControlChars(String(value ?? "").replace(/\r\n?/g, "\n"), true)
    .trim()
    .slice(0, maxLen);
}

function getAllowedOrigins() {
  const extra = process.env.ALLOWED_ORIGINS;
  if (!extra) return DEFAULT_ALLOWED_ORIGINS;
  const origins = new Set(DEFAULT_ALLOWED_ORIGINS);
  for (const item of extra.split(",")) {
    const trimmed = item.trim();
    if (trimmed) origins.add(trimmed);
  }
  return origins;
}

function isAllowedOrigin(req) {
  const headers = req.headers || {};
  const secFetchSite = String(headers["sec-fetch-site"] || "").toLowerCase();
  if (secFetchSite === "cross-site") return false;

  const origin = headers.origin ? String(headers.origin).trim() : "";
  if (!origin) return true;
  if (origin === "null") return false;
  return getAllowedOrigins().has(origin);
}

function hasJsonContentType(req) {
  const headers = req.headers || {};
  const contentType = String(headers["content-type"] || "").toLowerCase();
  return contentType.startsWith("application/json");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  if (!isAllowedOrigin(req)) {
    res.status(403).json({ ok: false, error: "Origem não autorizada" });
    return;
  }

  if (!hasJsonContentType(req)) {
    res.status(415).json({ ok: false, error: "Content-Type deve ser application/json" });
    return;
  }

  let body = req.body;
  if (typeof body === "string") {
    if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) {
      res.status(413).json({ ok: false, error: "Payload excede o limite permitido" });
      return;
    }
    try {
      body = JSON.parse(body);
    } catch {
      res.status(400).json({ ok: false, error: "JSON inválido" });
      return;
    }
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    res.status(400).json({ ok: false, error: "Payload ausente" });
    return;
  }

  const serializedLen = Buffer.byteLength(JSON.stringify(body), "utf8");
  if (serializedLen > MAX_BODY_BYTES) {
    res.status(413).json({ ok: false, error: "Payload excede o limite permitido" });
    return;
  }

  // Honeypot anti-bot field: silently accept without forwarding
  if (sanitizeSingleLine(body.website, 200) !== "") {
    res.status(200).json({ ok: true, delivered: false });
    return;
  }

  const name = sanitizeSingleLine(body.name, 120);
  const email = sanitizeSingleLine(body.email, 160);
  const rawCategory = sanitizeSingleLine(body.category || "Sugestão", 80);
  const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : "Sugestão";
  const message = sanitizeMultiline(body.message, 4000);
  const context = sanitizeSingleLine(body.context || "", 500);
  const rating = Number(body.rating);

  if (
    name.length < 2 ||
    !EMAIL_RE.test(email) ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    message.length < 5
  ) {
    res
      .status(400)
      .json({ ok: false, error: "Preencha nome, e-mail válido, avaliação (1-5) e mensagem." });
    return;
  }

  const targetEmail = sanitizeSingleLine(
    process.env.FEEDBACK_TARGET_EMAIL || DEFAULT_TARGET_EMAIL,
    160,
  );
  const subject = `[civ-brasil] ${category} (${rating}/5★) — ${name}`;
  const textBody = [
    "Nova avaliação / sugestão recebida no civ-brasil",
    "",
    `Nome: ${name}`,
    `E-mail: ${email}`,
    `Avaliação: ${rating}/5 estrelas`,
    `Categoria: ${category}`,
    context ? `Contexto da visão: ${context}` : "",
    "",
    "Mensagem:",
    message,
  ]
    .filter(Boolean)
    .join("\n");

  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    res.status(503).json({ ok: false, delivered: false, error: "Serviço de envio indisponível." });
    return;
  }

  try {
    const fromAddress = sanitizeSingleLine(
      process.env.FEEDBACK_FROM_EMAIL || "civ-brasil <onboarding@resend.dev>",
      160,
    );
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [targetEmail],
        reply_to: email,
        subject,
        text: textBody,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (r.ok) {
      res.status(200).json({ ok: true, delivered: true });
      return;
    }
    res.status(502).json({ ok: false, delivered: false, error: "Falha no provedor de envio." });
  } catch {
    res.status(502).json({ ok: false, delivered: false, error: "Falha no provedor de envio." });
  }
}
