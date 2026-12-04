import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { metric, places, placeUrl, provinces, search } from "./atlas";
import { boundaryId, decode, path } from "./geometry";

describe("atlas data", () => {
  it("matches every polygon to its administrative record", () => {
    const read = (file: string) =>
      decode(JSON.parse(readFileSync(file, "utf8")));
    const country = read("public/data/provinces.json");
    expect(country.map(boundaryId).sort()).toEqual(
      provinces.map((p) => p.osm_id).sort(),
    );
    expect(places).toHaveLength(1054);
    expect(new Set(places.map((place) => placeUrl("tr", place))).size).toBe(
      1054,
    );
    for (const province of provinces) {
      const districts = read(`public/data/districts/${province.kod}.json`);
      expect(districts.map(boundaryId).sort()).toEqual(
        province.ilceler.map((d) => d.osm_id).sort(),
      );
    }
    const [[left, top], [right, bottom]] = path.bounds({
      type: "FeatureCollection",
      features: country,
    });
    expect(right - left).toBeLessThan(1300);
    expect(bottom - top).toBeLessThan(500);
  });

  it("finds Turkish names, district names, plate codes and a one-edit typo", () => {
    expect(search("Igdir")[0]?.province.kod).toBe("76");
    expect(search("34")[0]?.province.ad).toBe("İstanbul");
    expect(search("Istnbul")[0]?.province.kod).toBe("34");
    expect(search("Selcuklu")[0]?.district?.ad).toBe("Selçuklu");
  });

  it("preserves missing district history and computes density from the same year", () => {
    const district = search("Selcuklu")[0];
    expect(metric(district, "population", 2007)).toBeNull();
    expect(metric(district, "population", 2025)).toBeGreaterThan(0);
    expect(metric(district, "density", 2025)).toBe(
      metric(district, "population", 2025)! / metric(district, "area", 2025)!,
    );
  });
});
