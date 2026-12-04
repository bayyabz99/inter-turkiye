# Mimari

- `app` dil, harita ve detay rotalarını, metadata ile hava durumu uç noktasını içerir. Türkçe detaylar derleme sırasında oluşturulur. Diğer dillerde detaylar istek sırasında üretilir ve önbelleğe alınır.
- `components` iki harita motorunu, harita kontrollerini, detay panelini ve nüfus grafiğini içerir. Zustand tematik modu, yılı ve katmanları, TanStack Query coğrafi ve canlı veri sorgularını yönetir.
- `lib` idari kayıtlar, arama, metrikler, geometri dönüştürme ve Next-intl mesajlarını içerir. Bölge adları resmî biçimleriyle tutulur.
- `data` arama kataloğunu ve nüfus serilerini, `public/data` sürüme sabitlenmiş TopoJSON dosyalarını barındırır. Geometri ile istatistik OSM kimliği ve plaka kodu üzerinden eşleştirilir.
- `scripts/sync-data.mjs` yayın etiketini indirir, kapsamı ve kimlik eşleşmesini doğrular, sonra yerel dosyaları yeniler.
