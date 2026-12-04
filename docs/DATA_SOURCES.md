# Veri kaynakları

| Veri | Sağlayıcı | Kapsam |
| --- | --- | --- |
| İdari sınırlar ve jeodezik alan | [OpenStreetMap / Topografya v2026.12.0](https://github.com/topografya/veri/tree/v2026.12.0) | 81 il ve 973 ilçe. Güncel veri tarihi `data/catalog.json` dosyasında tutulur. |
| Nüfus ve yıllık artış | [TÜİK ADNKS](https://veriportali.tuik.gov.tr/) ve Topografya eşleştirmesi | İller 2007–2025, ilçeler 2024–2025. Artış binde olarak gösterilir. |
| Hava durumu | [Open-Meteo](https://open-meteo.com/) | İlin sınır kutusu merkezinde güncel sıcaklık, nem ve rüzgâr. |

Yoğunluk, seçilen yılın nüfusunun güncel kaynak alanına bölünmesiyle hesaplanır. Tarihsel değerler güncel idari sınırlar üzerinde gösterilir. İlçe kapsamının dışındaki yıllar eksik veri olarak işaretlenir.

Yeni sürüme geçmek için `npm run data -- vYIL.AY.N` çalıştırın. Betik tüm kaynakları ve kimlik eşleşmelerini doğruladıktan sonra yerel veriyi yazar. Çıktıyı gözden geçirip testleri çalıştırın.

GitHub Actions iş akışı ayda bir en yeni veri etiketini kontrol eder ve doğrulanmış fark için PR açar. Özel GitHub deposunda Actions'ın PR oluşturmasına izin verilmesi gerekir. İş akışı belirli bir etikete karşı elle de çalıştırılabilir.
