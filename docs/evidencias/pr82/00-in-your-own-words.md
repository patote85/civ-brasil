# PR #82 — Integridade e segurança do pipeline Python

- Adiciona `validate_fetch_url()` em `pipeline/sources/_common.py` exigindo `https://` por padrão e limite máximo de tamanho (`MAX_DOWNLOAD_BYTES`) em `default_fetcher` e `make_http_stream_downloader`, bem como em `_default_fetcher` de `ibge_malhas/loader.py`.
- Passa a validar `expected_manifest_sha` também após novos downloads em `ensure_raw_artifact` e `ensure_raw_artifact_stream` (impedindo substituição silenciosa de artefatos).
- Adiciona pré-validação de segurança antes de `py7zr.SevenZipFile.extractall()` em `pipeline/sources/rais/loader.py` (bloqueando caminhos absolutos, `..`, symlinks e excesso de tamanho descomprimido).
- Adiciona testes unitários offline em `tests/test_pipeline_security.py`.
