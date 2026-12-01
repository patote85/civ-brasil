const TARGET_EMAIL = "patote+civBrasil@mail.grok.com";

function sanitize(value, maxLen = 2000) {
  return String(value ?? "")
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, maxLen);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      res.status(400).json({ ok: false, error: "JSON inválido" });
      return;
    }
  }
  if (!body || typeof body !== "object") {
    res.status(400).json({ ok: false, error: "Payload ausente" });
    return;
  }

  const name = sanitize(body.name, 120);
  const email = sanitize(body.email, 160);
  const category = sanitize(body.category || "Sugestão", 80);
  const message = sanitize(body.message, 4000);
  const context = sanitize(body.context || "", 500);
  const rating = Number(body.rating);

  if (name.length < 2 || !email.includes("@") || !Number.isInteger(rating) || rating < 1 || rating > 5 || message.length < 5) {
    res.status(400).json({ ok: false, error: "Preencha nome, e-mail válido, avaliação (1-5) e mensagem." });
    return;
  }

  const subject = `[civ-brasil] ${category} (${rating}/5★) — ${name}`;
  const textBody = [
    `Nova avaliação / sugestão recebida no civ-brasil`,
    ``,
    `Nome: ${name}`,
    `E-mail: ${email}`,
    `Avaliação: ${rating}/5 estrelas`,
    `Categoria: ${category}`,
    context ? `Contexto da visão: ${context}` : "",
    ``,
    `Mensagem:`,
    message,
  ]
    .filter(Boolean)
    .join("\n");

  const resendApiKey = process.env.RESEND_API_KEY;
  if (resendApiKey) {
    try {
      const fromAddress = process.env.FEEDBACK_FROM_EMAIL || "civ-brasil <onboarding@resend.dev>";
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [TARGET_EMAIL],
          reply_to: email,
          subject,
          text: textBody,
        }),
      });
      if (r.ok) {
        res.status(200).json({ ok: true, delivered: true, provider: "resend", target: TARGET_EMAIL });
        return;
      }
    } catch {
      // Fall through to FormSubmit fallback
    }
  }

  try {
    const fsResp = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(TARGET_EMAIL)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        name,
        email,
        _replyto: email,
        _subject: subject,
        rating: `${rating}/5`,
        category,
        context,
        message,
      }),
    });
    if (fsResp.ok) {
      res.status(200).json({ ok: true, delivered: true, provider: "formsubmit", target: TARGET_EMAIL });
      return;
    }
  } catch {
    // Fall through to client mailto fallback
  }

  res.status(200).json({ ok: true, delivered: false, target: TARGET_EMAIL });
}
