import type { Boundary } from "../lib/geometry";

export type MapItem = {
  boundary: Boundary;
  id: number;
  name: string;
  color: string;
  district: boolean;
  muted: boolean;
};
export type MapCommand = {
  type: "in" | "out" | "rotate" | "north" | "fit";
  revision: number;
  fit: number;
  angle: number;
};
export type MapProps = {
  items: MapItem[];
  selected?: number;
  focus?: number;
  hovered?: number;
  borders: boolean;
  provinceLabels: boolean;
  districtLabels: boolean;
  seas: boolean;
  seaNames: string[];
  panel: boolean;
  command: MapCommand;
  onHover: (id?: number, x?: number, y?: number) => void;
  onPick: (id: number, x?: number, y?: number, touch?: boolean) => void;
  onScale: (scale: number | null) => void;
};
