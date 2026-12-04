"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { locales, mapUrl, type Locale } from "../lib/atlas";

export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    let locale: Locale = "tr";
    try {
      const stored = window.localStorage.getItem("turkiye-atlas-language");
      locale = locales.find((item) => item === stored) ?? locale;
    } catch {}
    router.replace(mapUrl(locale));
  }, [router]);
  return (
    <noscript>
      <Link href="/tr/harita">Türkiye Atlası</Link>
    </noscript>
  );
}
