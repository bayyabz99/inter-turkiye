import { geoArea, geoConicConformal, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type {
  Feature,
  FeatureCollection,
  MultiPolygon,
  Polygon,
} from "geojson";
import type { GeometryCollection, Topology } from "topojson-specification";

export type Boundary = Feature<Polygon | MultiPolygon, { osm_id: number }>;
export const projection = geoConicConformal()
  .parallels([36, 42])
  .rotate([-35, 0])
  .center([0, 39])
  .scale(2310)
  .translate([600, 330])
  .precision(0.2);
export const path = geoPath(projection);
export const boundaryId = (boundary: Boundary) =>
  Number(boundary.properties.osm_id);
export function decode(topology: Topology): Boundary[] {
  const collection = feature(
    topology,
    Object.values(topology.objects)[0] as GeometryCollection,
  ) as FeatureCollection<Boundary["geometry"], Boundary["properties"]>;
  // The source already uses D3 winding. Normalize any future RFC 7946 export.
  return collection.features.map((item) =>
    geoArea(item) < 2 * Math.PI
      ? item
      : {
          ...item,
          geometry:
            item.geometry.type === "Polygon"
              ? {
                  type: "Polygon",
                  coordinates: item.geometry.coordinates.map((ring) =>
                    [...ring].reverse(),
                  ),
                }
              : {
                  type: "MultiPolygon",
                  coordinates: item.geometry.coordinates.map((polygon) =>
                    polygon.map((ring) => [...ring].reverse()),
                  ),
                },
        },
  );
}
export async function loadBoundaries(code?: string) {
  const response = await fetch(
    code ? `/data/districts/${code}.json` : "/data/provinces.json",
  );
  if (!response.ok) throw new Error("Boundary data unavailable");
  return decode(await response.json());
}
