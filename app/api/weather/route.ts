import { z } from "zod";

const coordinates = z.object({
  lat: z
    .string()
    .regex(/^\d{2}\.\d{2}$/)
    .transform(Number)
    .pipe(z.number().min(35).max(43)),
  lon: z
    .string()
    .regex(/^\d{2}\.\d{2}$/)
    .transform(Number)
    .pipe(z.number().min(25).max(45)),
});
const weather = z.object({
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    relative_humidity_2m: z.number(),
    wind_speed_10m: z.number(),
  }),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = coordinates.safeParse({
    lat: searchParams.get("lat"),
    lon: searchParams.get("lon"),
  });
  if (!parsed.success)
    return Response.json({ error: "Invalid coordinates" }, { status: 400 });
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(parsed.data.lat),
    longitude: String(parsed.data.lon),
    current: "temperature_2m,relative_humidity_2m,wind_speed_10m",
    timezone: "Europe/Istanbul",
  }).toString();
  try {
    const upstream = await fetch(url, {
      next: { revalidate: 1200 },
      signal: AbortSignal.timeout(6000),
    });
    if (!upstream.ok) throw new Error("Upstream error");
    return Response.json(weather.parse(await upstream.json()), {
      headers: {
        "Cache-Control": "public, s-maxage=1200, stale-while-revalidate=1200",
      },
    });
  } catch {
    return Response.json(
      { error: "Weather temporarily unavailable" },
      { status: 503 },
    );
  }
}
