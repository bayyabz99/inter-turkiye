"use client";

import { useTranslations } from "next-intl";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { history, number, type Locale, type Place } from "../lib/atlas";

export default function PopulationChart({
  place,
  locale,
  year,
}: {
  place: Place;
  locale: Locale;
  year: number;
}) {
  const t = useTranslations();
  const record = history(place);
  if (!record) return <p>{t("missing")}</p>;
  const data = record.years.map((y, i) => ({
    year: y,
    value: record.population[i],
  }));
  const compact = new Intl.NumberFormat(locale, { notation: "compact" });
  return (
    <section>
      <h3>{t("history")}</h3>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ left: 0, right: 12, top: 10 }}>
            <CartesianGrid vertical={false} stroke="#e7edf0" />
            <XAxis dataKey="year" tick={{ fontSize: 11 }} minTickGap={16} />
            <YAxis
              domain={["auto", "auto"]}
              tickFormatter={(value) => compact.format(value)}
              width={48}
              tick={{ fontSize: 11 }}
            />
            <Tooltip
              formatter={(value) => [
                number(Number(value), locale),
                t("population"),
              ]}
            />
            <Area
              dataKey="value"
              stroke="#137da4"
              fill="#d9eff7"
              strokeWidth={2}
            />
            <ReferenceLine x={year} stroke="#137da4" strokeDasharray="4 3" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <small>TÜİK · ADNKS · {t("boundaries")}</small>
    </section>
  );
}
