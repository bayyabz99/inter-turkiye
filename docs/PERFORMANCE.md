# Performans

Ülke haritası kompakt bir TopoJSON dosyası kullanır. İlçe geometrileri il bazında ayrı dosyalardan gelir ve oturum içinde tekrar indirilmez. 3D çizici ve panel grafiği gerektiklerinde yüklenir. Three.js geometrileri sınır nesnesi değişene kadar yeniden kullanılır ve nesne kaldırıldığında serbest bırakılır. GPU piksel oranı en fazla 1,65'tir.

2D etiketleri yakınlaştırma ve çakışma kurallarına göre elenir. 3D ülke görünümünde etiketler başlıca illerle sınırlanır. Büyük ilçelere sahip illerde 3D görünüm seçili ilçeyi etiketler. Geometri işlemlerinin iş parçacığına taşınması ve donanım bazlı kalite profilleri sonraki geliştirmelerdir.
