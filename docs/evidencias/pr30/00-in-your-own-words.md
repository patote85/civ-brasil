# PR 30 — Seção de Avaliação e Sugestões (`patote+civBrasil@mail.grok.com`)

## Entendimento do problema
O usuário solicitou uma seção na página onde visitantes possam:
1. **Identificar-se** (Nome e E-mail obrigatórios).
2. **Avaliar** a experiência (nota de 1 a 5 estrelas).
3. **Enviar sugestões / relatos** (categoria + mensagem, anexando automaticamente contexto da visão atual: UF, lente, URL), direcionados ao e-mail **`patote+civBrasil@mail.grok.com`**.

## Arquitetura escolhida
1. **Frontend (`web/src/feedback/feedbackModal.ts`)**:
   - Botão `#btn-feedback` ("Avaliar") na barra superior (`web/index.html`) e modal `#feedback-modal` responsivo (desktop + mobile) com foco e fechamento por `Esc`/clique fora.
   - Validação de nome, e-mail, nota (1–5 estrelas) e mensagem antes do envio.
   - Persistência opcional da identificação (nome/e-mail) em `localStorage` para facilitar envios seguintes.
   - Ao enviar: chama `POST /api/feedback` (mesma origem, compatível com `connect-src 'self'` no `vercel.json`). Se o endpoint retornar `200` com `delivered: true`, exibe confirmação imediata; se o ambiente não tiver chave SMTP/Resend configurada ou estiver offline/preview local, exibe confirmação com botão/link `mailto:patote+civBrasil@mail.grok.com` já preenchido com assunto e corpo completos + botão de copiar mensagem.
2. **Vercel Serverless Function (`api/feedback.ts`)**:
   - Valida o payload (`name`, `email`, `rating`, `category`, `message`, `context`).
   - Envia diretamente para `patote+civBrasil@mail.grok.com` via **Resend API** (quando `RESEND_API_KEY` estiver configurada na Vercel) ou **FormSubmit** (fallback HTTPS server-side para `patote+civBrasil@mail.grok.com` se `RESEND_API_KEY` não estiver definida), retornando `{ ok: true, delivered: true | false, mailtoUrl }`.
3. **Testes**:
   - Vitest (`web/src/pr30_feedback.test.ts`): valida identificação obrigatória, seleção de estrelas, formatação do `mailto:patote+civBrasil@mail.grok.com` e submissão bem-sucedida.
   - E2E Playwright (`web/e2e/app.spec.ts`): abre o modal `#btn-feedback`, preenche identificação, escolhe 5 estrelas, digita sugestão, submete e valida o feedback visual + destinatário `patote+civBrasil@mail.grok.com` sem erros de console.
