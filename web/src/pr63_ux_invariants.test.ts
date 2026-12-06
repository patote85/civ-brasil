import { describe, expect, it } from "vitest";
import { parseUrlState, serializeUrlState } from "./url-state/urlState";

describe("PR 63 UX, history & accessibility invariants", () => {
  it("round-trips BR -> UF -> Cidade URL states cleanly for popstate restoration", () => {
    const brUrl = serializeUrlState("http://localhost/", {
      uf: "BR",
      lensId: "ouro",
      mode: "civ",
      pointsMode: "auto",
      turno: "2022",
      cityCd: null,
      arranjoSlug: null,
      compareIds: null,
      camX: null,
      camY: null,
      camZ: null,
    });
    expect(parseUrlState(brUrl.split("?")[1] ?? "")).toMatchObject({
      uf: null,
      lensId: "ouro",
      cityCd: null,
    });

    const spCityUrl = serializeUrlState("http://localhost/", {
      uf: "SP",
      lensId: "crescimento",
      mode: "civ",
      pointsMode: "auto",
      turno: "2022",
      cityCd: "3550308",
      arranjoSlug: null,
      compareIds: null,
      camX: null,
      camY: null,
      camZ: null,
    });
    expect(parseUrlState(spCityUrl.split("?")[1] ?? "")).toMatchObject({
      uf: "SP",
      lensId: "crescimento",
      cityCd: "3550308",
    });
  });

  it("preserves compareIds and turno across history serialization", () => {
    const cmpUrl = serializeUrlState("http://localhost/", {
      uf: null,
      lensId: "pop",
      mode: "atlas",
      pointsMode: "on",
      turno: "2010",
      cityCd: null,
      arranjoSlug: null,
      compareIds: ["3550308", "3304557"],
      camX: null,
      camY: null,
      camZ: null,
    });
    expect(parseUrlState(cmpUrl.split("?")[1] ?? "")).toMatchObject({
      uf: null,
      lensId: "pop",
      mode: "atlas",
      pointsMode: "on",
      turno: "2010",
      compareIds: ["3550308", "3304557"],
    });
  });
});
