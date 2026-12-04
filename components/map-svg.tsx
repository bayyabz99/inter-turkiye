"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { select } from "d3-selection";
import {
  zoom,
  zoomIdentity,
  type ZoomBehavior,
  type ZoomTransform,
} from "d3-zoom";
import "d3-transition";
import { path, projection } from "../lib/geometry";
import type { MapProps } from "./map-types";

const seas: [number, number][] = [
  [34, 42.45],
  [26, 36.9],
  [32.3, 35.3],
];
const priority = new Set([
  "İstanbul",
  "Ankara",
  "İzmir",
  "Bursa",
  "Antalya",
  "Konya",
  "Adana",
  "Samsun",
  "Trabzon",
  "Erzurum",
  "Van",
  "Diyarbakır",
  "Gaziantep",
  "Kayseri",
  "Sivas",
  "Malatya",
  "Kars",
  "Edirne",
  "Hatay",
  "Şanlıurfa",
  "Sinop",
  "Zonguldak",
  "Balıkesir",
  "Siirt",
  "Ağrı",
  "Aydın",
  "Muğla",
  "Eskişehir",
  "Yozgat",
  "Kütahya",
]);

export function MapSvg(props: MapProps) {
  const { items, focus, panel, command, onScale } = props;
  const root = useRef<SVGSVGElement>(null);
  const behavior = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [size, setSize] = useState({ width: 1200, height: 660 });
  const [transform, setTransform] = useState<ZoomTransform>(zoomIdentity);
  const { angle, fit } = command;
  useLayoutEffect(() => {
    const element = root.current!;
    const observer = new ResizeObserver(([entry]) => {
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    observer.observe(element);
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.15, 32])
      .clickDistance(5)
      .on("zoom", (event) => setTransform(event.transform));
    behavior.current = z;
    const selection = select(element).call(z).on("dblclick.zoom", null);
    return () => {
      observer.disconnect();
      selection.interrupt().on(".zoom", null);
    };
  }, []);

  const bounds = focus
    ? items.find((item) => item.id === focus)?.boundary
    : undefined;
  const country = items.filter((item) => !item.district);
  const range = bounds
    ? path.bounds(bounds)
    : path.bounds({
        type: "FeatureCollection",
        features: country.map((item) => item.boundary),
      });
  const [[x0, y0], [x1, y1]] = range;
  useEffect(() => {
    if (!root.current || !behavior.current || !Number.isFinite(x0)) return;
    const { width, height } = size;
    const panelWidth = panel && width >= 800 ? Math.min(380, width * 0.39) : 0;
    const availableWidth = width - panelWidth;
    const availableHeight = panel && width < 800 ? height * 0.59 : height;
    const padding = focus ? 0.71 : 0.84;
    const k = Math.min(
      24,
      Math.max(
        0.15,
        padding *
          Math.min(
            availableWidth / (x1 - x0),
            (availableHeight - 28) / (y1 - y0),
          ),
      ),
    );
    const selection = select(root.current);
    const target = zoomIdentity
      .translate(
        availableWidth / 2,
        availableHeight * (focus ? 0.54 : 0.49) + 24,
      )
      .scale(k)
      .translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches
      ? 0
      : 420;
    selection
      .interrupt()
      .transition()
      .duration(duration)
      .call(behavior.current.transform, target);
  }, [x0, y0, x1, y1, size, panel, focus, fit]);

  useEffect(() => {
    if (
      !root.current ||
      !behavior.current ||
      !["in", "out"].includes(command.type)
    )
      return;
    select(root.current)
      .interrupt()
      .transition()
      .duration(
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 220,
      )
      .call(behavior.current.scaleBy, command.type === "in" ? 1.35 : 1 / 1.35);
  }, [command]);
  useEffect(() => {
    onScale(2.7 / transform.k);
  }, [onScale, transform.k]);

  const labels: {
    item: MapProps["items"][number];
    x: number;
    y: number;
    width: number;
  }[] = [];
  const radians = (angle * Math.PI) / 180;
  const active = items.find((item) => item.id === props.hovered);
  for (const item of [...items].sort(
    (a, b) =>
      Number(b.id === focus) - Number(a.id === focus) ||
      Number(priority.has(b.name)) - Number(priority.has(a.name)),
  )) {
    if (
      item.muted ||
      (item.district
        ? !props.districtLabels
        : !props.provinceLabels ||
          (transform.k < 1.5 && !priority.has(item.name) && item.id !== focus))
    )
      continue;
    const [cx, cy] = path.centroid(item.boundary);
    const px = transform.applyX(cx) - size.width / 2;
    const py = transform.applyY(cy) - size.height / 2;
    const x = px * Math.cos(radians) - py * Math.sin(radians) + size.width / 2;
    const y = px * Math.sin(radians) + py * Math.cos(radians) + size.height / 2;
    const width = item.name.length * 3.2 + 4;
    if (
      x < width ||
      x > size.width - width ||
      y < 80 ||
      y > size.height - 48 ||
      labels.some(
        (label) =>
          Math.abs(label.x - x) < label.width + width &&
          Math.abs(label.y - y) < 16,
      )
    )
      continue;
    labels.push({ item, x, y, width });
  }
  return (
    <svg ref={root} className="atlas-svg" aria-label="Türkiye" role="group">
      <defs>
        <filter id="province-lift" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow
            dx="0"
            dy="2"
            stdDeviation="3"
            floodColor="#2187b5"
            floodOpacity=".36"
          />
        </filter>
      </defs>
      <g transform={`rotate(${angle} ${size.width / 2} ${size.height / 2})`}>
        <g transform={transform.toString()}>
          {props.seas &&
            !focus &&
            seas.map((point, index) => {
              const position = projection(
                index === 1 && size.width < 800 ? [25.5, 34.6] : point,
              );
              const label = props.seaNames[index];
              const margin = label.length * 4.5 + 7;
              const screenX = position && transform.applyX(position[0]);
              const screenY = position && transform.applyY(position[1]);
              return (
                position &&
                screenX !== null &&
                screenY !== null &&
                screenY > 125 &&
                screenY < size.height - 85 && (
                  <text
                    key={index}
                    className="sea-label"
                    x={
                      angle === 0
                        ? transform.invertX(
                            Math.min(
                              size.width - margin,
                              Math.max(margin, screenX),
                            ),
                          )
                        : position[0]
                    }
                    y={position[1]}
                    fontSize={13 / transform.k}
                  >
                    {label}
                  </text>
                )
              );
            })}
          {items.map((item) => (
            <path
              key={item.id}
              d={path(item.boundary) ?? undefined}
              className="boundary"
              fill={item.color}
              stroke={
                props.borders
                  ? item.district
                    ? "#f2fbff"
                    : "#fff"
                  : item.color
              }
              strokeWidth={props.borders ? (item.district ? 1 : 0.9) : 0.35}
              vectorEffect="non-scaling-stroke"
              opacity={item.muted ? 0.52 : 1}
              aria-label={item.name}
              onPointerEnter={(e) => {
                if (e.pointerType !== "touch")
                  props.onHover(item.id, e.clientX, e.clientY);
              }}
              onPointerLeave={() => props.onHover()}
              onClick={(e) =>
                props.onPick(
                  item.id,
                  e.clientX,
                  e.clientY,
                  (e.nativeEvent as PointerEvent).pointerType === "touch",
                )
              }
            />
          ))}
          {active && (
            <path
              d={path(active.boundary) ?? undefined}
              className="outline"
              fill={active.color}
              fillOpacity=".94"
              stroke="#0788bb"
              strokeWidth="1.8"
              vectorEffect="non-scaling-stroke"
              filter="url(#province-lift)"
            />
          )}
          {items
            .filter(
              (item) => item.id === props.selected && item.id !== active?.id,
            )
            .map((item) => (
              <path
                key={item.id}
                d={path(item.boundary) ?? undefined}
                className="outline"
                fill="none"
                stroke="#087ea6"
                strokeWidth="1.8"
                vectorEffect="non-scaling-stroke"
              />
            ))}
        </g>
      </g>
      {labels.map(({ item, x, y }) => (
        <text
          className="place-label"
          key={item.id}
          x={x}
          y={y}
          textAnchor="middle"
        >
          {item.name}
        </text>
      ))}
    </svg>
  );
}
