import { mkdir, writeFile } from "node:fs/promises";

const version = process.argv[2] ?? "v2026.12.0";
const root = `https://raw.githubusercontent.com/topografya/veri/${version}`;
async function download(path) {
  const response = await fetch(`${root}/${path}`, {
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

const [summary, provinces, population] = await Promise.all([
  download("sinirlar/ozet.json"),
  download("sinirlar/il-sade.topo.json"),
  download("nufus/gostergeler.json"),
]);
if (
  summary.iller.length !== 81 ||
  summary.iller.reduce((n, p) => n + p.ilceler.length, 0) !== 973
) {
  throw new Error("Unexpected administrative coverage");
}

const ids = (values) =>
  values
    .map(Number)
    .sort((a, b) => a - b)
    .join(",");
const features = (topology) => Object.values(topology.objects)[0].geometries;
if (
  ids(features(provinces).map((p) => p.properties.osm_id)) !==
  ids(summary.iller.map((p) => p.osm_id))
) {
  throw new Error("Province geometries do not match the catalogue");
}

const districts = [];
for (let index = 0; index < summary.iller.length; index += 8) {
  districts.push(
    ...(await Promise.all(
      summary.iller.slice(index, index + 8).map(async (province) => {
        const topology = await download(
          `sinirlar/ilce/${province.kod}.topo.json`,
        );
        if (
          ids(features(topology).map((d) => d.properties.osm_id)) !==
          ids(province.ilceler.map((d) => d.osm_id))
        ) {
          throw new Error(
            `District geometries do not match province ${province.kod}`,
          );
        }
        return [province.kod, topology];
      }),
    )),
  );
}

const demographics = Object.fromEntries(
  population.iller.flatMap((province) => [
    [
      province.kod,
      {
        years: population.yillar,
        population: province.nufus,
        growth: province.artis,
      },
    ],
    ...province.ilceler.map((district) => [
      district.osm_id,
      {
        name: district.ad,
        years: population.ilce_yillari,
        population: district.n,
        growth: district.artis,
      },
    ]),
  ]),
);

for (const province of summary.iller) {
  for (const key of [
    province.kod,
    ...province.ilceler.map((district) => district.osm_id),
  ]) {
    const record = demographics[key];
    if (
      !record ||
      record.years.length !== record.population.length ||
      record.years.length !== record.growth.length ||
      !record.population.every((value) => Number.isInteger(value) && value >= 0)
    ) {
      throw new Error(`Invalid population series for ${key}`);
    }
  }
}

await mkdir("data", { recursive: true });
await mkdir("public/data/districts", { recursive: true });
await Promise.all([
  writeFile("data/catalog.json", JSON.stringify({ ...summary, version })),
  writeFile("data/population.json", JSON.stringify(demographics)),
  writeFile("public/data/provinces.json", JSON.stringify(provinces)),
  ...districts.map(([code, topology]) =>
    writeFile(`public/data/districts/${code}.json`, JSON.stringify(topology)),
  ),
]);
console.log(`${version}: verified 81 provinces and 973 districts`);
