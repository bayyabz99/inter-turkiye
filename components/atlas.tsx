"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  useQuery,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Database,
  Globe2,
  Home,
  Layers3,
  LocateFixed,
  MapPin,
  Maximize,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCw,
  Search,
  Settings2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  byId,
  boundaryDate,
  locales,
  mapUrl,
  metric,
  modes,
  number,
  placeId,
  placeName,
  places,
  placeUrl,
  search,
  source,
  years,
  type Locale,
  type Mode,
  type Place,
} from "../lib/atlas";
import { boundaryId, loadBoundaries, type Boundary } from "../lib/geometry";
import { MapSvg } from "./map-svg";
import type { MapCommand, MapItem } from "./map-types";

const MapThree = dynamic(() => import("./map-three"), { ssr: false });
const PopulationChart = dynamic(() => import("./population-chart"), {
  ssr: false,
});
const labels = {
  tr: "Türkçe",
  en: "English",
  de: "Deutsch",
  fr: "Français",
  ar: "العربية",
  ru: "Русский",
  es: "Español",
  zh: "中文",
};
const layerKeys = [
  "provinceLabels",
  "districtLabels",
  "borders",
  "seas",
  "district",
] as const;
type Layer = (typeof layerKeys)[number];
type View = "2D" | "3D";
const useAtlas = create<{
  mode: Mode;
  year: number;
  preferredView: View;
  layers: Record<Layer, boolean>;
  setMode: (mode: Mode) => void;
  setYear: (year: number) => void;
  toggle: (key: Layer) => void;
  rememberView: (view: View) => void;
}>()(
  persist(
    (set) => ({
      mode: "standard",
      year: 2025,
      preferredView: "2D",
      layers: {
        provinceLabels: true,
        districtLabels: true,
        borders: true,
        seas: true,
        district: true,
      },
      setMode: (mode) => set({ mode }),
      setYear: (year) => set({ year }),
      toggle: (key) =>
        set(({ layers }) => ({ layers: { ...layers, [key]: !layers[key] } })),
      rememberView: (preferredView) => set({ preferredView }),
    }),
    { name: "turkiye-atlas-preferences", skipHydration: true },
  ),
);
const standard = [
  "#9ac8df",
  "#b0d7e9",
  "#80b7d3",
  "#a2cee1",
  "#8dbed8",
  "#c2e1ee",
  "#a8cddd",
];
const ramp = ["#d9eff8", "#a5d3e8", "#64adc9", "#3185ac", "#135a82", "#0d405e"];
const unit = (mode: Mode) =>
  mode === "area"
    ? "km²"
    : mode === "density"
      ? "/ km²"
      : mode === "growth"
        ? "‰"
        : "";
const menuMotion = {
  initial: { opacity: 0, y: 5 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 5 },
  transition: { duration: 0.17 },
};

function Weather({ place }: { place: Place }) {
  const tr = useTranslations();
  const [west, south, east, north] = place.province.bbox;
  const query = useQuery({
    queryKey: ["weather", place.province.kod],
    queryFn: async () => {
      const response = await fetch(
        `/api/weather?lat=${((north + south) / 2).toFixed(2)}&lon=${((west + east) / 2).toFixed(2)}`,
      );
      if (!response.ok) throw new Error("weather request failed");
      return response.json();
    },
    staleTime: 900000,
    retry: false,
  });
  return (
    <section>
      <h3>{tr("weather")}</h3>
      <p>
        {query.isPending
          ? tr("loading")
          : query.data
            ? `${query.data.current.temperature_2m} °C · ${query.data.current.wind_speed_10m} km/h · ${query.data.current.relative_humidity_2m}%`
            : tr("error")}
      </p>
      <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
        Open-Meteo <ArrowUpRight size={12} />
      </a>
    </section>
  );
}

function AtlasContent({ locale }: { locale: Locale }) {
  const t = useTranslations();
  const { mode, year, layers, setMode, setYear, toggle } = useAtlas();
  const [view, setView] = useState<View>("2D");
  useEffect(() => {
    let active = true;
    void Promise.resolve(useAtlas.persist?.rehydrate()).then(() => {
      if (
        active &&
        useAtlas.getState().preferredView === "3D" &&
        webglAvailable()
      )
        setView("3D");
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    try {
      window.localStorage.setItem("turkiye-atlas-language", locale);
    } catch {}
  }, [locale]);
  const [selected, setSelected] = useState<Place>();
  const [hover, setHover] = useState<{
    id: number;
    x: number;
    y: number;
    touch?: boolean;
  }>();
  const [command, setCommand] = useState<MapCommand>({
    type: "fit",
    revision: 0,
    fit: 0,
    angle: 0,
  });
  const [menu, setMenu] = useState("");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [scale, setScale] = useState<number | null>(null);
  const [tab, setTab] = useState("overview");
  const [notice, setNotice] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const searchField = useRef<HTMLInputElement>(null);
  const selectedId = selected ? placeId(selected) : undefined;
  const country = useQuery({
    queryKey: ["provinces"],
    queryFn: () => loadBoundaries(),
    staleTime: Infinity,
  });
  const provinceCode = selected?.province.kod;
  const districts = useQuery({
    queryKey: ["districts", provinceCode],
    queryFn: () => loadBoundaries(provinceCode),
    enabled: Boolean(provinceCode && layers.district),
    staleTime: Infinity,
  });
  const results = useMemo(() => search(query), [query]);
  const values = places
    .filter((place) =>
      selected && layers.district
        ? place.district && place.province.kod === provinceCode
        : !place.district,
    )
    .map((place) => metric(place, mode, year))
    .filter((value): value is number => value !== null);
  const min = values.length ? Math.min(...values) : null;
  const max = values.length ? Math.max(...values) : null;
  const items = useMemo(() => {
    const asItem = (boundary: Boundary, district: boolean): MapItem => {
      const id = boundaryId(boundary);
      const place = byId.get(id)!;
      const value = metric(place, mode, year);
      const colorIndex =
        mode === "growth" || min == null || max == null || value == null
          ? value == null
            ? 0
            : Math.floor(
                ((value - (min ?? 0)) / ((max ?? 0) - (min ?? 0) || 1)) * 5,
              )
          : Math.floor(
              Math.sqrt(Math.max(0, (value - min) / (max - min || 1))) * 5,
            );
      return {
        boundary,
        id,
        district,
        name: placeName(place),
        muted:
          !district &&
          Boolean(provinceCode && provinceCode !== place.province.kod),
        color:
          mode === "standard"
            ? standard[(id * 13) % standard.length]
            : value == null
              ? "#dce1e4"
              : ramp[Math.max(0, Math.min(5, colorIndex))],
      };
    };
    return [
      ...(country.data ?? []).map((boundary) => asItem(boundary, false)),
      ...(layers.district ? (districts.data ?? []) : []).map((boundary) =>
        asItem(boundary, true),
      ),
    ];
  }, [
    country.data,
    districts.data,
    layers.district,
    max,
    min,
    mode,
    provinceCode,
    year,
  ]);
  const focus = items.some((item) => item.id === selectedId)
    ? selectedId
    : selected?.province.osm_id;
  const hovered = hover ? byId.get(hover.id) : undefined;
  const pick = useCallback((place?: Place) => {
    setSelected(place);
    setHover(undefined);
    setSearchOpen(false);
    setQuery("");
    setTab("overview");
    setMenu("");
    if (!place)
      setCommand((previous) => ({
        type: "fit",
        revision: previous.revision + 1,
        fit: previous.fit + 1,
        angle: 0,
      }));
  }, []);
  const fire = (type: MapCommand["type"]) =>
    setCommand((previous) => ({
      ...previous,
      type,
      revision: previous.revision + 1,
      angle:
        type === "rotate"
          ? (previous.angle + 30) % 360
          : type === "north"
            ? 0
            : previous.angle,
    }));
  const step = useCallback(
    (direction: number) =>
      setYear(Math.min(2025, Math.max(2007, year + direction))),
    [year, setYear],
  );
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(
      () => setYear(year >= 2025 ? 2007 : year + 1),
      1100 / speed,
    );
    return () => window.clearInterval(timer);
  }, [playing, speed, year, setYear]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (
        (event.key === "k" && (event.metaKey || event.ctrlKey)) ||
        (event.key === "/" &&
          !["INPUT", "SELECT", "TEXTAREA"].includes(
            (event.target as HTMLElement).tagName,
          ))
      ) {
        event.preventDefault();
        searchField.current?.focus();
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
        setMenu("");
        setHover(undefined);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const showMenu = (key: string) => {
    setMenu(menu === key ? "" : key);
    setSearchOpen(false);
  };
  const selectView = (value: View) => {
    if (value === "3D" && !webglAvailable()) {
      setNotice(
        locale === "tr"
          ? "Bu tarayıcıda WebGL 2 kullanılamıyor."
          : "WebGL 2 is unavailable in this browser.",
      );
      return;
    }
    setNotice("");
    setView(value);
    useAtlas.getState().rememberView(value);
  };
  const iconButton = (
    title: string,
    icon: React.ReactNode,
    action: () => void,
  ) => (
    <button
      type="button"
      className="icon-btn"
      aria-label={title}
      title={title}
      onClick={action}
    >
      {icon}
    </button>
  );
  const Map = view === "2D" ? MapSvg : MapThree;
  return (
    <main
      className="atlas"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === "Escape") searchField.current?.blur();
      }}
    >
      <div className="map-stage">
        <Map
          items={items}
          focus={focus}
          selected={selectedId}
          hovered={hover?.id}
          borders={layers.borders}
          provinceLabels={layers.provinceLabels}
          districtLabels={layers.districtLabels}
          seas={layers.seas}
          seaNames={
            locale === "tr"
              ? ["KARADENİZ", "EGE DENİZİ", "AKDENİZ"]
              : ["BLACK SEA", "AEGEAN SEA", "MEDITERRANEAN SEA"]
          }
          panel={Boolean(selected)}
          command={command}
          onScale={setScale}
          onHover={(id, x = 0, y = 0) =>
            setHover((previous) =>
              previous?.touch ? previous : id ? { id, x, y } : undefined,
            )
          }
          onPick={(id, x = 0, y = 0, touch) => {
            if (touch) {
              setHover({ id, x, y, touch });
              return;
            }
            pick(byId.get(id));
          }}
        />
      </div>
      <header className="topbar">
        <button className="brand" onClick={() => pick()}>
          <span className="brand-icon">
            <Compass size={24} strokeWidth={1.7} />
          </span>
          <span>{t("title")}</span>
        </button>
        <div className="search-wrap">
          <div className="search-field">
            <Search size={17} />
            <input
              ref={searchField}
              type="search"
              placeholder={t("search")}
              value={query}
              aria-label={t("search")}
              onFocus={() => {
                setSearchOpen(true);
                setMenu("");
              }}
              onChange={(e) => {
                setQuery(e.target.value);
                setCursor(0);
                setSearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setCursor(
                    Math.min(
                      Math.max(0, results.length - 1),
                      Math.max(0, cursor + (e.key === "ArrowDown" ? 1 : -1)),
                    ),
                  );
                }
                if (e.key === "Enter" && results[cursor]) pick(results[cursor]);
              }}
            />
            <kbd>/</kbd>
          </div>
          <AnimatePresence>
            {searchOpen && query && (
              <motion.div className="popover search-results" {...menuMotion}>
                {results.length ? (
                  results.map((place, index) => (
                    <button
                      key={placeId(place)}
                      className={index === cursor ? "active-result" : ""}
                      onClick={() => pick(place)}
                    >
                      <MapPin size={16} />
                      <span>
                        {placeName(place)}
                        <small>
                          {place.district
                            ? `${t("district")} · ${place.province.ad}`
                            : `${t("province")} · ${place.province.kod}`}
                        </small>
                      </span>
                    </button>
                  ))
                ) : (
                  <p>{t("noResults")}</p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="top-actions">
          <button
            className="toolbar-btn language"
            aria-expanded={menu === "language"}
            onClick={() => showMenu("language")}
          >
            <Globe2 size={17} />
            <span>{locale.toUpperCase()}</span>
            <ChevronDown size={13} />
          </button>
          <div className="segmented" aria-label="2D / 3D">
            {(["2D", "3D"] as const).map((value) => (
              <button
                key={value}
                aria-pressed={view === value}
                onClick={() => selectView(value)}
              >
                {value}
              </button>
            ))}
          </div>
          {iconButton(t("settings"), <Settings2 size={18} />, () =>
            showMenu("settings"),
          )}
          <button
            className="icon-btn"
            aria-label={t("fullscreen")}
            title={t("fullscreen")}
            onClick={() => {
              const action = document.fullscreenElement
                ? document.exitFullscreen()
                : root.current?.requestFullscreen?.();
              if (action) void action.catch(() => setNotice(t("error")));
            }}
          >
            <Maximize size={17} />
          </button>
        </div>
      </header>
      <AnimatePresence>
        {menu === "language" && (
          <motion.div className="popover upper-menu" {...menuMotion}>
            {locales.map((language) => (
              <Link
                key={language}
                href={mapUrl(language)}
                aria-current={locale === language ? "page" : undefined}
              >
                {labels[language]}
              </Link>
            ))}
          </motion.div>
        )}
        {menu === "settings" && (
          <motion.div className="popover upper-menu" {...menuMotion}>
            <h3>{t("settings")}</h3>
            {layerKeys.map((key) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={layers[key]}
                  onChange={() => toggle(key)}
                />
                {t(key)}
              </label>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="breadcrumbs">
        <button onClick={() => pick()}>
          <Home size={14} />
          {t("country")}
        </button>
        {selected && (
          <>
            <ChevronRight size={13} />
            <button onClick={() => pick({ province: selected.province })}>
              {selected.province.ad}
            </button>
            {selected.district && (
              <>
                <ChevronRight size={13} />
                <span>{placeName(selected)}</span>
              </>
            )}
          </>
        )}
      </div>
      {(notice ||
        country.isPending ||
        country.isError ||
        (selected && layers.district && districts.isError)) && (
        <div className="map-status" role="status">
          {notice || (country.isPending ? t("loading") : t("error"))}{" "}
          {(country.isError || districts.isError) && (
            <button
              onClick={() =>
                void (country.isError ? country.refetch() : districts.refetch())
              }
            >
              {t("retry")}
            </button>
          )}
        </div>
      )}
      <div className="map-options">
        <AnimatePresence>
          {menu === "mode" && (
            <motion.div className="popover lower-menu" {...menuMotion}>
              <h3>{t("mode")}</h3>
              {modes.map((item) => (
                <button
                  key={item}
                  aria-pressed={mode === item}
                  onClick={() => {
                    setMode(item);
                    setMenu("");
                  }}
                >
                  {t(item)}
                </button>
              ))}
            </motion.div>
          )}
          {menu === "layers" && (
            <motion.div className="popover lower-menu" {...menuMotion}>
              <h3>{t("layers")}</h3>
              {layerKeys.map((key) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={layers[key]}
                    onChange={() => toggle(key)}
                  />
                  {t(key)}
                </label>
              ))}
            </motion.div>
          )}
          {menu === "sources" && (
            <motion.div
              className="popover lower-menu source-menu"
              {...menuMotion}
            >
              <h3>{t("sources")}</h3>
              <a href={source} target="_blank" rel="noreferrer">
                OpenStreetMap · Topografya <ArrowUpRight size={13} />
              </a>
              <small>ODbL 1.0 · {boundaryDate}</small>
              <a
                href="https://veriportali.tuik.gov.tr/"
                target="_blank"
                rel="noreferrer"
              >
                TÜİK · ADNKS <ArrowUpRight size={13} />
              </a>
              <small>
                {year} · {t("boundaries")}
              </small>
            </motion.div>
          )}
        </AnimatePresence>
        {mode !== "standard" && (
          <div className="legend">
            <div>
              <strong>{t(mode)}</strong>
              <small>
                {mode === "area" ? boundaryDate : year} ·{" "}
                {mode === "area" ? "OSM" : "TÜİK"}
              </small>
            </div>
            <span className="ramp" />
            <div>
              <span>
                {number(min, locale)} {unit(mode)}
              </span>
              <span>
                {number(max, locale)} {unit(mode)}
              </span>
            </div>
            <small>
              <i />
              {t("missing")}
            </small>
          </div>
        )}
        {mode !== "standard" && mode !== "area" && (
          <div className="timeline">
            <div>
              <button
                aria-label={t(playing ? "pause" : "play")}
                onClick={() => setPlaying(!playing)}
              >
                {playing ? <Pause size={15} /> : <Play size={15} />}
              </button>
              <button aria-label="−1" onClick={() => step(-1)}>
                <ChevronLeft size={15} />
              </button>
              <strong>{year}</strong>
              <button aria-label="+1" onClick={() => step(1)}>
                <ChevronRight size={15} />
              </button>
              <select
                aria-label={t("play")}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
              >
                {[0.5, 1, 2].map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}×
                  </option>
                ))}
              </select>
            </div>
            <input
              type="range"
              min={years[0]}
              max={years.at(-1)}
              value={year}
              aria-label={t("year")}
              onChange={(e) => setYear(Number(e.target.value))}
            />
          </div>
        )}
        <div className="map-actions">
          <button
            className="toolbar-btn mode-button"
            onClick={() => showMenu("mode")}
            aria-expanded={menu === "mode"}
          >
            <span className="mode-symbol">
              <Layers3 size={17} />
            </span>
            <span>
              {t("mode")}
              <strong>{t(mode)}</strong>
            </span>
            <ChevronDown size={14} />
          </button>
          <button
            className="toolbar-btn"
            onClick={() => showMenu("layers")}
            aria-expanded={menu === "layers"}
          >
            <Layers3 size={17} />
            <span>{t("layers")}</span>
          </button>
          {iconButton(t("sources"), <Database size={16} />, () =>
            showMenu("sources"),
          )}
        </div>
      </div>
      <div className={`navigation ${selected ? "shifted" : ""}`}>
        {iconButton(
          t("north"),
          <Compass
            size={22}
            style={{ transform: `rotate(${command.angle}deg)` }}
          />,
          () => fire("north"),
        )}
        <div className="nav-stack">
          {iconButton(t("zoomIn"), <Plus size={20} />, () => fire("in"))}
          {iconButton(t("zoomOut"), <Minus size={20} />, () => fire("out"))}
        </div>
        {iconButton(t("rotate"), <RotateCw size={17} />, () => fire("rotate"))}
        {iconButton(t("reset"), <LocateFixed size={19} />, () => pick())}
      </div>
      <div className="map-credit">
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap
        </a>
        {scale && (
          <span
            className="scale-bar"
            style={{
              width: Math.max(
                25,
                Math.min(84, (scale > 1 ? 100 : scale > 0.25 ? 25 : 5) / scale),
              ),
            }}
          >
            {scale > 1 ? 100 : scale > 0.25 ? 25 : 5} km
          </span>
        )}
      </div>
      <AnimatePresence>
        {selected && (
          <motion.aside
            className="detail"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            aria-label={placeName(selected)}
          >
            <div className="detail-heading">
              <div>
                <span className="plate">{selected.province.kod}</span>
                <h1>{placeName(selected)}</h1>
                <p>
                  {selected.district ? selected.province.ad : t("province")}
                </p>
              </div>
              {iconButton(t("close"), <X size={19} />, () => pick())}
            </div>
            <div className="detail-tabs">
              {[
                "overview",
                "population",
                ...(!selected.district ? ["weather"] : []),
              ].map((item) => (
                <button
                  key={item}
                  aria-pressed={tab === item}
                  onClick={() => setTab(item)}
                >
                  {t(item)}
                </button>
              ))}
            </div>
            <div className="detail-body">
              {tab === "weather" ? (
                <Weather place={selected} />
              ) : tab === "population" ? (
                <PopulationChart place={selected} locale={locale} year={year} />
              ) : (
                <>
                  <div className="stats">
                    {(["population", "area", "density", "growth"] as const).map(
                      (item) => (
                        <div key={item}>
                          <small>{t(item)}</small>
                          <strong>
                            {number(metric(selected, item, year), locale)}{" "}
                            <small>{unit(item)}</small>
                          </strong>
                        </div>
                      ),
                    )}
                  </div>
                  {!selected.district && (
                    <section>
                      <h3>
                        {t("district")}{" "}
                        <span>{selected.province.ilceler.length}</span>
                      </h3>
                      <div className="district-list">
                        {selected.province.ilceler.map((district) => (
                          <button
                            key={district.osm_id}
                            onClick={() =>
                              pick({ province: selected.province, district })
                            }
                          >
                            {placeName({
                              province: selected.province,
                              district,
                            })}
                            <ChevronRight size={14} />
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}
              <Link className="detail-link" href={placeUrl(locale, selected)}>
                {t("details")} <ArrowUpRight size={16} />
              </Link>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
      {hover && hovered && (
        <div
          className={`hover-card ${hover.touch ? "touch" : ""}`}
          style={
            hover.touch
              ? undefined
              : {
                  left: Math.max(
                    12,
                    Math.min(hover.x + 14, window.innerWidth - 230),
                  ),
                  top: Math.max(
                    74,
                    Math.min(hover.y + 15, window.innerHeight - 170),
                  ),
                }
          }
        >
          <div>
            <span className="plate">{hovered.province.kod}</span>
            <strong>{placeName(hovered)}</strong>
            {hover.touch &&
              iconButton(t("close"), <X size={16} />, () =>
                setHover(undefined),
              )}
          </div>
          <dl>
            <dt>
              {t("population")} · {year}
            </dt>
            <dd>{number(metric(hovered, "population", year), locale)}</dd>
            <dt>{t("area")}</dt>
            <dd>{number(metric(hovered, "area", year), locale)} km²</dd>
            <dt>{t("density")}</dt>
            <dd>{number(metric(hovered, "density", year), locale)} / km²</dd>
            {!hovered.district && (
              <>
                <dt>{t("district")}</dt>
                <dd>{hovered.province.ilceler.length}</dd>
              </>
            )}
          </dl>
          {hover.touch && (
            <button className="detail-link" onClick={() => pick(hovered)}>
              {t("overview")} <ChevronRight size={15} />
            </button>
          )}
        </div>
      )}
    </main>
  );
}
function webglAvailable() {
  const context = document.createElement("canvas").getContext("webgl2");
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return Boolean(context);
}
export default function Atlas({ locale }: { locale: Locale }) {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <AtlasContent locale={locale} />
    </QueryClientProvider>
  );
}
