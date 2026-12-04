import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Türkiye Atlası", template: "%s | Türkiye Atlası" },
  description:
    "Türkiye’nin il ve ilçe sınırlarını, harita katmanlarını ve nüfus verilerini keşfedin.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
