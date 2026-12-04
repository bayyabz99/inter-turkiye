# Harita motoru

2D motor, TopoJSON'u GeoJSON'a dönüştürür ve D3 konformal konik projeksiyonla SVG yolları üretir. D3 Zoom sürüklemeyi, kaydırma tekerini ve dokunmatik hareketleri yönetir. Etiketler yakınlaştırma ve ekrandaki çakışma kontrolüne göre yerleştirilir.

3D motor aynı projeksiyondan Three.js şekilleri oluşturur. Çok parçalı poligonlar ve iç halkalar korunur. Her il veya ilçe bağımsız kabartma ve sınır nesnesine sahiptir. OrbitControls kamera açısı ve mesafe sınırlarını uygular. Seçim hareketi, kamera hedefini seçilen geometrinin projeksiyon sınırlarından hesaplar.

Ülke görünümü yaklaşık 500 m sadeleştirilmiş ortak topoloji kullanır. İlçeler il seçildikten sonra yaklaşık 30 m toleranslı veriden yüklenir. İki geometri ayrıntı düzeyinin kıyılarda ve il kenarında küçük görsel farkları olabilir. 3D kabartma sabit taban yüksekliği kullanır.
