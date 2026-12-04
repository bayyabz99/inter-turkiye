# Türkiye Atlası

Türkiye'nin 81 ilini ve 973 ilçesini OpenStreetMap sınırları ve TÜİK ADNKS nüfus verileriyle keşfetmek için yerel harita uygulaması.

## Çalıştırma

Node.js 22 veya daha yeni bir LTS sürümüyle aşağıdaki komutları çalıştırın. Sabit veri anlık görüntüsü çalışma dizininde bulunur.

```sh
npm ci
npm run dev
```

Harita [localhost:3000/tr/harita](http://localhost:3000/tr/harita) adresinde açılır. Üretim için `npm run build` ve ardından `npm start` komutlarını kullanın. Uçtan uca testler üretim derlemesini ve sistemdeki Google Chrome'u kullanır.

```sh
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

## Proje belgeleri

- [Proje kapsamı](docs/PROJECT_OVERVIEW.md) ve [geliştirme durumu](docs/DEVELOPMENT_STATUS.md)
- [Mimari](docs/ARCHITECTURE.md), [harita motoru](docs/MAP_ENGINE.md) ve [performans](docs/PERFORMANCE.md)
- [Tasarım sistemi](docs/DESIGN_SYSTEM.md)
- [Veri kaynakları](docs/DATA_SOURCES.md), [lisanslar](docs/DATA_LICENSES.md) ve [API entegrasyonları](docs/API_INTEGRATIONS.md)
- [Yayınlama](docs/DEPLOYMENT.md), [yol haritası](docs/ROADMAP.md) ve [değişiklik günlüğü](docs/CHANGELOG.md)
