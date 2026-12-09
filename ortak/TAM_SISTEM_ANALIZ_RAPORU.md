# Aksiyon Ağı — Tam Sistem, Kod, Bileşen ve Altyapı X-Ray Analiz Raporu

**Tarih:** 9 Aralık 2026  
**Kapsam:** %100 Salt-Okunur Denetim (hiçbir uygulama kodu, SQL veya git durumu değiştirilmedi)  
**Ana Repo:** `Khalel-YL/aksiyon-agi` (`main` @ `dae9ad8`) | **Public Web Vitrini:** `Khalel-YL/aksiyon-agi-web` (`main` @ `e4ef151`)

---

## KATMAN 1 — Git, Dallar (Branches), Depo ve Dağıtım Hijyeni

### 1.1 Git Durumu & Dallar
- **Yerel ve Uzak Dallar:** Yalnızca `main` ve `remotes/origin/main` mevcut. Eski/atıl (stale) dal yok.
- **Tag'ler:** Henüz sürüm etiketi (`git tag`) oluşturulmamış.
- **Çalışma Dizini:** `git status -s` temiz; yalnızca untracked `supabase/.temp/` (Supabase CLI geçici dosyaları) var.
- **`aksiyon-agi` ↔ `aksiyon-agi-web` Eşleşmesi:** `docs/` son olarak `cf8f17d` ile güncellendi ve `aksiyon-agi-web` (`e4ef151`) ile birebir güncel.

### 1.2 `mobil/app.json` & `mobil/eas.json` Analizi
- **Profiller (`eas.json`):** `development` (`developmentClient: true`, `internal`), `preview` (`internal`, Android `buildType: apk`), `production` (`autoIncrement: true`).
- **Sürümleme (`app.json`):** `version: "1.0.0"`, `runtimeVersion.policy: "appVersion"` (`1.0.0`). `android.versionCode` ve `ios.buildNumber` `app.json`'da sabit değil (`production` profilinde EAS `autoIncrement: true` yönetecek).
- **İzinler:**
  - İzin verilen: `CAMERA`, `POST_NOTIFICATIONS`, `VIBRATE`.
  - Engellenen (`blockedPermissions`): `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`.
  - Deep link `scheme`: `aksiyonagi`.
  - `googleServicesFile`: `./google-services.json` (diskte mevcut: `True`).
- **Asset Boyut ve Çözünürlükleri (`mobil/assets/`):**

| Dosya | Çözünürlük | Boyut (KB) | Not |
| :--- | :--- | :--- | :--- |
| `icon.png` | 1024×1024 px | 384,27 KB | Google Play / iOS uyumlu |
| `splash-icon.png` | 1024×1024 px | 17,14 KB | Uygun |
| `android-icon-foreground.png` | 512×512 px | 76,95 KB | Uygun (1024×1024 önerilebilir) |
| `android-icon-background.png` | 512×512 px | 17,14 KB | Uygun |
| `android-icon-monochrome.png` | 432×432 px | 4,04 KB | Uygun |
| `favicon.png` | 48×48 px | 1,10 KB | Uygun |

### 1.3 `mobil/package.json` Bağımlılık Analizi
- **Dependencies (23 paket):**
  - `expo-updates` (~58.0.23): Kodda doğrudan import edilmez, Expo OTA runtime/manifest tarafından kullanılır (gerekli).
  - **`expo-status-bar` (~58.0.5):** `mobil/src/` ve `mobil/App.tsx` içinde hiç import edilmemiş (gereksiz/kullanılmayan paket adayı).
  - Diğer 21 bağımlılık (`@expo/vector-icons`, `@react-native-async-storage/async-storage`, `@supabase/supabase-js`, `buffer`, `expo`, `expo-blur`, `expo-camera`, `expo-clipboard`, `expo-constants`, `expo-device`, `expo-haptics`, `expo-image-manipulator`, `expo-image-picker`, `expo-linear-gradient`, `expo-linking`, `expo-notifications`, `jpeg-js`, `react`, `react-native`, `react-native-qrcode-svg`, `react-native-svg`) aktif olarak import edilmektedir.
- **DevDependencies (6 paket):** `@testing-library/react-native` (^14.1.1), `@types/jest`, `@types/react`, `jest`, `jest-expo`, `typescript` (~6.0.3).

---

## KATMAN 2 — Kod Tabanı Envanteri, Modülerlik ve Ölü Kod (Dead Code)

### 2.1 Klasör Bazlı Dağılım
| Klasör / Dosya | Dosya Sayısı | Toplam Satır | Toplam Boyut (KB) |
| :--- | :---: | :---: | :---: |
| `mobil/App.tsx` | 1 | 2.302 | 73,66 KB |
| `mobil/src/` | 66 | 39.163 | 1.229,21 KB |
| `supabase/` (`.temp` hariç) | 38 | 21.280 | 637,44 KB |
| `docs/` | 4 | 768 | 31,43 KB |
| `mobil/testler/` (`ekranlar` hariç) | 17 | 3.889 | 142,46 KB |

### 2.2 En Büyük 15 Dosya (`75 KB` Sınırı Risk Analizi)
| # | Dosya Yolu | Satır | Boyut (KB) | 75 KB Riski |
| :---: | :--- | :---: | :---: | :--- |
| 1 | `mobil/src/components/KurumsalOzetSekmesi.tsx` | 2.218 | 74,10 KB | **YÜKSEK (>74 KB)** |
| 2 | `mobil/App.tsx` | 2.302 | 73,66 KB | **YÜKSEK (>73 KB)** |
| 3 | `mobil/src/components/KartDetayModali.tsx` | 2.109 | 70,61 KB | **YÜKSEK (>70 KB)** |
| 4 | `supabase/24_paket8_tam_onarim_ve_guvenlik.sql` | 2.179 | 63,35 KB | Orta (SQL) |
| 5 | `mobil/src/services/veriServisi.ts` | 1.992 | 62,86 KB | **ORTA-YÜKSEK (>60 KB)** |
| 6 | `mobil/src/components/YeniKartModali.tsx` | 1.869 | 62,09 KB | **ORTA-YÜKSEK (>60 KB)** |
| 7 | `mobil/src/components/KartlarSekmesi.tsx` | 1.642 | 53,01 KB | Normal |
| 8 | `mobil/testler/aksiyon-testi.mjs` | 1.320 | 50,98 KB | Test |
| 9 | `mobil/src/components/IzoleKartDetayModali.tsx` | 1.371 | 45,10 KB | Normal |
| 10 | `supabase/32_paket17_kart_mekanikleri.sql` | 1.372 | 42,88 KB | SQL |
| 11 | `supabase/30_paket13_kusur_temizligi_ve_push.sql` | 1.393 | 42,69 KB | SQL |
| 12 | `mobil/src/components/HesapModali.tsx` | 1.173 | 39,87 KB | Normal |
| 13 | `mobil/src/utils/helpers.ts` | 1.245 | 36,11 KB | Normal |
| 14 | `supabase/28_paket11b_acil_ve_finans_onarim.sql` | 1.112 | 32,53 KB | SQL |
| 15 | `supabase/33_paket18_duyuru_modu.sql` | 1.036 | 31,18 KB | SQL |

### 2.3 Ölü Kod, Tekrarlar ve Kalite Göstergeleri
- **Yetim (Orphan) Dosya:** `mobil/src/components/OnboardingModali.tsx` — hiçbir yerden import edilmiyor (`KarsilamaAkisi.tsx` ile değiştirilmiş, eski dosya kalmış).
- **Çağrılmayan Export'lar:**
  - `mobil/src/services/veriServisi.ts`: `telefonIleGirisVeyaKayit`
  - `mobil/src/utils/helpers.ts`: `saatBicimle`, `karsiTarafOnayiBekleniyorMu`, `vadeHizliTarihUret`, `varsayilanAkisKuraliSec`
- **Tekrarlanan Mantıklar:**
  - `toLocaleDateString('tr-TR', ...)` 6 farklı noktada ayrı ayrı çağrılıyor (ortak `helpers.ts` tarih biçimleyicilerine tam taşınmamış).
  - `ONCELIK_ETIKETLERI` hem `KartDetayModali.tsx` içinde hem `docs/kart/index.html` içinde ayrı tanımlanmış.
- **Kod Hijyeni Sayaçları (`mobil/src/` + `App.tsx`):**
  - `TODO / FIXME / HACK`: **0**
  - `@ts-ignore / @ts-expect-error`: **0**
  - `as any`: **1** (`mobil/src/services/bildirimServisi.ts:542` — `(error as any)?.context?.status`)
  - `console.log(`: **0**
  - `console.warn(`: **130** (bilinçli hata loglama kuralı gereği)
  - `console.error(`: **1** (`mobil/src/components/HataSiniri.tsx:49`)

---

## KATMAN 3 — Bileşen Ağacı, State Mimarisi ve 32 Alt Başlık Motoru

### 3.1 Merkez Mimari (`mobil/App.tsx`)
- **State Yoğunluğu:** `70` `useState`, `20` `useEffect`, `17` `useMemo/useCallback`.
- **Veri Çekme Paralelliği:** Açılışta `Promise.all([kullaniciVerileriniGetir(aktifKullanici), bireyselVerileriYukle()])` ve içinde `Promise.allSettled([getMyConnectionsWithPrivacy(), getMyPrivateCards(), listMyPersonalGroups()])` kullanılarak ana veri paralel çekiliyor.
- **Re-render Riski:** Tüm sekme ve modal state'leri `App.tsx` kökünde tutulduğu için herhangi bir modal veya filtre state değişiminde `App.tsx` ve altındaki ana sekmeler (`KartlarSekmesi`, `KurumsalOzetSekmesi`, `PanellerSekmesi`, `GecmisSekmesi`) yeniden değerlendirilir.
- **Ana Ekran & Modal Haritası:**
  - Sekmeler: `KartlarSekmesi` (Akış + Bireysel Özet + Çemberim kısayolu), `KurumsalOzetSekmesi` (Operasyon / Kasa / Öngörü), `PanellerSekmesi`, `GecmisSekmesi`.
  - Alt Navigasyon: `AltMenuDock` + `MerkezOrb` (Bireysel ↔ Kurumsal geçişi).
  - Modallar: `YeniKartModali`, `KartDetayModali`, `IzoleKartDetayModali`, `HesapModali`, `PanelDavetModali`, `KodaGoreKatilModali`, `QrTarayiciModali`, `PanelUyeleriModali`, `PanelIbanModali`, `PanelSessizSaatModali`, `PanelKopruleriModali`, `PanelAyarlariModali`, `PersonalConnectionsPanel`, `PersonalInviteModal`, `PrivacyControlModal`, `KvkkGorselModali`, `YeniPanelModali`, `GirisEkrani`, `KarsilamaAkisi`.

### 3.2 32 Alt Başlık Motoru (`kartAltTipSemalari.ts` & `KartDetayModali.tsx`)
- **Matris & İzolasyon:** 16 Bireysel + 16 Kurumsal = **32** alt başlık şeması ve 32 `detaySemasi` anahtar çakışması olmadan çalışıyor (`tam-denetim.mjs` 40/40 geçti).
- **Saptanan Etiket Eksikliği (9 Hayalet Türkçe Etiket):**
  - 32 şemadan toplanan **87** benzersiz `ozel_alanlar` anahtarından **9 tanesi** `KartDetayModali.tsx` içindeki `OZEL_ALAN_ETIKETLERI` sözlüğünde (ve `GIZLI_OZEL_ALANLAR` setinde) tanımlı değil:
    - `hatirlatma`, `tekrar_periyodu`, `iban_bilgisi`, `birim_bolum`, `talep_turu`, `gerekce`, `onay_ozeti`, `birim`, `adet`
  - Bu alanlar `KartDetayModali` açıldığında fallback `ozelAlanAnahtariFormatla` fonksiyonuyla Türkçe karaktersiz (`"Hatirlatma"`, `"Tekrar Periyodu"`, `"Iban Bilgisi"`, `"Birim Bolum"`, `"Talep Turu"`, `"Onay Ozeti"`) gösterilir.

---

## KATMAN 4 — Veritabanı (Supabase), RLS, RPC, Edge Functions ve Cron

### 4.1 Tablo Kullanım Haritası (`public` şeması — 43 Tablo, Tümü `rowsecurity = true`)
- **Aktif Üretim Tabloları (29 tablo):**
  - Çekirdek İş & Kimlik: `kullanicilar` (3), `paneller` (15), `panel_uyelikleri` (18), `kartlar` (33), `kayit_hareketleri` (70), `kart_katilimcilari` (5), `kart_katilim_notlari` (3), `kart_alt_maddeleri` (5), `kart_ekleri` (2), `kart_sablonlari` (15).
  - Ağ, Davet & Köprü: `panel_davetleri` (4), `panel_davet_talepleri` (1), `panel_kopruleri` (4), `dis_baglantilar` (0).
  - Finans: `finans_hareketleri` (8).
  - Bildirim, Log & Idempotency: `kullanici_push_tokenlari` (5), `bildirim_gunlugu` (1), `islem_idempotency_kayitlari` (3), `senkron_islem_gunlugu` (31), `sistem_loglari` (46).
  - Bireysel Mahremiyet & İzole Kartlar: `personal_connections` (1), `connection_privacy_controls` (1), `personal_groups` (0), `personal_group_members` (0), `personal_invites` (34), `private_cards` (12), `private_card_members` (18), `private_card_notes` (7), `private_card_attachments` (1).
- **Rezerv / Pasif Tablolar (14 tablo — Mobil entegrasyonu pasif veya gelecek modül):**
  - `contexts` (1), `context_memberships` (0), `core_records` (0), `core_schedule_rules` (0), `audit_logs` (0), `kvkk_consents` (1), `parties` (0), `records` (0), `schedule_rules` (0), `birimler` (0), `birim_uyeleri` (0), `bagli_profiller` (0), `anonim_sablon_istatistikleri` (0), `kart_tetikleyicileri` (0).

### 4.2 RPC & `veriServisi.ts` Eşleşmesi
- Canlıda `96` adet `SECURITY DEFINER` fonksiyon bulunuyor (`anon` erişimi Paket 22'de kapatıldı).
- Mobil kodda doğrudan `.rpc(...)` ile **69** benzersiz RPC + `offlineKuyrukServisi` ile çağrılan **7** mutasyon RPC'si kullanılıyor; imza uyuşmazlığı tespit edilmedi.
- Rezerv/eski RPC'ler: `create_isolated_card` (yerini `create_isolated_card_v2` aldı), `cekirdek_*` (rezerv), `e2e_test_kaydi_temizle` (test aracı).

### 4.3 Kurumsal Hiyerarşi, Yetki Düşümü ve `hesabimi_sil` Edge-Case Analizi
- **Kasa İzolasyonu:** `kurumsal_finans_ozeti_getir` ve `kurumsal_finans_detay_getir` yalnızca `p_panel_id` ve (sadece sahip/yedek_sahip + `p_alt_birimler_dahil = true` ise) `aktif` + `hiyerarsik` köprülü alt panelleri birleştirir; bağımsız iki işletme birbirine sızmaz.
- **Yetki Düşümü Edge-Case:** Bir kullanıcının panel rolü düşürüldüğünde veya panelden çıkarıldığında, `App.tsx` Realtime kanalı üzerinden yenilenene kadar bellekteki eski `kartlar`/`paneller` state'i ekranda kalabilir; ancak yaptığı her RPC çağrısı sunucuda `panel_uyesi_mi` / `aktif_kullanici_id()` ile anında reddedilir (veri sızıntısı olmaz).
- **`hesabimi_sil` FK Güvenliği:** `hesabimi_sil` `kullanicilar` satırını `DELETE` etmez (`aktif_mi = false`, `ad_soyad = 'Silinmiş Kullanıcı'`, `telefon_e164 = 'silindi_' || id` yapar); bu nedenle `kartlar`, `kayit_hareketleri`, `finans_hareketleri` veya `paneller` üzerinde FK hatasına düşmez.

### 4.4 Edge Functions & Cron Sağlık Durumu
| Fonksiyon | Canlı Durum | JWT | Repoda Durum | Not |
| :--- | :--- | :--- | :--- | :--- |
| `davet-yonlendir` | ACTIVE (v1) | `false` | `supabase/functions/davet-yonlendir/` | Sağlıklı (HTTP 302) |
| `misafir-kart-api` | ACTIVE (v4) | `false` | `supabase/functions/misafir-kart-api/` | Sağlıklı (GET/POST + madde tikleme) |
| `akilli-bildirim-motoru` | ACTIVE (v1) | `false` | `supabase/functions/akilli-bildirim-motoru/` | Sağlıklı, ancak paylaşılan secret kontrolü yok |
| `swift-api` | ACTIVE (v1) | `true` | **Repoda yok** | Eski/artık Edge Function |
| `push-gonder` | **Canlıda yok** | — | `supabase/functions/push-gonder/` | `bildirimServisi.ts` fallback olarak Expo Push API kullanıyor |

- **Cron (`.github/workflows/akilli-bildirim-cron.yml`):** Her 20 dakikada bir `akilli-bildirim-motoru` endpoint'ine POST atar (`curl` ile HTTP 200 kontrolü var). Gizli anahtar (secret) gerekmediği için çalışır, ancak endpoint herkese açık olduğundan dışarıdan da tetiklenebilir. (Not: Supabase MCP `query_logs` Analytics tablosu bu projede `function_logs`/`function_edge_logs` isimleriyle erişilebilir değildir.)

---

## KATMAN 5 — Performans, Ağ, Çevrimdışı Davranış ve Hata Toleransı

1. **Ölçeklenebilirlik Darboğazları:**
   - **Sıfır Sanallaştırma (`FlatList` yok):** `KartlarSekmesi.tsx` ve diğer tüm listeler `<ScrollView>` kullanıyor. 500+ kart veya 1.000+ hareket biriktiğinde tüm öğeler aynı anda render edilerek düşük RAM'li Android cihazlarda kare düşüşüne (jank) yol açar.
   - **Sayfalama (Pagination) Eksikliği:** `veriServisi.ts` içinde `kartlar` sorgusu limitsiz çekiliyor (`kayit_hareketleri` ise `.limit(100)` ile sınırlı).
2. **Ağ & Çevrimdışı (Offline) Davranış ve Double-Submit:**
   - **Double-Submit Koruması Güçlü:** Kritik yazma akışları (`YeniKartModali`, `KartDetayModali` `islemdekiKartId`, `HesapModali`) buton disable bayrakları ve sunucu taraflı `istemci_islem_id` (`islem_idempotency_kayitlari`) ile çift tıklamaya karşı korumalıdır.
   - **Offline Kuyruk:** `offlineKuyrukServisi.ts` ağ hatalarında mutasyonları `AsyncStorage`'a kuyruklar ve bağlantı gelince işler (`11` referans). Ancak kuyruğa alınamayan okuma/ek yükleme işlemleri kullanıcıya Türkçe hata mesajı döner.
