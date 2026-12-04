import catalog from "../data/catalog.json";
import population from "../data/population.json";

export const provinces = catalog.iller;
export type Province = (typeof provinces)[number];
export type District = Province["ilceler"][number];
export type Place = { province: Province; district?: District };
export const source =
  "https://github.com/topografya/veri/tree/" + catalog.version;
export const boundaryDate = catalog.veri_tarihi;
export const years = Array.from({ length: 19 }, (_, i) => 2007 + i);
export const locales = [
  "tr",
  "en",
  "de",
  "fr",
  "ar",
  "ru",
  "es",
  "zh",
] as const;
export type Locale = (typeof locales)[number];
const records = population as Record<
  string,
  {
    name?: string;
    years: number[];
    population: number[];
    growth: (number | null)[];
  }
>;
export const slug = (name: string) =>
  name
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ı", "i")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const history = ({ province, district }: Place) =>
  records[district?.osm_id ?? province.kod];
export const placeName = (place: Place) =>
  place.district
    ? (history(place)?.name ?? place.district.ad)
    : place.province.ad;
export const placeId = (place: Place) =>
  place.district?.osm_id ?? place.province.osm_id;
export const number = (value: number | null | undefined, locale = "tr") =>
  value == null
    ? "—"
    : new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
export const modes = [
  "standard",
  "population",
  "density",
  "growth",
  "area",
] as const;
export type Mode = (typeof modes)[number];
export function metric(place: Place, mode: Mode, year: number): number | null {
  const record = history(place);
  const index = record?.years.indexOf(year) ?? -1;
  const count = record?.population[index];
  const area = place.district?.alan_km2 ?? place.province.alan_km2;
  switch (mode) {
    case "area":
      return area;
    case "population":
      return count ?? null;
    case "density":
      return count == null ? null : count / area;
    case "growth":
      return record?.growth[index] ?? null;
    default:
      return null;
  }
}
export const mapUrl = (locale: string) =>
  `/${locale}/${locale === "tr" ? "harita" : "map"}`;
export const placeUrl = (locale: string, place: Place) =>
  `/${locale}/${locale === "tr" ? "il" : "province"}/${slug(place.province.ad)}${place.district ? "/" + slug(placeName(place)) : ""}`;
export const places: Place[] = provinces.flatMap((province) => [
  { province },
  ...province.ilceler.map((district) => ({ province, district })),
]);
export const byId = new Map(places.map((p) => [placeId(p), p]));

function distance(a: string, b: string) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const [i, character] of [...a].entries()) {
    const row = [i + 1];
    for (const [j, target] of [...b].entries())
      row.push(
        Math.min(
          row[j] + 1,
          previous[j + 1] + 1,
          previous[j] + Number(character !== target),
        ),
      );
    previous = row;
  }
  return previous[b.length];
}
const searchIndex = places.map((place) => ({
  place,
  name: slug(placeName(place)),
  parent: slug(place.province.ad),
}));
export function search(raw: string) {
  const query = slug(raw);
  if (!query) return [];
  return searchIndex
    .map(({ place, name, parent }) => {
      if (
        name === query ||
        (!place.district &&
          /^\d+$/.test(query) &&
          query.padStart(2, "0") === place.province.kod)
      )
        return { place, score: 0 };
      if (name.startsWith(query)) return { place, score: 1 };
      if (name.includes(query) || `${parent}-${name}`.includes(query))
        return { place, score: 2 };
      return {
        place,
        score:
          query.length > 3 &&
          Math.abs(query.length - name.length) <= 1 &&
          distance(query, name) === 1
            ? 3
            : Infinity,
      };
    })
    .filter((result) => Number.isFinite(result.score))
    .sort(
      (a, b) =>
        a.score - b.score ||
        Number(Boolean(a.place.district)) - Number(Boolean(b.place.district)),
    )
    .slice(0, 8)
    .map(({ place }) => place);
}
