import type { VisualMode } from "../data";

export type PointsMode = "auto" | "on" | "off";
export type MapTurno = "2010" | "2022";

export interface UrlAppState {
  readonly uf?: string | null;
  readonly lensId: string | null;
  readonly mode: VisualMode | null;
  readonly pointsMode: PointsMode | null;
  readonly turno?: MapTurno | null;
  readonly cityCd: string | null;
  readonly arranjoSlug?: string | null;
  readonly compareIds?: readonly [string, string] | null;
  readonly camX: number | null;
  readonly camY: number | null;
  readonly camZ: number | null;
}

function parseClampedFloat(raw: string | null, min: number, max: number): number | null {
  if (raw === null || raw.trim() === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, n));
}

function parseCompareIds(raw: string | null): readonly [string, string] | null {
  if (!raw) return null;
  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length !== 2) return null;
  const [a, b] = parts;
  if (!a || !b) return null;
  if (/^\d{7}$/.test(a) && /^\d{7}$/.test(b)) return [a, b];
  const upA = a.toUpperCase();
  const upB = b.toUpperCase();
  if (/^[A-Z]{2}$/.test(upA) && /^[A-Z]{2}$/.test(upB)) return [upA, upB];
  return null;
}

export function parseUrlState(search: string): UrlAppState {
  const params = new URLSearchParams(search);
  const rawUf = params.get("uf")?.trim().toUpperCase() || null;
  const uf = rawUf && /^[A-Z]{2}$/.test(rawUf) ? rawUf : null;
  const rawLens = params.get("lente")?.trim() || null;
  const rawMode = params.get("modo");
  const mode: VisualMode | null = rawMode === "civ" || rawMode === "atlas" ? rawMode : null;
  const rawPts = params.get("pontos");
  const pointsMode: PointsMode | null =
    rawPts === "auto" || rawPts === "on" || rawPts === "off" ? rawPts : null;
  const rawTurno = params.get("turno");
  const turno: MapTurno | null = rawTurno === "2010" || rawTurno === "2022" ? rawTurno : null;
  const rawCity = params.get("cidade")?.trim() || null;
  const cityCd = rawCity && /^\d{7}$/.test(rawCity) ? rawCity : null;
  const rawArr = params.get("arranjo")?.trim().toLowerCase() || null;
  const arranjoSlug = rawArr && /^[a-z0-9-]+$/.test(rawArr) ? rawArr : null;
  const compareIds = parseCompareIds(params.get("comparar"));

  return {
    uf,
    lensId: rawLens,
    mode,
    pointsMode,
    ...(turno ? { turno } : {}),
    cityCd,
    ...(arranjoSlug ? { arranjoSlug } : {}),
    ...(compareIds ? { compareIds } : {}),
    camX: parseClampedFloat(params.get("x"), 0, 1000),
    camY: parseClampedFloat(params.get("y"), 0, 700),
    camZ: parseClampedFloat(params.get("z"), 0.75, 7.0),
  };
}

export function serializeUrlState(baseHref: string, state: UrlAppState): string {
  const url = new URL(baseHref);
  if (state.uf && state.uf !== "BR") url.searchParams.set("uf", state.uf);
  else url.searchParams.delete("uf");

  if (state.lensId) url.searchParams.set("lente", state.lensId);
  else url.searchParams.delete("lente");

  if (state.mode) url.searchParams.set("modo", state.mode);
  else url.searchParams.delete("modo");

  if (state.pointsMode && state.pointsMode !== "auto") {
    url.searchParams.set("pontos", state.pointsMode);
  } else {
    url.searchParams.delete("pontos");
  }

  if (state.turno && state.turno !== "2022") {
    url.searchParams.set("turno", state.turno);
  } else {
    url.searchParams.delete("turno");
  }

  if (state.cityCd) url.searchParams.set("cidade", state.cityCd);
  else url.searchParams.delete("cidade");

  if (state.arranjoSlug) url.searchParams.set("arranjo", state.arranjoSlug);
  else url.searchParams.delete("arranjo");

  if (state.compareIds && state.compareIds.length === 2) {
    url.searchParams.set("comparar", `${state.compareIds[0]},${state.compareIds[1]}`);
  } else {
    url.searchParams.delete("comparar");
  }

  if (
    state.camX !== null &&
    state.camY !== null &&
    state.camZ !== null &&
    (Math.abs(state.camX - 500) > 2 || Math.abs(state.camY - 350) > 2 || Math.abs(state.camZ - 1) > 0.05)
  ) {
    url.searchParams.set("x", state.camX.toFixed(1));
    url.searchParams.set("y", state.camY.toFixed(1));
    url.searchParams.set("z", state.camZ.toFixed(2));
  } else {
    url.searchParams.delete("x");
    url.searchParams.delete("y");
    url.searchParams.delete("z");
  }

  return url.toString();
}
