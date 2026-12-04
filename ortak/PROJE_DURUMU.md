# Aksiyon Ağı — Proje Durumu ve Hafıza Özeti

## 1. Proje Özeti ve Değişmez Kurallar
- **Tek Telefon = Tek Kimlik:** Bireysel ve kurumsal hesap ayrımı yoktur; tek telefon numarasıyla tüm panellerde yer alınır (SMS bağlanana kadar geliştirme akışında `telefonToDevEmail` + 6 haneli kod kullanılır, bu akış bozulmaz).
- **Sıfır Sohbet & Aksiyon Kartı Mimarisi:** Serbest sohbet yoktur; tüm iletişim 5 evrensel kalıptaki (`bilgi_duyuru`, `gorev_havuz`, `onay_mutabakat`, `tahsilat_odeme`, `karar_katilim`) yapılandırılmış **Aksiyon Kartları** ile yürür.
- **Kayıt Disiplini:** Geri al/silme yerine **Düzeltme Kaydı** açılır; kritik kartlarda (`onay_mutabakat`, `tahsilat_odeme`) iki adımlı **Karşılıklı Teyit Kilidi** çalışır.
- **Arayüz, Tema ve Görünüm Modu:** Tamamen sade Türkçe etiketler, `useColorScheme()` ile sistem temasına duyarlı Airbnb × Tesla monokrom açık-koyu paleti (`#FFFFFF` / `#060709` zemin, `#FFFFFF` / `#111318` kart), monokrom hap aksiyon butonları ve `expo-blur` (`BlurTargetView` + `blurMethod="dimezisBlurView"`) + `expo-linear-gradient` + `expo-haptics` destekli cam yüzeyler kullanılır. `gorunumModu` (`tumu`: Titanyum `#FFFFFF`/`#171A20`, `bireysel`: Mercan `#FF385C`, `kurumsal`: Safir `#3E6AE1`) çekirdek geometri ve göstergeleri yönetir.
- **Mimari ve Güvenlik Sınırı:** Giriş noktası `mobil/index.ts` -> `mobil/App.tsx` + `mobil/src/` modülleridir (**Expo Router / `src/app/` kullanılmaz**). `.env` ve `mobil/.env` dosyaları asla okunmaz, değiştirilmez ve Git'e eklenmez.

## 2. Aktif Veritabanı Tabloları ve Supabase RPC'leri
- **Tablolar (`public`):**
  - `kullanicilar`: `id`, `auth_user_id`, `telefon_e164`, `ad_soyad`, `aktif_mi`, `sessiz_saat_aktif`, `sessiz_baslangic`, `sessiz_bitis`, `hafta_sonu_sessiz`
  - `paneller`: `id`, `panel_kodu`, `ad`, `bag_tipi` (`yildiz_panel` | `ortak_havuz`), `etiket_basligi`, `varsayilan_iban`, `varsayilan_alici_adi`, `varsayilan_banka_adi`, `sessiz_saat_aktif`, `sessiz_baslangic`, `sessiz_bitis`, `gorunurluk`, `dogrulanmis_mi`, `aktif_mi`, `olusturan_kullanici_id`, `olusturulma_tarihi`
  - `panel_uyelikleri`: `panel_id`, `kullanici_id`, `rol`, `sapka_etiketi` (birim/şapka etiketi: örn. `Daire 14`, `Firma Adı` veya şapka kodu), `ayrilma_tarihi` ve yetki bayrakları
  - `kartlar`: `id`, `panel_id`, `gonderen_kullanici_id`, `hedef_kullanici_id`, `kalip`, `durum`, `bildirim_kademesi`, `acil_mi`, `baslik`, `aciklama`, `tutar`, `para_birimi`, `iban`, `alici_adi`, `banka_adi`, `vade_tarihi`, `odeme_aciklamasi`, `toplu_dagitim_id`, `kapanis_tarihi`, `guncellenme_tarihi`, `olusturulma_tarihi`
  - `kayit_hareketleri`: `id`, `kart_id`, `yapan_kullanici_id`, `kanal`, `aksiyon_etiketi` (`kart_olusturuldu` | `teyit_istendi` | `tamamlandi` | `duzeltme_kaydi`), `aciklama_notu`, `onay_gerektirir_mi`, `karsi_onay_durumu`, `onaylayan_kullanici_id`, `onay_tarihi`, `olusturulma_tarihi`
  - `panel_davetleri`: `id`, `panel_id`, `olusturan_id`, `davet_kodu`, `etiket`, `bitis_tarihi`, `maks_kullanim`, `kullanim_sayisi`, `aktif`, `olusturma_tarihi`
  - `kullanici_push_tokenlari`: `id`, `kullanici_id`, `expo_push_token`, `platform`, `cihaz_etiketi`, `aktif`, `guncellenme_tarihi`
  - `kart_ekleri`: `id`, `kart_id`, `panel_id`, `yukleyen_id`, `ek_tipi` (`dekont` | `foto` | `belge`), `dosya_yolu`, `dosya_boyutu`, `mime_tipi`, `kvkk_onayli`, `sansur_uygulandi`, `exif_temizlendi`, `saklama_bitis_tarihi`, `olusturma_tarihi` (gizli `kart-ekleri` Storage bucket'ı)
  - `personal_connections`, `connection_privacy_controls`, `private_cards`, `private_card_members`, `personal_invites` (Bireysel Mahremiyet ve İzole Kartlar — `auth.users(id)` / `kullanicilar.auth_user_id` bağlı)
  - `contexts`, `kvkk_consents`, `core_records`, `audit_logs`, `core_schedule_rules` (Çekirdek Modül: tek adımlı KVKK onayı, kilitli kayıt + `parent_record_id` revizyonu, tahsilat ayrımı, sesli taslak eşiği, `micro` gizlemeli "Adalar + Tek Çatı Başlık / Veri Tüneli" hiyerarşisi ve sektörel dinamik eşik / doğrulanmış mali takvim)
  - `kart_sablonlari`, `kart_katilimcilari`, `dis_baglantilar` (Aşama 2 & 3: 4 Evrensel Arketip, 6 Kapanış Kuralı, Dinamik Şablonlar, Dış Tünel, Mali Müşavir Salt-Okunur Denetim)
- **Supabase RPC Fonksiyonları:**
  - `panel_kod_onizle({ p_panel_kodu })`: Davet koduna göre panelin adını, bağ tipini (`yildiz_panel` / `ortak_havuz`) ve `etiket_basligi` bilgisini önizler.
  - `koda_gore_panele_katil({ p_panel_kodu, p_sapka_etiketi })`: Davet kodu ve dinamik birim/şapka etiketi ile panele katılım sağlar.
  - `panel_uyelerini_getir({ p_panel_id })`: Seçili panelin görünür aktif üyelerini `{ kullanici_id, ad_soyad, rol, sapka_etiketi, ben_mi }` olarak döndürür (Yıldız Panelde katılımcı diğer üyeleri görmez).
  - `gorulebilir_panel_etiketleri()`: Kullanıcının görmeye yetkili olduğu `{ panel_id, kullanici_id, sapka_etiketi }` etiket haritasını döndürür.
  - `ortak_panel_kisilerini_getir()`: Kullanıcının görünür panellerdeki kişi adlarını `{ kullanici_id, ad_soyad }` olarak döndürür.
  - `panel_tahsilat_bilgisi_guncelle({ p_panel_id, p_iban, p_alici_adi, p_banka_adi })`: Panel sahibi/yöneticisinin varsayılan IBAN, alıcı ve banka bilgisini günceller.
  - `toplu_tahsilat_karti_olustur(...)`: Seçili aktif panel üyelerine ortak `toplu_dagitim_id` ve otomatik `<etiket> - <başlık>` ödeme açıklamasıyla toplu `tahsilat_odeme` kartı yayınlar.
  - `panel_tahsilat_ozeti_getir({ p_panel_id })`: Yönetici/sahip için paneldeki toplu tahsilat gruplarının kişi ve tutar özetini döndürür.
  - `sureli_davet_olustur({ p_panel_id, p_sure_dakika, p_maks_kullanim, p_etiket })`: Yönetici/sahip için benzersiz `DVT-` kodlu süreli davet oluşturur.
  - `panel_davetlerini_listele({ p_panel_id })`: Panelin geçmiş ve aktif davetlerini listeler.
  - `sureli_davet_iptal_et({ p_davet_id })`: Süreli daveti iptal eder (`aktif = false`).
  - `davet_onizleme_getir({ p_davet_kodu })`: Davet koduna göre güvenli panel özeti ve kalan süre bilgisini döndürür.
  - `sureli_davet_ile_katil({ p_davet_kodu, p_sapka_etiketi })`: `FOR UPDATE` kilidiyle süreli davet üzerinden idempotent panel katılımı sağlar.
  - `kullanici_sessiz_saat_guncelle({ p_aktif, p_baslangic, p_bitis, p_hafta_sonu })`: Giriş yapan kullanıcının kişisel sessiz saat ve hafta sonu kuralını günceller.
  - `panel_sessiz_saat_guncelle({ p_panel_id, p_aktif, p_baslangic, p_bitis })`: Panel sahibi/yöneticisi için panel bazlı sessiz saat kuralını günceller.
  - `push_token_kaydet({ p_expo_push_token, p_platform, p_cihaz_etiketi })`: Giriş yapan kullanıcının Expo push token'ını kaydeder/günceller ve aktif eder.
  - `push_token_sil({ p_expo_push_token })`: Çıkışta veya devre dışı bırakmada kullanıcının push token'ını pasife çeker.
  - `hedef_push_tokenlarini_getir({ p_hedef_kullanici_idleri, p_panel_id, p_acil_mi })`: Hedef alıcıların aktif tokenlarını ve sessiz saat engel durumunu (`sessiz_saat_engelli`) döndürür.
  - `kart_eki_kaydet(...)`: KVKK onayını doğrulayarak kart ekini saklama bitiş tarihiyle kaydeder.
  - `kart_eklerini_listele({ p_kart_id })`: Yıldız Panel mahremiyetiyle yalnızca karta yetkili kullanıcılara ekleri listeler.
  - `kart_eki_sil({ p_ek_id })`: Yükleyen veya panel sahibi/yöneticisi için eki kalıcı siler ve `dosya_yolu` döndürür.
  - `create_isolated_card({ p_template, p_title, p_content, p_target_member_ids })`: Bireysel mahremiyet için izole kart (`spouse_only` / `family_plan` / `custom_group`) oluşturur.
  - `get_connected_user_names({ p_auth_user_ids })`: Bireysel bağlantılardaki kullanıcı adlarını `SECURITY DEFINER` üzerinden güvenli döndürür.
  - `create_personal_invite({ p_relation_type, p_expires_minutes, p_note })`, `list_my_personal_invites()`, `revoke_personal_invite({ p_invite_id })`, `preview_personal_invite({ p_invite_code })`, `redeem_personal_invite({ p_invite_code })`: Süreli kişisel davet oluşturma, listeleme, iptal etme, önizleme ve kullanma RPC'leri.
  - `kvkk_onay_isle`, `cekirdek_kayit_kilitle`, `cekirdek_revizyon_olustur`, `cekirdek_tahsilat_guncelle`, `veri_tuneli_konsolidasyon_getir`, `cekirdek_esik_guncelle`: Çekirdek modül tek adımlı KVKK, kilitleme/audit, kilitli kayda revizyon, tahsilat ayrımı, salt-okunur veri tüneli konsolidasyon ve sektörel eşik / mali takvim güncelleme RPC'leri.
  - `aktif_baglamlarimi_getir`, `evrensel_kart_olustur`, `kart_aksiyon_isle`, `kart_kismi_ilerleme_ekle`, `toplu_kart_dagit`, `zamanli_tetikleyicileri_isle`: Aşama 2 & 3 idempotent evrensel kart, kapanış kuralı, kısmi ilerleme, toplu dağıtım ve zamanlı tetikleyici RPC'leri.
  - `kurumsal_finans_ozeti_getir`, `finans_hareketi_ekle`, `finans_hareketi_ters_kayit`: Aşama 4 kurumsal finans özeti, 30/60/90 günlük nakit akışı öngörüsü, kısmi tahsilat/ödeme hareketi ve ters kayıt RPC'leri.
  - `panel_yasam_dongusu_islem`, `arsiv_panellerimi_getir`: Panel durum kontrolü, kalıcı silme, arşivleme ve arşivden geri açma RPC'leri.
  - `uye_unvan_guncelle`, `panel_koprusu_talep_et`, `panel_koprusu_yanitla`: Üye özel unvan/renk paleti güncelleme ve paneller arası köprü talebi/yanıt RPC'leri (`panel_kopruleri` tablosu ile birlikte mobil servis/UI entegrasyonu hazır).

## 3. Tamamlanan Özellikler (Canlıda Çalışanlar)
- Canlı Supabase Auth oturumu, otomatik `kullanicilar` profil eşlemesi ve ilk giriş başlangıç panelleri/kartları.
- **Yıldız Panel ve Birim/Şapka Etiketi Mahremiyeti:** Varsayılan `yildiz_panel` veya `ortak_havuz` modunda `etiket_basligi` tanımlayarak panel oluşturma; `panel_kod_onizle` ile davet kodu önizleme ve dinamik etiketle katılma; panel bazlı üye listesi modalı ve mahremiyet şeritleri.
- Panel üyesi seçerek (`panel_uyelerini_getir`, `Ad Soyad • Etiket`) kişiye hedefli canlı aksiyon kartı oluşturma.
- **Modern Ürün Arayüzü ve Bireysel/Kurumsal Çekirdek (`AltMenuDock`):** Ekran altında `BlurView` + `LinearGradient` perdeli yüzen oval kapsül menü ve yay (`Animated.spring`) + dokunsal titreşim (`Haptics`) efektli squircle mod çekirdeği (`Tümü`, `Bireysel`, `Kurumsal`, 3 noktalı mod göstergesi).
- **Sade Akış ve Bottom Sheet Modallar (`KartlarSekmesi` + `KartDetayModali` + `BottomSheetKapsayici`):** Baş harfli avatar/hesap penceresi, yatay kaydırılabilir filtre çipleri, yumuşak ikon kapsüllü kartlar ve alt kenara sıfır oturan `BlurView` karartmalı bottom sheet modallar.
- Kritik kartlarda iki kişilik **Karşılıklı Teyit Kilidi** (`teyit_istendi` başlatan kişinin kendi onayını tamamlayamaması, karşı taraf onayı beklemesi) ve tamamlanan kartlarda **Düzeltme Kaydı** açma.
- **Toplu / Bireysel Tahsilat ve IBAN Kartları:** Panel sahibi/yöneticisi için varsayılan IBAN/alıcı/banka tanımlama ve toplu tahsilat takip özeti (`PanelIbanModali`), tekli veya çoklu üye seçimi + vade çipleriyle toplu tahsilat dağıtımı (`YeniKartModali`), kart akışında vade uyarı rozeti (`KartlarSekmesi`) ve `expo-clipboard` + `expo-haptics` ile tek dokunuşla IBAN/Alıcı/Açıklama kopyalama (`KartDetayModali`).
- **Süreli QR Kod ve Link Davetleri:** `expo-camera` (`CameraView`), `react-native-qrcode-svg`, `react-native-svg` ve `expo-linking` (`aksiyonagi://davet/<KOD>`) ile yönetici QR/davet üretimi (`PanelDavetModali`), tam ekran kamera QR tarayıcısı (`QrTarayiciModali`), süreli davet önizlemeli katılım (`KodaGoreKatilModali`) ve deep link yakalama (`App.tsx`).
- **Sessiz Saatler (Quiet Hours) ve Acil Durum Önceliği:** Hesap Modalı içinde kişisel sessiz saat/hafta sonu yönetimi (`App.tsx`), sahip/yönetici için panel bazlı sessiz saat yönetimi (`PanelSessizSaatModali` + `PanellerSekmesi`), `YeniKartModali` içinde `Acil Durum (Sessiz Saati Del)` seçeneği ve `KartlarSekmesi` üzerinde acil kart önceliklendirmesi + sessiz saat cam bandı koruması.
- **Canlı Push Bildirimleri (`expo-notifications`):** `kullanici_push_tokenlari` tablosu ve `SECURITY DEFINER` token/hedef RPC'leri, Android `acil-kanal-v3` / `genel-kanal-v3` kanalları, sessiz saat filtreli Expo Push API gönderimi + yerel bildirim fallback'i (`bildirimServisi.ts`), oturum açılış/çıkış token yönetimi ve bildirime dokununca ilgili kart detayını açma (`App.tsx`).
- **KVKK Korumalı Dekont & Fotoğraf Ekleri:** `expo-image-picker`, `expo-image-manipulator`, `jpeg-js` ve `buffer` ile cihaz içi EXIF/GPS temizliği ve kalıcı piksel mozaik/siyah bant sansürleme (`kvkkGorsel.ts`, `KvkkGorselModali.tsx`); gizli `kart-ekleri` Storage bucket'ı ve imzalı URL önizleme + kalıcı silme (`YeniKartModali.tsx`, `KartDetayModali.tsx`).
- **Bireysel Mahremiyet ve İzole Kartlar:** `gorunumModu === 'bireysel'` altında `+ İzole Kart` ve `Çember & Gizlilik` aksiyonları (`KartlarSekmesi.tsx`, `App.tsx`); tek taraflı görünürlük modları (`PrivacyControlModal.tsx`), bağlantılar/davetler (`PersonalConnectionsPanel.tsx`), süreli tek kullanımlık kişisel davet QR/link/kod oluşturma ve kullanma (`PersonalInviteModal.tsx`, `kisi-davet/<KOD>` deep link) ve `spouse_only` kilitli / çoklu seçimli akıllı şablonlu kart oluşturma (`CreateIsolatedCardModal.tsx`).
- Hesap değişiminde / çıkışta tüm panel, üye, etiket haritası, görünüm modu, filtre ve modal durumlarının temizlenmesi.

## 4. Klasör ve Modül Yapısı
- `ortak/sistem_anayasasi.md`: Sistemin tam ürün ve güvenlik anayasası.
- `ortak/PROJE_DURUMU.md`: Güncel teknik özet ve hızlı bağlam hafızası.
- `supabase/05_tahsilat_iban_ve_toplu_dagitim.sql`: Paneller ve kartlar için IBAN/vade/toplu dağıtım sütunları ve 3 `SECURITY DEFINER` RPC fonksiyonu.
- `supabase/06_sureli_qr_ve_link_davetleri.sql`: `panel_davetleri` tablosu, RLS ve 5 `SECURITY DEFINER` davet RPC fonksiyonu.
- `supabase/07_sessiz_saatler_ve_acil_oncelik.sql`: `kullanicilar`, `paneller`, `kartlar` sessiz saat / `acil_mi` sütunları ve 2 `SECURITY DEFINER` sessiz saat RPC fonksiyonu.
- `supabase/08_canli_push_bildirimleri.sql`: `kullanici_push_tokenlari` tablosu, RLS politikaları ve 3 `SECURITY DEFINER` push bildirim RPC fonksiyonu.
- `supabase/09_ekler_ve_kvkk_gizlilik.sql`: `kart_ekleri` tablosu, `paneller` KVKK saklama sütunları, gizli `kart-ekleri` Storage bucket'ı, RLS politikaları ve 3 `SECURITY DEFINER` ek RPC fonksiyonu.
- `supabase/11_kisisel_davetler_ve_isim_rpc.sql`: `set_updated_at_timestamp` trigger'ları, `get_connected_user_names`, `personal_invites` tablosu + RLS ve 5 kişisel davet RPC'si.
- `supabase/12_cekirdek_modul_ve_hiyerarsi.sql`: `contexts`, `kvkk_consents`, `core_records`, `audit_logs` tabloları, immutability/append-only trigger'ları, RLS ve 5 `SECURITY DEFINER` RPC.
- `supabase/13_sektorel_esik_ve_mali_takvim.sql`: `core_schedule_rules` tablosu, RLS politikaları ve `cekirdek_esik_guncelle` `SECURITY DEFINER` RPC'si.
- `mobil/src/types/coreTypes.ts`: Çekirdek modül tipleri (`CoreContext`, `CoreRecord`, `CoreSummary`, `AuditLogEntry`, `KvkkConsent`, `TunnelConsolidationRow`).
- `mobil/src/utils/coreStateMachine.ts`: Kilit/revizyon/tahsilat/sesli taslak ve `micro` hiyerarşi gizleme durum geçiş kontrolleri.
- `mobil/src/services/coreModuleService.ts`: Çekirdek modül Supabase servis ve RPC katmanı.
- `mobil/src/components/CoreModuleScreen.tsx`: Tek adımlı KVKK, 4 rakamlı özet, sesli taslak tek ekran onayı, revizyon/tahsilat aksiyonları ve salt-okunur veri tüneli arayüzü.
- `mobil/App.tsx`: Oturum, görünüm modu (`tumu`/`bireysel`/`kurumsal`), minimalist üst bar, `aksiyon-agi-canli` Supabase Realtime dinleyicisi (600ms debounce), sıfır-karmaşa çevrimdışı/senkronizasyon pill'i ve veri koordinasyonu.
- `mobil/src/supabase.ts`: AsyncStorage destekli Supabase istemcisi.
- `mobil/src/theme.ts`: `useColorScheme()` tabanlı açık/koyu tema tokenları, mod ve kart kalıbı renk/ikon tanımları.
- `mobil/src/types.ts`: Ortak TypeScript tipleri, arayüzler ve kalıp/şapka/bağ tipi/durum sabitleri.
- `mobil/src/styles.ts`: `createStyles(tema)` ile çalışan dinamik açık/koyu `StyleSheet` fabrikası.
- `mobil/src/utils/helpers.ts`: Saf yardımcı fonksiyonlar (`telefonToDevEmail`, etiket/rol/tutar/tarih/baş harf biçimleme, karşılıklı teyit kontrolü).
- `mobil/src/utils/kvkkGorsel.ts`: `expo-image-picker`, `expo-image-manipulator`, `jpeg-js` ve `buffer` ile cihaz içi EXIF temizleme ve kalıcı piksel sansürleme yardımcıları.
- `mobil/src/services/veriServisi.ts`: Supabase Auth, tablo sorguları, RPC çağrıları ve başlangıç verisi işlemleri.
- `mobil/src/services/offlineKuyrukServisi.ts`: `@react-native-async-storage/async-storage` tabanlı çevrimdışı idempotent RPC kuyruğu ve saf TypeScript UUID v4 üreticisi.
- `mobil/src/services/bildirimServisi.ts`: `expo-notifications` izin/token yönetimi, Android kanalları, sessiz saat kontrolü ve Expo Push API + yerel bildirim servisi.
- `mobil/src/services/personalPrivacyService.ts`: Bireysel Mahremiyet ve İzole Kart servis katmanı (`getMyConnectionsWithPrivacy`, `sendConnectionInvite`, `respondToConnectionInvite`, `removeConnection`, `upsertPrivacyControl`, `createIsolatedCard`, `getMyPrivateCards`, `createPersonalInvite`, `listMyPersonalInvites`, `revokePersonalInvite`, `previewPersonalInvite`, `redeemPersonalInvite`).
- `mobil/src/components/`:
  - `AltMenuDock.tsx`: `BlurView`, alt `LinearGradient` perde ve squircle çekirdek butonlu yüzen oval alt menü.
  - `BottomSheetKapsayici.tsx`: Tüm bottom sheet modallar için ortak `BlurView` karartmalı ve sıfır alt boşluklu kapsayıcı.
  - `GirisEkrani.tsx`: Tek kimlik giriş/kayıt ekranı.
  - `KartlarSekmesi.tsx`: Sadeleştirilmiş aksiyon akışı, filtre çipleri ve boş mod karşılama kartları.
  - `KartDetayModali.tsx`: Karta dokununca açılan detay ve hareket geçmişi bottom sheet penceresi.
  - `PanellerSekmesi.tsx`: "Panellerim" sekmesi, bağ tipi/rol/etiket rozetleri, yönetici IBAN butonu ve tıklanabilir panel kartları.
  - `PanelIbanModali.tsx`: Yönetici/sahip için varsayılan panel IBAN ayarları ve toplu tahsilat takip özeti modalı.
  - `PanelSessizSaatModali.tsx`: Yönetici/sahip için panel bazlı sessiz saat aralığı ayarlama modalı.
  - `PanelDavetModali.tsx`: Yönetici/sahip için süreli QR kod ve link daveti oluşturma/yönetme modalı.
  - `PanelUyeleriModali.tsx`: Panel üyeleri listesi ve Yıldız Panel koruma şeridi modalı.
  - `PanelKopruleriModali.tsx`: Paneller arası aktif köprüler, gelen talepler ve yeni köprü kurma modalı.
  - `QrTarayiciModali.tsx`: `expo-camera` (`CameraView`) tabanlı tam ekran QR kod tarama modalı.
  - `ToastBildirim.tsx`: Safe-area altında ortalanmış, koyu cam pill formunda `Animated` yüzen toast bildirimi.
  - `GecmisSekmesi.tsx`: Hareket ve düzeltme kayıtları sekmesi.
  - `YeniKartModali.tsx`: Etiketli üye seçicili yeni aksiyon kartı oluşturma modalı.
  - `YeniPanelModali.tsx`: Görünüm moduna duyarlı bağ tipi ve `etiket_basligi` destekli panel oluşturma modalı.
  - `KodaGoreKatilModali.tsx`: `panel_kod_onizle` önizlemeli ve dinamik etiketli panele katılma modalı.
  - `KvkkGorselModali.tsx`: Parmakla çizilebilir mozaik/siyah bant sansür editörü, saklama süresi seçimi ve zorunlu KVKK onay modalı.
  - `PrivacyControlModal.tsx`: Tek taraflı gizlilik kontrol modalı (Tam Güven / Saat Pencereli / Kısıtlı Mod / Görünmez, bildirim sessize alma).
  - `PersonalConnectionsPanel.tsx`: Bireysel bağlantılarım, gelen/giden davetler, tek taraflı gizlilik yönetimi ve kişisel davet kısayolları paneli.
  - `PersonalInviteModal.tsx`: Tek kullanımlık kişisel davet (QR + link + `KIS-` kodu) oluşturma, önizleme ve bağlantı talebi gönderme modalı.
  - `CreateIsolatedCardModal.tsx`: `Sadece Eş` kilitli, `Aile Planı` ve `Özel Çember` şablonlu izole kart oluşturma modalı.

## 5. Sıradaki Fazlar
1. **Faz 2 — Toplu/Bireysel Tahsilat ve Sessiz Saatler:** Tutarsız toplu / kişiye özel değişkenli tahsilat kartları, bildirim kademeleri ve şapka bazlı sessiz saat kalkanı.
2. **Faz 3 — Süreli QR / Davet Linkleri:** Tek tıkla yenilenebilen süreli davet bağlantıları, QR kodlar ve web köprüsü akışı.
