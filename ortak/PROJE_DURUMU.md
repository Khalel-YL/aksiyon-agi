# Aksiyon Ağı — Proje Durumu ve Hafıza Özeti

## 1. Proje Özeti ve Değişmez Kurallar
- **Tek Telefon = Tek Kimlik:** Bireysel ve kurumsal hesap ayrımı yoktur; tek telefon numarasıyla tüm panellerde yer alınır (SMS bağlanana kadar geliştirme akışında `telefonToDevEmail` + 6 haneli kod kullanılır, bu akış bozulmaz).
- **Sıfır Sohbet & Aksiyon Kartı Mimarisi:** Serbest sohbet yoktur; tüm iletişim 5 evrensel kalıptaki (`bilgi_duyuru`, `gorev_havuz`, `onay_mutabakat`, `tahsilat_odeme`, `karar_katilim`) yapılandırılmış **Aksiyon Kartları** ile yürür.
- **Kayıt Disiplini:** Geri al/silme yerine **Düzeltme Kaydı** açılır; kritik kartlarda (`onay_mutabakat`, `tahsilat_odeme`) iki adımlı **Karşılıklı Teyit Kilidi** çalışır.
- **Arayüz ve Tema:** Tamamen sade Türkçe etiketler ve koyu tema (`#0F172A` zemin, `#1E293B` kart, `#2563EB` / `#38BDF8` vurgu) korunur.
- **Mimari ve Güvenlik Sınırı:** Giriş noktası `mobil/index.ts` -> `mobil/App.tsx` + `mobil/src/` modülleridir (**Expo Router / `src/app/` kullanılmaz**). `.env` ve `mobil/.env` dosyaları asla okunmaz, değiştirilmez ve Git'e eklenmez.

## 2. Aktif Veritabanı Tabloları ve Supabase RPC'leri
- **Tablolar (`public`):**
  - `kullanicilar`: `id`, `auth_user_id`, `telefon_e164`, `ad_soyad`, `aktif_mi`
  - `paneller`: `id`, `panel_kodu`, `ad`, `bag_tipi` (`yildiz_panel` | `ortak_havuz`), `etiket_basligi`, `gorunurluk`, `dogrulanmis_mi`, `aktif_mi`, `olusturan_kullanici_id`, `olusturulma_tarihi`
  - `panel_uyelikleri`: `panel_id`, `kullanici_id`, `rol`, `sapka_etiketi` (birim/şapka etiketi: örn. `Daire 14`, `Firma Adı` veya şapka kodu), `ayrilma_tarihi` ve yetki bayrakları
  - `kartlar`: `id`, `panel_id`, `gonderen_kullanici_id`, `hedef_kullanici_id`, `kalip`, `durum`, `bildirim_kademesi`, `baslik`, `aciklama`, `tutar`, `para_birimi`, `kapanis_tarihi`, `guncellenme_tarihi`, `olusturulma_tarihi`
  - `kayit_hareketleri`: `id`, `kart_id`, `yapan_kullanici_id`, `kanal`, `aksiyon_etiketi` (`kart_olusturuldu` | `teyit_istendi` | `tamamlandi` | `duzeltme_kaydi`), `aciklama_notu`, `onay_gerektirir_mi`, `karsi_onay_durumu`, `onaylayan_kullanici_id`, `onay_tarihi`, `olusturulma_tarihi`
- **Supabase RPC Fonksiyonları:**
  - `panel_kod_onizle({ p_panel_kodu })`: Davet koduna göre panelin adını, bağ tipini (`yildiz_panel` / `ortak_havuz`) ve `etiket_basligi` bilgisini önizler.
  - `koda_gore_panele_katil({ p_panel_kodu, p_sapka_etiketi })`: Davet kodu ve dinamik birim/şapka etiketi ile panele katılım sağlar.
  - `panel_uyelerini_getir({ p_panel_id })`: Seçili panelin görünür aktif üyelerini `{ kullanici_id, ad_soyad, rol, sapka_etiketi, ben_mi }` olarak döndürür (Yıldız Panelde katılımcı diğer üyeleri görmez).
  - `gorulebilir_panel_etiketleri()`: Kullanıcının görmeye yetkili olduğu `{ panel_id, kullanici_id, sapka_etiketi }` etiket haritasını döndürür.
  - `ortak_panel_kisilerini_getir()`: Kullanıcının görünür panellerdeki kişi adlarını `{ kullanici_id, ad_soyad }` olarak döndürür.

## 3. Tamamlanan Özellikler (Canlıda Çalışanlar)
- Canlı Supabase Auth oturumu, otomatik `kullanicilar` profil eşlemesi ve ilk giriş başlangıç panelleri/kartları.
- **Yıldız Panel ve Birim/Şapka Etiketi Mahremiyeti:** Varsayılan `yildiz_panel` veya `ortak_havuz` modunda `etiket_basligi` tanımlayarak panel oluşturma; `panel_kod_onizle` ile davet kodu önizleme ve dinamik etiketle katılma; panel bazlı üye listesi modalı ve mahremiyet şeritleri.
- Panel üyesi seçerek (`panel_uyelerini_getir`, `Ad Soyad • Etiket`) kişiye hedefli canlı aksiyon kartı oluşturma.
- **Bana Gelenler** sekmesinde yön rozetleri (`Bana Gelen` / `Gönderdiğim`), yön filtreleri, panel bazlı etiketli gönderen/hedef adları (`gorulebilir_panel_etiketleri`, örn. `Ahmet Yılmaz (Daire 14)`) ve panelden tıklayarak filtreleme.
- Kritik kartlarda iki kişilik **Karşılıklı Teyit Kilidi** (`teyit_istendi` başlatan kişinin kendi onayını tamamlayamaması, karşı taraf onayı beklemesi) ve tamamlanan kartlarda **Düzeltme Kaydı** açma.
- Hesap değişiminde / çıkışta tüm panel, üye, etiket haritası, filtre ve modal durumlarının temizlenmesi.

## 4. Klasör ve Modül Yapısı
- `ortak/sistem_anayasasi.md`: Sistemin tam ürün ve güvenlik anayasası.
- `ortak/PROJE_DURUMU.md`: Güncel teknik özet ve hızlı bağlam hafızası.
- `mobil/App.tsx`: Oturum, veri yükleme/mutasyon koordinasyonu ve ana iskelet.
- `mobil/src/supabase.ts`: AsyncStorage destekli Supabase istemcisi.
- `mobil/src/types.ts`: Ortak TypeScript tipleri, arayüzler ve kalıp/şapka/bağ tipi sabitleri.
- `mobil/src/styles.ts`: Ortak koyu tema `StyleSheet` tanımları.
- `mobil/src/utils/helpers.ts`: Saf yardımcı fonksiyonlar (`telefonToDevEmail`, etiket/rol biçimleme, karşılıklı teyit kontrolü).
- `mobil/src/services/veriServisi.ts`: Supabase Auth, tablo sorguları, RPC çağrıları ve başlangıç verisi işlemleri.
- `mobil/src/components/`:
  - `GirisEkrani.tsx`: Tek kimlik giriş/kayıt ekranı.
  - `KartlarSekmesi.tsx`: "Bana Gelenler" sekmesi, yön/panel filtreleri ve etiketli kart listesi.
  - `PanellerSekmesi.tsx`: "Panellerim" sekmesi, bağ tipi/rol/etiket rozetleri ve tıklanabilir panel kartları.
  - `PanelUyeleriModali.tsx`: Panel üyeleri listesi ve Yıldız Panel koruma şeridi modalı.
  - `GecmisSekmesi.tsx`: "Geçmiş" sekmesi (hareket ve düzeltme kayıtları).
  - `YeniKartModali.tsx`: Etiketli üye seçicili yeni aksiyon kartı oluşturma modalı.
  - `YeniPanelModali.tsx`: Bağ tipi ve `etiket_basligi` destekli yeni panel oluşturma modalı.
  - `KodaGoreKatilModali.tsx`: `panel_kod_onizle` önizlemeli ve dinamik etiketli panele katılma modalı.

## 5. Sıradaki Fazlar
1. **Faz 2 — Toplu/Bireysel Tahsilat ve Sessiz Saatler:** Tutarsız toplu / kişiye özel değişkenli tahsilat kartları, bildirim kademeleri ve şapka bazlı sessiz saat kalkanı.
2. **Faz 3 — Süreli QR / Davet Linkleri:** Tek tıkla yenilenebilen süreli davet bağlantıları, QR kodlar ve web köprüsü akışı.
