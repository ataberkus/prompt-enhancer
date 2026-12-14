# Prompt Enhancer test kılavuzu

Kaynak klasöründe, `package.json` dosyasının bulunduğu yerde bir terminal aç. Node.js 20 veya üzeri ve npm yeterli. Ek paket kurman gerekmiyor.

## 1. Çevrimdışı kontroller

```sh
npm test
npm run test:live -- --list
```

İlk komut sekiz modun kayıtlarını, komutları, görsel işleme ve geri alma davranışını denetler. Gerçek model ve sistem panosu kullanmaz. Sonuçta başarısız test sayısı sıfır olmalı. İkinci komut beş Türkçe taslağı listeler ve model çağrısı yapmaz.

Başka eklentilere yöneltilen komutları bu testler kapsıyor. Örneğin `$other:enhance-game` Codex geçmişinde kalmalı, `/another-plugin:enhance-game` Antigravity CLI tarafından Prompt Enhancer'a yönlendirilmemeli.

## 2. İsteğe bağlı canlı kalite kontrolü

Seçtiğin komut satırı aracında oturum aç. Varsayılan araç Codex. `PROMPT_ENHANCER_ENGINE` tanımlıysa o araç kullanılır. Her deneme bir geliştirme isteği gönderir ve ücret doğurabilir. Aşağıdaki komutlardan ihtiyacına uygun olanı seç.

| Kapsam | Komut |
| --- | --- |
| Yalnızca Video | `npm run test:live -- --mode=video` |
| Beş modun tamamı | `npm run test:live` |
| Claude ile yalnızca Design | `npm run test:live -- --engine=claude --mode=design` |

`--mode` için `video`, `design`, `game`, `polish` veya `3d` seçebilirsin. `--engine` için `codex`, `claude`, `omp` veya `antigravity` kullan. Gerekirse [araç ayarlarından](hosts.md) yürütülebilir dosyayı, modeli ve düşünme düzeyini belirle.

Her örnek ayrı bir geçici klasörde çalışır. Design ve Polish için küçük birer HTML dosyası hazırlanır. Araç geliştirilmiş istemi kaydeder. Kodu çalıştırmaz, video üretmez ve sonucu otomatik olarak puanlamaz. Video örneğinde önizleme ayarı özellikle açık bırakılır. Taslaktaki “render alma” sınırı yine de korunmalı.

Terminalde belirtilen `.prompt-enhancer-results/` klasöründeki Markdown raporunu aç. Her yanıtın Türkçe olduğunu, istenen kapsamı koruduğunu ve yanındaki ölçütleri karşıladığını kontrol et. İlk hatada sonraki istekler durur. Önceki sonuçlar dosyada kalır. Sorunu giderdikten sonra tek modu yeniden deneyebilirsin.

| Mod | Değerlendirilecek sonuç |
| --- | --- |
| Video | 6 saniye × 24 fps, 144 karelik sessiz döngü. İlk kare sonda yinelenmemeli. Teslim yalnızca kaynak kodu olmalı. |
| Design | Dar ekranda uzun Türkçe film adı ve seans saati birlikte okunabilmeli. Diğer ekranlar korunmalı. |
| Game | Tek tuşun uçuşu nasıl etkilediği, oyuncunun hatayı nasıl fark ettiği ve yeniden nasıl deneyeceği anlaşılmalı. |
| Polish | Kaydet düğmesinin durum değişiklikleri ve hata sonrası davranışı tarif edilmeli. Araç çubuğuna özellik eklenmemeli. |
| 3D | Fincanın kulp açıklığı, duvar kalınlığı, ölçeği ve malzemesi ele alınmalı. Tek teslim GLB olmalı. |

## 3. Gerçek kısayollar ve pano

[Kurulum kılavuzuna](hosts.md) göre güncel sürümü yükle. omp'de tek oturum için proje kökünde `omp -e .` çalıştırabilirsin. Antigravity IDE için hazır VSIX dosyasını yükle veya `npm run vsix` ile oluşturup yükledikten sonra pencereyi yeniden başlat. Bu adımlardaki geliştirmeler model kullanabilir. Pano değişeceği için örnek metinlerle çalış.

| Deneme | Beklenen davranış |
| --- | --- |
| omp'de bir taslakla **Alt+Shift+F** ve ardından **Alt+Shift+R** | İlk sonuç hazır olunca ikinci tuşa bas. Önce Video, sonra Polish çalışmalı. Ham yapıştırma veya plan modu devreye girmemeli. |
| IDE'de bir metni seçip **Alt+Shift+D** ile geliştir. Çıkan metni seçip menüden Polish'i çalıştır. | **Alt+Shift+P** ile değiştirilmemiş Polish sonucunu geri aldığında Design sonucu gelmeli. Başka bir satırı seçip aynı modu çalıştırınca önceki satır korunmalı. |
| Bir geliştirme sürerken farklı modun kısayoluna bas. | İlk iş devam etmeli. Aynı modun kısayolu işi iptal etmeli. |
| IDE'de seçim yokken **Alt+Shift+V** ile kısa bir taslağı geliştir. | Sonuç değiştiyse bildirim açıkken aynı tuşa tekrar bas. Panoya ilk taslak dönmeli. Başka metin kopyalayıp eski bildirimde **Restore Draft** seçersen yeni metin korunmalı. |
| IDE veya Codex'te `Renk [Image #1] düzen [Image #2]` taslağını Design ile dene. | Ayrı dosya yolları istenmeli. Gerçek dosyalarla `Renk renk.png düzen duzen.png` yazdığında iki referans da korunmalı. |

Model taslağı zaten yeterli bulup aynen geri verirse geri alınacak bir değişiklik oluşmaz. Geri alma denemesi için daha kısa bir taslak kullan.
