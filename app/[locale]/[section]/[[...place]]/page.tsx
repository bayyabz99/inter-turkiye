import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { readFile } from "node:fs/promises";
import Atlas from "../../../../components/atlas";
import PopulationChart from "../../../../components/population-chart";
import { boundaryDate, locales, mapUrl, metric, number, placeId, placeName, places, placeUrl, slug, source, type Locale } from "../../../../lib/atlas";
import { boundaryId, decode, path } from "../../../../lib/geometry";
import { messages } from "../../../../lib/messages";

type Params = { locale: Locale; section: string; place?: string[] };
const routes = new Map(locales.flatMap((locale) => [
  [mapUrl(locale), undefined] as const,
  ...places.map((place) => [placeUrl(locale, place), place] as const),
]));
export function generateStaticParams() {
  return [
    ...locales.map((locale) => ({ locale, section: mapUrl(locale).split("/")[2], place: [] })),
    ...places.map((place) => ({ locale: "tr", section: "il", place: [slug(place.province.ad), ...(place.district ? [slug(placeName(place))] : [])] })),
  ];
}
export const revalidate = 86400;

function lookup({ locale, section, place = [] }: Params) {
  const url = "/" + [locale, section, ...place].join("/");
  if (!routes.has(url)) notFound();
  return routes.get(url);
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const input = await params;
  const place = lookup(input);
  const title = place ? placeName(place) : messages(input.locale).title;
  const description = input.locale === "tr" ? title + " · İdari sınırlar ve ADNKS nüfus istatistikleri" : title + " · Administrative boundaries and ADNKS population statistics";
  const languageRoutes = Object.fromEntries(locales.map((locale) => [locale, place ? placeUrl(locale, place) : mapUrl(locale)]));
  return { title, description, alternates: { languages: languageRoutes }, openGraph: { title, description, locale: input.locale, type: "website" } };
}

export default async function AtlasPage({ params }: { params: Promise<Params> }) {
  const input = await params;
  const place = lookup(input);
  const strings = messages(input.locale);
  const dir = input.locale === "ar" ? "rtl" : "ltr";
  if (!place) return <div lang={input.locale} dir={dir}><NextIntlClientProvider locale={input.locale} messages={strings}><Atlas locale={input.locale} /></NextIntlClientProvider></div>;
  const name = placeName(place);
  const topology = JSON.parse(await readFile(place.district ? "public/data/districts/" + place.province.kod + ".json" : "public/data/provinces.json", "utf8"));
  const boundary = decode(topology).find((item) => boundaryId(item) === placeId(place));
  const bounds = boundary && path.bounds(boundary);
  const structured = { "@context": "https://schema.org", "@type": "AdministrativeArea", name, containedInPlace: { "@type": place.district ? "AdministrativeArea" : "Country", name: place.district ? place.province.ad : "Türkiye" } };
  return <NextIntlClientProvider locale={input.locale} messages={strings}>
    <main className="place-page" lang={input.locale} dir={dir}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replaceAll("<", "\\u003c") }} />
      <header>
        <Link href={mapUrl(input.locale)}><Compass size={21} />{strings.title}</Link>
        <Link href={mapUrl(input.locale)}><ArrowLeft size={16} />{strings.country}</Link>
      </header>
      <div className="place-layout">
        <article>
          <span className="plate">{place.province.kod}</span><h1>{name}</h1>
          {place.district && <Link href={placeUrl(input.locale, { province: place.province })}>{place.province.ad}</Link>}
          <div className="stats">{(["population", "area", "density", "growth"] as const).map((mode) => <div key={mode}><small>{strings[mode]}</small><strong>{number(metric(place, mode, 2025), input.locale)} <small>{mode === "area" ? "km²" : mode === "density" ? "/ km²" : mode === "growth" ? "‰" : ""}</small></strong></div>)}</div>
          <PopulationChart place={place} locale={input.locale} year={2025} />
          {!place.district && <section><h2>{strings.district}</h2><div className="place-districts">{place.province.ilceler.map((district) => <Link key={district.osm_id} href={placeUrl(input.locale, { province: place.province, district })}>{placeName({ province: place.province, district })}</Link>)}</div></section>}
        </article>
        <aside>
          {bounds && boundary && <svg role="img" aria-label={name} viewBox={[bounds[0][0] - 12, bounds[0][1] - 12, bounds[1][0] - bounds[0][0] + 24, bounds[1][1] - bounds[0][1] + 24].join(" ")}><path d={path(boundary) ?? undefined} fill="#91c7df" stroke="#2586aa" strokeWidth="1" vectorEffect="non-scaling-stroke" /></svg>}
          <h2>{strings.sources}</h2><p><a href={source}>© OpenStreetMap · Topografya</a><br />ODbL 1.0 · {boundaryDate}</p><p><a href="https://veriportali.tuik.gov.tr/">TÜİK · ADNKS</a></p>
        </aside>
      </div>
    </main>
  </NextIntlClientProvider>;
}
