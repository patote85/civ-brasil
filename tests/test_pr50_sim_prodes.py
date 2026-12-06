import json
import zipfile
from pathlib import Path

from pipeline.sources.datasus_mortalidade.loader import load_sim_sinasc_infant_mortality
from pipeline.sources.inpe_prodes.loader import load_prodes_municipal

ROOT = Path(__file__).resolve().parent.parent


def test_load_sim_sinasc_infant_mortality_offline(tmp_path: Path) -> None:
    sim_zip = tmp_path / "sim.zip"
    with zipfile.ZipFile(sim_zip, "w") as zf:
        zf.writestr(
            "DO24OPEN.csv",
            "TIPOBITO;IDADE;CODMUNRES\n"
            "2;205;355030\n"
            "2;304;355030\n"
            "2;450;355030\n"  # 50 anos -> nao conta
            "1;205;355030\n",  # fetal -> nao conta
        )

    sinasc_zip = tmp_path / "sinasc.zip"
    with zipfile.ZipFile(sinasc_zip, "w") as zf:
        rows = ["CODMUNRES\n"] + ["355030\n"] * 200
        zf.writestr("SINASC_2024.csv", "".join(rows))

    rates = load_sim_sinasc_infant_mortality(sim_zip, sinasc_zip, ["3550308"])
    assert rates["3550308"] == 10.0


def test_load_prodes_municipal_offline(tmp_path: Path) -> None:
    (tmp_path / "prodes_amazon_loinames.json").write_text(
        json.dumps(
            {
                "lois": [
                    {
                        "name": "mun",
                        "loinames": [{"gid": 10, "codibge": 1507300}],
                    }
                ]
            }
        ),
        encoding="utf-8",
    )
    (tmp_path / "prodes_amazon_data.json").write_text(
        json.dumps(
            {
                "periods": [
                    {
                        "endDate": {"year": 2024},
                        "features": [{"loi": 2, "loiname": 10, "areas": [{"area": 1.0}]}],
                    },
                    {
                        "endDate": {"year": 2026},
                        "features": [{"loi": 2, "loiname": 10, "areas": [{"area": 42.345}]}],
                    },
                ]
            }
        ),
        encoding="utf-8",
    )
    res = load_prodes_municipal(tmp_path)
    assert res["1507300"] == 42.34


def test_pr50_generated_artifacts() -> None:
    exp = json.loads((ROOT / "web/public/data/br/explorer_br.json").read_text(encoding="utf-8"))
    prodes_col = exp["cols"]["desmatamento_prodes_km2"]
    assert len(prodes_col) == 5570
    assert sum(1 for v in prodes_col if v > 0) > 3000

    br = json.loads((ROOT / "web/public/data/br/br_res3.json").read_text(encoding="utf-8"))
    assert "desmatamento" in br["lenses"]
    assert len(br["lenses"]["desmatamento"]["values"]) == 738

    idx = json.loads((ROOT / "web/public/data/br/lenses_index.json").read_text(encoding="utf-8"))
    by_id = {item["id"]: item for item in idx["lenses"]}
    assert by_id["saude_preventiva"]["ano_ref"] == 2024
    assert "SIM + SINASC 2024" in by_id["saude_preventiva"]["source_label"]
    assert by_id["desmatamento"]["available"] is True

    manifest = json.loads((ROOT / "data/manifest.json").read_text(encoding="utf-8"))
    sources = manifest["sources"]
    assert "datasus_mortalidade/DO24OPEN_csv.zip" in sources
    assert "datasus_mortalidade/SINASC_2024_csv.zip" in sources
    assert "inpe_prodes/prodes_biomes_json" in sources
