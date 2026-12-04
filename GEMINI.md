# civ-brasil — julgamento que o CI não cobre

Rede em teste, segredo versionado, LLM no pipeline, mapa ou banco pago, invariantes de reconciliação, lentes sensíveis, projeção e resolução H3 são contratos executáveis. Não os repita em prosa.

## Processo

1. Antes de codar uma tarefa ou PR, grave o entendimento em `docs/evidencias/<pr>/00-in-your-own-words.md`.
2. Rode um comando por vez, em foreground, com caminho absoluto.
3. Comentário só quando o código não consegue carregar a regra. Não crie markdown que ninguém pediu.
4. Depois de 3 falhas seguidas no mesmo gate, pare e reporte.

## Domínio

- PIB e VABs setoriais municipais ficam no ano em que a SIDRA 5938 publica o detalhamento setorial completo; anos mais novos trazem só o total.
- Terreno e desmatamento entram por estatística municipal e fração de área, não por raster nacional (`docs/adr/0003-terreno-por-municipio.md`).
- A resolução H3 do piloto estadual não passa de 5: mais polígonos não melhoram a leitura nessa escala.
- O site versiona JSON estático para o build não executar o pipeline Python.
