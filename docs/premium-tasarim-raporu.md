# Premium tasarım — inceleme dalı

Yalnızca `premium-tasarim` dalı. Main'e birleştirilmemeli; önce önizleme onayı alınmalı.

## Tasarım kararları
Orijinal çizgisel yolculuk ve belge illüstrasyonları, sistem fontu yedeği, tek ana renk ve vurgu rengi, görünür klavye odağı, 160–200 ms geçişler, azaltılmış hareket tercihi; mobil menü ve sabit iletişim bağlantıları. Mevcut hizmet metni, iddialar, SEO etiketleri, URL'ler, formlar ve doğrulama dosyaları korunur.

## Fotoğraflar
`/assets/images/ofis-foto.webp` ve `/assets/images/ekip-foto.webp`: nötr renkli yer tutucular, sahte insan/ofis görseli değildir. Bileşenler gizlidir. Gerçek fotoğraf yüklendikten sonra açıklayıcı alt metin verilip bilinçli olarak görünür yapılmalıdır. Yorum bölümü gerçek veri sağlanana kadar gizli tutulur.

## Yayın öncesi kontrol
- Ana sayfa, ülke/vize rehberi, blog, iletişim/form ve hakkımızda.
- 360, 768 ve 1280 px; yatay taşma, tıklanabilir menü, odak sırası, iletişim düğmeleri.
- robots.txt, sitemap.xml, BingSiteAuth.xml, canonical ve JSON-LD.
- Mevcut formlarda gerçek veri göndermeden doğrulama; Lighthouse ölçümü.
- Cloudflare preview ve production ayrımı, main'e merge yok.

Lighthouse skoru ölçülmeden hedefin karşılandığı iddia edilmemelidir.
