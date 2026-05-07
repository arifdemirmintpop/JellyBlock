# JellyMerge — Oyun Tasarım Belgesi

## Genel Bakış

**JellyMerge**, tarayıcı tabanlı bir 3D bulmaca/iptal (cancellation) oyunudur. Oyuncu, 8×8’lik bir ızgara üzerinde 2×2 dörtlü renk düzenine sahip küpler kaydırır; iki kür çarpıştığında eşleşen renk bölümleri birbirini yok eder. Gerıye kalan boş bölümler hayatta kalan renkle genişler. Her hareketten sonra tahta otomatik olarak yeni küpler üreterek oyunu canlı tutar. Amaç; süre dolmadan ekrandaki **siparişleri** (her renkten istenen toplam iptal miktarını) tamamlamaktır.

Oyun Three.js ile render edilir ve tarayıcıda sanal bir telefon çerçevesi içinde sunulur. Türkçe bir arayüze sahiptir.

---

## Temel Hissiyat

| Unsur | Açıklama |
|---|---|
| **Tempo** | Hızlı kararlar, ani combo zincirler — stres ve tatmin dengesi |
| **Görsel ton** | Derin mor-lacivert arka plan, parlak renkli yumuşak bloblar; karanlık ama sevimli |
| **Ses tonu** | Tamamen prosedürel Web Audio sesleri; hafif, arcade benzeri |
| **Kontrol hissi** | Tek kaydırma hareketi; momentum korunur, zincir iptalleri tetiklemek mümkün |
| **Hedef kitle** | Mobil bulmaca oyunu sevenler; renk eşleştirme / strateji tarzı |

---

## Ekranlar ve Akış

```
Uygulama Başlar
      │
      ▼
┌─────────────────────────────────┐
│  Yan Panel (Level Seçimi)       │
│  • 🎲 Rastgele Level            │
│  • ⭐ Özel Level (demo)          │
│  • 📂 Klasör Seç (özel JSON)    │
│  • BÖLÜM 1–10 (dahili levellar) │
└──────────────┬──────────────────┘
               │ Tıkla
               ▼
        Level Yüklenir
        (sahne sıfırlanır,
         yaratıklar & duvarlar
         spawn edilir, sayaç başlar)
               │
               ▼
┌──────────────────────────────────┐
│         Oyun Döngüsü             │
│                                  │
│  Oyuncu kaydırır                 │
│       │                          │
│       ▼                          │
│  Grup kayar → Duvar / Engel?     │
│       │Evet                      │
│       ▼                          │
│  Çarpışma: eşleşen renk bölümleri│
│  karşılıklı iptal edilir (yok)   │
│       │                          │
│       ▼                          │
│  cancelCollision() çalışır       │
│  Boş bölümler → hayatta kalan    │
│  renkle genişletilir (expand)    │
│  Küp tamamen boşaldı → sahneden  │
│  silinir + patlama sesi          │
│  Buz hasarı dağıtılır            │
│       │                          │
│       ▼                          │
│  Tüm yaratıklar temizlendi? ──►  Kazandın  ──► Sonraki Level
│  Sayaç 0? ────────────────────►  Kaybettin ──► Aynı Level (1.5s sonra)
└──────────────────────────────────┘
```

---

## Oyun Mekaniği

### Küp Yapısı (Quad-Renk)
- Her küp, 2×2 dörtlü bir renk düzenine sahiptir: sol-üst, sağ-üst, sol-alt, sağ-alt.
- Bir küp 1 ila 4 farklı renge sahip olabilir.
- Küp tamamen tek renk olabileceği gibi her köşesi farklı renkte de olabilir.

```
┌───┬───┐
│ K │ S │   K = Kırmızı
├───┼───┤   S = Sarı
│ M │ P │   M = Mavi
└───┴───┘   P = Pembe
```

### Kaydırma & Hareket
- Oyuncu, bir küpe en az 30 piksel sürükleyerek hareket komutunu tetikler.
- Seçilen küp ızgara üzerinde kaydırılır.
- Hareket animasyonu yumuşak lerp ile yapılır (%22 / frame).
- Klavyeden `R` tuşu mevcut leveli sıfırlar.

### İptal (Cancellation) Sistemi

Birleşme mekanizması tamamen kaldırılmıştır. Yerine **renk iptali** sistemi gelmiştir:

1. **Çarpışma iptali:** İki küp çarpıştığında, temas eden kenardaki eşleşen renk bölümleri karşılıklı olarak yok edilir.
2. **Genişleme:** Bir küpün renk bölümü silindikten sonra o küpte boş yer kalırsa, küpteki hayatta kalan diğer renk bu boş alanı doldurarak büyür.
3. **Tam silme:** Tüm renk bölümleri iptal edilen küp sahneden tamamen kaldırılır.

**Örnek — Yatay çarpışma (sağ kenar ↔ sol kenar):**

```
Başlangıç:
  ┌───┬───┐    ┌───┬───┐
  │ K │ S │    │ K │ S │
  ├───┼───┤    ├───┼───┤
  │ P │ M │    │ M │ P │
  └───┴───┘    └───┴───┘

Aşama 1 — Sol küpün sağ sütunu ile sağ küpün sol sütunu karşılaşır.
Eşleşen renkler (S↔S ve M↔M değil; S↔K ve P↔M kontrol edilir).
Sol küp sağ sütun: [S, M]  ↔  Sağ küp sol sütun: [K, M]
→ M eşleşiyor: her iki küpten de alt-sağ/alt-sol M bölümü silindi.

  ┌───┬───┐    ┌───┬───┐
  │ K │ S │    │ K │ S │
  ├───┼───┤    ├───┼───┤
  │ P │ ░ │    │ ░ │ P │
  └───┴───┘    └───┴───┘

Aşama 2 — Boş bölümler genişleme ile doldurulur:
Sol küp: alt-sol P, boş alt-sağ'a genişler → alt tüm P.
Sağ küp: alt-sağ P, boş alt-sol'a genişler → alt tüm P.

  ┌───┬───┐    ┌───┬───┐
  │ K │ S │    │ K │ S │
  ├───┼───┤    ├───┼───┤
  │ P │ P │    │ P │ P │
  └───┴───┘    └───┴───┘
```

### Buz Mekaniği
- Donmuş yaratıklar seçilemez ve birleşemez; üzerlerinde yarı saydam mavi bir buz kutusu görünür.
- Her birleşme/çarpışma olayında **tüm** donmuş yaratıkların buz sağlığı 1 azalır — combo oynamak buzu daha hızlı kırar.
- Sağlık 0'a düştüğünde buz kırılır (ses + ölçek animasyonu), yaratık normale döner.
- Buz sağlığı 1–3 arasında olabilir; editor'da `❄1 ❄2 ❄3` ile ayarlanır.

### Sayaç
- Her levelin kendine ait bir süre limiti vardır (30–120 saniye).
- Sayaç, hareket animasyonu süresince **duraklar** — oyuncuyu animasyonu beklemeye zorlamaz.
- 10 saniyenin altında sayaç kırmızıya döner ve parlar.
- Süre dolunca ekranda "BİTTİ!" yazar, level 1.5 saniye sonra yeniden yüklenir.
### Sipariş Sistemi

Her levelin, ekranin üstünde sayıçla birlikte görüntülenen **renk siparişleri** vardır.

```
┌─────────────────────────────────────┐
│  BÖLÜM 3          01:24  │
│  ■■■■ 4   ■■■ 3   ■■ 2  │   (│kırmızı:4│ │mavi:3│ │yeşil:2│)
└─────────────────────────────────────┘
```

- Her sipariş bir renk + adet çiftinden oluşur (örn. Kırmızıdan 4 bölüm, Maviden 5 bölüm).
- Her renk iptal edildiğinde (blast) o rengin sipariş sayısı azalır.
- Bir sipariş 0'a düştüğünde tamamlanmış sayılır (UI'da ✓ işareti).
- **Tüm siparişler tamamlandığında bölüm geçilir** — tahtada kür kalsa bile.
- Siparişler JSON veri formatında `orders` alanıyla tanımlanır (bkz. Level Veri Formatı).
- Rastgele levelda siparişler, seçilen renklerden ve yoğunluğuna göre otomatik üretilir.

### Spawn Sistemi

Her hareketten sonra, tahta üzerine yeni küpler otomatik olarak spawn edilir.

**Spawn sayısı:** Her harekette 1 yeni kür üretilir; kalan sipariş miktarına göre 2'ye çıkabilir.

**Konum seçimi:**
1. Tahta üzerindeki boş hücreler aday olarak listelenir.
2. Oyuncuyu köşeye sıkıştırmamak için, spawn sonrası slide-connectivity kontrolü yapılır (her kür diğerine kayarak ulaşabilmeli).
3. Bu koşulu sağlamayan adaylar elenir.
4. Kalan adaylar arasından **sınır hücreleri öncelikli** seçilir (çevre baskısı vermeden oynama alanı korunur).

**Renk seçimi:**
1. Kalan siparişlerdeki renkler havuza konur (siparişi büyk olan renge daha yüksek öncelik).
2. Spawn kübünün rengi bu havuzdan ağırlıklı rastgele çekilir.
3. Tüm siparişler tamamlanmışsa spawn durmaz; spawn edilen kür rasgele renkle gelir ve sipariş etkilenmez (bonus veya engel olarak tahta canlı kalır).

**Örnek spawn karar ağacı:**
```
Kalan siparişler: Kırmızı×4, Mavi×2
      │
      ▾
 Boş hücreler bul
      │
      ▾
Bağlantıyı koparmayan adaylar
      │
      ▾
Adayı seç (sınır tercihli)
      │
      ▾
Renk havuzundan çek: Kırmızı ağırlık=4, Mavi ağırlık=2
      │
      ▾
Kübü spawn et
```
---

## Görsel Tasarım

### Renk Paleti

| Unsur | Renk |
|---|---|
| Arka plan (üst) | `#1D1B47` — derin lacivert |
| Arka plan (alt) | `#382F82` — canlı mor |
| Zemin karo (koyu) | `#292466` |
| Zemin karo (açık) | `#20205C` |
| Duvarlar | `#4E42AE` metalik mor |
| Yaratık renkleri | Yeşil · Mavi · Kırmızı · Mor · Sarı |
| Buz overlay | `#a5f3fc` (%60 opak açık mavi) |
| Zamanlayıcı (normal) | Sarı |
| Zamanlayıcı (acil) | Kırmızı + parlama |

### 3D Sahne
- **Kamera:** Yüksek perspektif konumu `(0, 19, 4)`, aşağıya bakan izometrik görünüm.
- **Işıklandırma:** Ambient (0.9) + gölge döken directional ışık.
- **Telefon çerçevesi:** 360×740 px sanal telefon gövdesi; notch kesimi, koyu header/footer barlar.

### Küp Görünümü
- Her küp, 2×2 renkli dörtlü bölümden oluşan tek bir 3D gövdedir.
- Her bölüm kendi rengiyle render edilir; bölümler arasında ince koyu bir çizgi (grout) vardır.
- Küpte yalnızca bir renk kaldığında o renk tüm yüzeyi kaplar.
- Göz emoji (`👀`) küpün üzerine CSS div olarak yansıtılır; donunca opaklığı 0.3'e düşer.

### Efektler
- **Patlama:** 18 küçük küp parçacığı yerçekimli parabolik yaylar çizerek dağılır.
- **Hareket izleri:** Blob kayarken rastgele düz izler bırakır, zamanla solar.
- **Buz vurma:** Buz mesh'i kısa süreliğine 1.1× büyür, ardından normale döner.

---

## Ses Tasarımı

Tüm sesler Web Audio API ile prosedürel olarak üretilir — harici ses dosyası yoktur.

| Ses | Dalga | Frekans | Süre |
|---|---|---|---|
| `hit` (çarpışma) | sinüs | 400–600 → 150 Hz | 0.1 s |
| `cancel` (iptal) | sinüs | 300 → 800 Hz | 0.15 s |
| `pop` (tam silme) | üçgen | 600 → 100 Hz | 0.2 s |
| `expand` (genişleme) | sinüs | 500 → 900 Hz | 0.1 s |
| `iceCrack` (buz çatlama) | kare | 800 → 100 Hz | 0.1 s |
| `iceShatter` (buz kırılma) | testere | 1200 → 200 Hz | 0.2 s |

Ses bağlamı ilk dokunuşta lazily başlatılır (tarayıcı politikası).

---

## Level Tasarımı

### Yerleşik Levellar (10 Bölüm)

| Bölüm | Süre | Sipariş Örneği | Zorluk Notları |
|---|---|---|---|
| 1–3 | 30–45 s | 2 renk, 4–6 adet | Basit grid, az renk |
| 4–5 | 60 s | 3 renk, 6–10 adet | Daha fazla renk, sıkışık yerleşim |
| 6–8 | 60–90 s | 3–4 renk, 10–16 adet | Donmuş bloblar eklenir |
| 9–10 | 90–120 s | 4–5 renk, 16–24 adet | Yoğun buz, karmaşık yerleşim |

### Level Veri Formatı (JSON)

Her ızgara hücresi ya bir duvar/boşluk ya da **quad-renk** bir küptür. Küpler `TL/TR/BL/BR` formatında dört köşe rengi ile tanımlanır.

```json
{
  "name": "Özel Level",
  "time": 60,
  "orders": { "R": 4, "B": 5, "G": 3 },
  "grid": [
    "W  W        W        W        W        W        W  W",
    "W  R/R/R/R  B/B/B/B  .        R/B/R/B  .        .  W",
    "W  .        W        B/R/B/R  .        R/R/R/R  .  W",
    "W  B/B/B/B  .        .        W        .        .  W",
    "W  .        R/B/B/R  .        .        B/B/B/B  .  W",
    "W  .        .        W        R/R/R/R  .        .  W",
    "W  .        .        B/R/R/B  .        .        .  W",
    "W  W        W        W        W        W        W  W"
  ]
}
```

**Token tablosu:**

| Token | Anlam |
|---|---|
| `.` | Boş hücre |
| `W` | Duvar |
| `R/R/R/R` | Tek renkli küp (kırmızı) |
| `B/B/B/B` | Tek renkli küp (mavi) |
| `R/B/R/B` | Quad-renkli küp: sol-üst=K, sağ-üst=M, sol-alt=K, sağ-alt=M |
| `R/S/M/P` | Quad-renkli küp: dört farklı renk |

**Renk kodları:** `R` = Kırmızı · `G` = Yeşil · `B` = Mavi · `P` = Mor · `Y` = Sarı

**Buz desteği:** Token sonuna `@N` eklenir (N = 1–3): `R/B/R/B@2`

**`orders` alanı:** Renk kodu → gereken toplam iptal adedi. Rastgele levellarda otomatik üretilir; harici JSON levellarında isteğe bağlıdır (eksikse tüm küplerin temizlenmesi hedeflenir).

### Rastgele Level Üretici
- 2–4 renk seçilir; her renge sipariş adedi otomatik belirlenir.
- Sipariş adetleri renk sayısına ve level zorluğuna göre ölçeklenir.
- Başlangıç küpleri rassal yerleştirilir (slide-connectivity koşulu); siparişlerin en az yarısı kadar kür ön yüklenir.
- ~%12 iç duvar yoğunluğu.
- Dış kenarlar her zaman duvarla çevrilir.

---

## Level Editörü

`editor.html` adresinde bağımsız bir web sayfası olarak çalışır.

**Özellikler:**
- 8×8 tıkla-sürükle boya aracı.
- Küp başına **dörtlü renk seçimi:** seçili hücrenin TL / TR / BL / BR köşelerine ayrı ayrı renk atanabilir.
- Palet: Boş · Duvar · 5 Renk · Buz sağlığı seçici (∅ ❄1 ❄2 ❄3).
- Canlı renk sayacı: her rengin toplam kaç bölümü var ve iptal için çift sayıda mı gösterir.
- Çerçeveyi duvarla doldur / Tümünü temizle kısayolları.
- JSON olarak kaydet (File System API) / JSON yükle.
- Klavye kısayolları: `1` Duvar · `2` Boş · `3–7` Renkler · `Esc` Boş.

---

## Teknik Altyapı

| Katman | Detay |
|---|---|
| Render | Three.js r128, WebGL |
| Fizik | Yok — tüm hareket ızgara hücresi tabanlı |
| Ses | Web Audio API (prosedürel) |
| Dosya I/O | File System Access API + `<a download>` fallback |
| Hedef ekran | 360×740 px sanal telefon gövdesi içinde |
| Dil | Vanilla JS (ES6+), sıfır bağımlılık (Three.js dışında) |

---

## Gelecek Fikirler / Geliştirme Notları

- Daha fazla dahili level (10+).
- Combo çarpanı ile puan sistemi.
- Mobil native port (PWA veya Capacitor).
- Ek engel türleri (kilitli hücreler, ışınlanıcılar vb.).
- Level editöründe önizleme modu.
- Yüksek skor tablosu (yerel depolama).
