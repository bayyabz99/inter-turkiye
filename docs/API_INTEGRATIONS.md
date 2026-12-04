# API entegrasyonları

`/api/weather`, Türkiye çevresiyle sınırlı iki ondalık basamaklı koordinat alır. Open-Meteo yanıtı Zod ile doğrulanır. Sunucu ve CDN önbelleği 20 dakika, istemci önbelleği 15 dakikadır. Altı saniye içinde geçerli yanıt alınamazsa panel geçici hizmet hatasını gösterir. Harita ve TÜİK istatistikleri yerel dosyalarla çalışmaya devam eder.

Mevcut sorgu konumu il sınır kutusunun merkezidir. Bu konum il merkezinin meteoroloji istasyonu olarak etiketlenmez. İlçe, tahmin, tarihsel iklim, hava kalitesi ve deprem sorguları henüz bağlı değildir.
