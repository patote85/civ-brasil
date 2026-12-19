from __future__ import annotations

import json
from pathlib import Path

import pytest

from pipeline.sources._common import (
    FetchError,
    IntegrityError,
    ensure_raw_artifact,
    ensure_raw_artifact_stream,
    validate_fetch_url,
)


def test_validate_fetch_url_blocks_non_https() -> None:
    validate_fetch_url("https://servicodados.ibge.gov.br/api/v3/malhas")
    with pytest.raises(FetchError):
        validate_fetch_url("http://example.com/data.json")
    with pytest.raises(FetchError):
        validate_fetch_url("file:///etc/passwd")
    with pytest.raises(FetchError):
        validate_fetch_url("ftp://ftp.mtps.gov.br/file.7z")
    validate_fetch_url("ftp://ftp.mtps.gov.br/file.7z", allow_ftp=True)


def test_ensure_raw_artifact_rejects_redownload_manifest_mismatch(tmp_path: Path) -> None:
    manifest_path = tmp_path / "manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "sources": {
                    "demo/file.txt": {
                        "url": "https://example.com/file.txt",
                        "sha256": "0" * 64,
                        "fetched_at": "2026-01-01T00:00:00Z",
                    }
                }
            }
        ),
        encoding="utf-8",
    )

    with pytest.raises(IntegrityError):
        ensure_raw_artifact(
            source_id="demo",
            filename="file.txt",
            url="https://example.com/file.txt",
            raw_root=tmp_path / "raw",
            manifest_path=manifest_path,
            fetcher=lambda _url: b"tampered payload",
        )


def test_ensure_raw_artifact_stream_rejects_redownload_manifest_mismatch(tmp_path: Path) -> None:
    manifest_path = tmp_path / "manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "sources": {
                    "demo/stream.bin": {
                        "url": "https://example.com/stream.bin",
                        "sha256": "1" * 64,
                        "fetched_at": "2026-01-01T00:00:00Z",
                    }
                }
            }
        ),
        encoding="utf-8",
    )

    def _fake_dl(_url: str, dest: Path) -> None:
        dest.write_bytes(b"tampered stream")

    with pytest.raises(IntegrityError):
        ensure_raw_artifact_stream(
            source_id="demo",
            filename="stream.bin",
            url="https://example.com/stream.bin",
            downloader=_fake_dl,
            raw_root=tmp_path / "raw",
            manifest_path=manifest_path,
        )
