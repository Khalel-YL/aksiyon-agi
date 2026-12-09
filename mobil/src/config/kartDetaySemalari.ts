import type { AltTipOzelAlani } from './kartAltTipSemalari';

export interface DetaySemasi {
  detayButonOzeti: string;
  detayAlanlari: readonly AltTipOzelAlani[];
  adimlarGoster: boolean;
  adimlarBaslik?: string;
  adimlarPlaceholder?: string;
  notPlaceholder: string;
  oncelikGoster: boolean;
  bumerangGoster: boolean;
  varlikEtiketiGoster: boolean;
}

export const DETAY_SEMALARI: Record<string, DetaySemasi> = {
  // ======================= BİREYSEL (16) =======================
  yapilacak: {
    detayButonOzeti: 'Not, takip hatırlatması, görsel ekle',
    detayAlanlari: [
      { anahtar: 'tahmini_sure', etiket: 'Tahmini Süre', tip: 'secim', secenekler: ['15 dk', '30 dk', '1 Saat', 'Yarım Gün'] },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Teslim alırken kimlik istenebilir',
    oncelikGoster: true,
    bumerangGoster: true,
    varlikEtiketiGoster: false,
  },
  alisveris_liste: {
    detayButonOzeti: 'Tahmini bütçe, reyon notu, fotoğraf ekle',
    detayAlanlari: [
      { anahtar: 'tahmini_butce', etiket: 'Tahmini Bütçe (₺)', tip: 'para', placeholder: 'Örn: 1500' },
      { anahtar: 'reyon_notu', etiket: 'Reyon / Marka Tercihi', tip: 'metin', placeholder: 'Örn: Laktozsuz süt, cam şişe' },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: İndirim varsa 2 adet alınabilir',
    oncelikGoster: false,
    bumerangGoster: false,
    varlikEtiketiGoster: false,
  },
  karar_fikir: {
    detayButonOzeti: 'Kriter, artı/eksi notu, görsel ekle',
    detayAlanlari: [
      { anahtar: 'karar_kriteri', etiket: 'Öncelikli Kriter', tip: 'metin', placeholder: 'Örn: Bütçe ve ulaşım kolaylığı' },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Hafta sonuna kadar ortak karar verelim',
    oncelikGoster: false,
    bumerangGoster: false,
    varlikEtiketiGoster: false,
  },
  rica_istek: {
    detayButonOzeti: 'Hazırlık adımları, öncelik, not, görsel ekle',
    detayAlanlari: [
      { anahtar: 'iletisim_tercihi', etiket: 'Dönüş Şekli', tip: 'secim', secenekler: ['Mesaj Yeterli', 'Fotoğrafla Bildir', 'Ara'] },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Rica Adımları',
    adimlarPlaceholder: 'Örn: Kapıcıya anahtarı bırak',
    notPlaceholder: 'Örn: Müsait olduğun ilk vakitte halledebilirsen sevinirim',
    oncelikGoster: true,
    bumerangGoster: false,
    varlikEtiketiGoster: false,
  },
  bulusma_etkinlik: {
    detayButonOzeti: 'Hazırlık adımları, kıyafet/not, konum görseli',
    detayAlanlari: [
      { anahtar: 'katilim_durumu_notu', etiket: 'Masa / Rezervasyon Adı', tip: 'metin', placeholder: 'Örn: Bahçe tarafı 4 kişilik masa' },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Hazırlık Adımları',
    adimlarPlaceholder: 'Örn: Hediye paketini al',
    notPlaceholder: 'Örn: Araç park yeri için 15 dk erken çıkalım',
    oncelikGoster: false,
    bumerangGoster: false,
    varlikEtiketiGoster: false,
  },
  randevu_ziyaret: {
    detayButonOzeti: 'Evrak/hazırlık adımları, sonraki kontrol takibi',
    detayAlanlari: [
      { anahtar: 'randevu_ref', etiket: 'Randevu / Sıra No', tip: 'metin', placeholder: 'Örn: MHRS-402 veya Oda 3' },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Yanına Alınacaklar',
    adimlarPlaceholder: 'Örn: Kimlik ve eski tahlil sonuçları',
    notPlaceholder: 'Örn: Girişte danışmaya uğra',
    oncelikGoster: false,
    bumerangGoster: true,
    varlikEtiketiGoster: false,
  },
  seyahat_program: {
    detayButonOzeti: 'Konaklama, bilet/PNR ve valiz notu ekle',
    detayAlanlari: [
      { anahtar: 'konaklama_bilgisi', etiket: 'Otel / Konaklama', tip: 'metin', placeholder: 'Örn: Alaçatı Taş Otel' },
      { anahtar: 'rezervasyon_kodu', etiket: 'PNR / Rezervasyon Kodu', tip: 'metin', placeholder: 'Örn: TK88412' },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Check-in 14:00, kimlikler çantada',
    oncelikGoster: false,
    bumerangGoster: false,
    varlikEtiketiGoster: false,
  },
  ev_aile_plani: {
    detayButonOzeti: 'Tahmini bütçe, sorumluluk notu, görsel ekle',
    detayAlanlari: [
      { anahtar: 'ev_butce', etiket: 'Tahmini Bütçe (₺)', tip: 'para', placeholder: 'Örn: 2500' },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Cumartesi öğleden sonra tamamlanacak',
    oncelikGoster: false,
    bumerangGoster: false,
    varlikEtiketiGoster: true,
  },
  tek_seferlik: {
    detayButonOzeti: 'Detay notu veya görsel ekle',
    detayAlanlari: [
      { anahtar: 'hatirlatma_kanali', etiket: 'Önem Derecesi', tip: 'secim', secenekler: ['Nazik Hatırlatma', 'Önemli'] },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Unutulmaması gereken kısa ayrıntı',
    oncelikGoster: false,
    bumerangGoster: false,
    varlikEtiketiGoster: false,
  },
  duzenli_tekrarli: {
    detayButonOzeti: 'Kontrol adımları, sonraki takip, görsel ekle',
    detayAlanlari: [
      { anahtar: 'rutin_notu', etiket: 'Uygulama Saati / Kuralı', tip: 'metin', placeholder: 'Örn: Sabah aç karnına veya pazar akşamı' },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Rutin Adımları',
    adimlarPlaceholder: 'Örn: Filtre kapağını durula',
    notPlaceholder: 'Örn: Her döngüde kısa kontrol yapılır',
    oncelikGoster: false,
    bumerangGoster: true,
    varlikEtiketiGoster: true,
  },
  onemli_gun: {
    detayButonOzeti: 'Hediye/kutlama fikri ve bütçe ekle',
    detayAlanlari: [
      { anahtar: 'hediye_fikri', etiket: 'Hediye / Kutlama Fikri', tip: 'metin', placeholder: 'Örn: Çiçek + akşam yemeği' },
      { anahtar: 'hediye_butcesi', etiket: 'Bütçe (₺)', tip: 'para', placeholder: 'Örn: 2000' },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: 3 gün önceden rezervasyon yapılacak',
    oncelikGoster: false,
    bumerangGoster: true,
    varlikEtiketiGoster: false,
  },
  evrak_bakim: {
    detayButonOzeti: 'Plaka/cihaz, servis, sonraki takip ekle',
    detayAlanlari: [
      { anahtar: 'servis_iletisim', etiket: 'Yetkili Servis / Kurum', tip: 'metin', placeholder: 'Örn: Yetkili Servis - 0532...' },
      { anahtar: 'tahmini_maliyet', etiket: 'Tahmini Ücret (₺)', tip: 'para', placeholder: 'Örn: 3200' },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Hazırlık / Evrak Listesi',
    adimlarPlaceholder: 'Örn: Ruhsat ve trafik sigortası poliçesi',
    notPlaceholder: 'Örn: Randevu sonrası yeni tarihi Bumerang ile kur',
    oncelikGoster: true,
    bumerangGoster: true,
    varlikEtiketiGoster: true,
  },
  borc_alacak: {
    detayButonOzeti: 'Banka/dekont notu, hatırlatma takibi ekle',
    detayAlanlari: [
      { anahtar: 'odeme_yontemi', etiket: 'Ödeme Şekli', tip: 'secim', secenekler: ['Havale / EFT', 'Nakit', 'Kredi Kartı'] },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Ödeme sonrası dekont görselini ekle',
    oncelikGoster: false,
    bumerangGoster: true,
    varlikEtiketiGoster: false,
  },
  ortak_masraf: {
    detayButonOzeti: 'Fiş/fatura görseli ve harcama kalemi ekle',
    detayAlanlari: [
      { anahtar: 'harcama_yeri', etiket: 'Harcama Yeri / Fiş No', tip: 'metin', placeholder: 'Örn: Akaryakıt veya akşam yemeği' },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Fiş fotoğrafı aşağıya eklendi',
    oncelikGoster: false,
    bumerangGoster: false,
    varlikEtiketiGoster: false,
  },
  fatura_aidat: {
    detayButonOzeti: 'Abone/daire no, sonraki dönem takibi, dekont',
    detayAlanlari: [
      { anahtar: 'abone_tesisat_no', etiket: 'Abone / Tesisat No', tip: 'metin', placeholder: 'Örn: 10045821' },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Otomatik ödeme yoksa son gün 17:00 öncesi yatır',
    oncelikGoster: true,
    bumerangGoster: true,
    varlikEtiketiGoster: true,
  },
  duzenli_odeme: {
    detayButonOzeti: 'Hesap/banka notu ve takip hatırlatması',
    detayAlanlari: [
      { anahtar: 'banka_hesap_adi', etiket: 'Banka / Kart Adı', tip: 'metin', placeholder: 'Örn: Maaş Hesabı / Bonus Kart' },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Hesapta bakiye kontrolü yap',
    oncelikGoster: false,
    bumerangGoster: true,
    varlikEtiketiGoster: false,
  },

  // ======================= KURUMSAL (16) =======================
  gorev_atama: {
    detayButonOzeti: 'Öncelik, varlık/ekipman etiketi, sonraki takip',
    detayAlanlari: [
      { anahtar: 'tahmini_efor', etiket: 'Tahmini Süre / Efor', tip: 'secim', secenekler: ['1 Saat', 'Yarım Gün', '1 Gün', '2+ Gün'] },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Tamamlandığında saha fotoğrafı eklenmeli',
    oncelikGoster: true,
    bumerangGoster: true,
    varlikEtiketiGoster: true,
  },
  talep_istek: {
    detayButonOzeti: 'Talep adımları, maliyet tahmini, öncelik, ek',
    detayAlanlari: [
      { anahtar: 'tahmini_maliyet', etiket: 'Tahmini Maliyet (₺)', tip: 'para', placeholder: 'Örn: 4500' },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Talep Kapsamı / Maddeler',
    adimlarPlaceholder: 'Örn: 2 adet güvenlik kamerası',
    notPlaceholder: 'Örn: Acil onay sonrası tedarik başlatılacak',
    oncelikGoster: true,
    bumerangGoster: false,
    varlikEtiketiGoster: true,
  },
  onay_karti: {
    detayButonOzeti: 'Onay kriterleri, referans no, belge fotoğrafı',
    detayAlanlari: [
      { anahtar: 'referans_kodu', etiket: 'Evrak / Form Kodu', tip: 'metin', placeholder: 'Örn: ONY-2026-14' },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Onay Kontrol Maddeleri',
    adimlarPlaceholder: 'Örn: Bütçe uygunluğu doğrulandı',
    notPlaceholder: 'Örn: İmza/onay sonrası muhasebeye iletilir',
    oncelikGoster: true,
    bumerangGoster: false,
    varlikEtiketiGoster: false,
  },
  teslim_kontrol: {
    detayButonOzeti: 'İrsaliye, varlık/plaka etiketi, sonraki kontrol',
    detayAlanlari: [
      { anahtar: 'teslim_alan_kisi', etiket: 'Teslim Alan Yetkili', tip: 'metin', placeholder: 'Örn: Depo Sorumlusu Ahmet' },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Hasar veya eksik varsa görselle raporla',
    oncelikGoster: true,
    bumerangGoster: true,
    varlikEtiketiGoster: true,
  },
  randevu_toplanti: {
    detayButonOzeti: 'Karar notu, sonraki takip toplantısı, belge',
    detayAlanlari: [
      { anahtar: 'toplanti_turu', etiket: 'Katılım Şekli', tip: 'secim', secenekler: ['Yüz Yüze', 'Online', 'Hibrit'] },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Toplantı sonrası aksiyon maddeleri dağıtılacak',
    oncelikGoster: false,
    bumerangGoster: true,
    varlikEtiketiGoster: false,
  },
  vardiya_nobet: {
    detayButonOzeti: 'Devir-teslim adımları, yedek kişi, saha notu',
    detayAlanlari: [
      { anahtar: 'yedek_personel', etiket: 'Yedek / Devralacak Kişi', tip: 'metin', placeholder: 'Örn: Mehmet K.' },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Devir-Teslim Adımları',
    adimlarPlaceholder: 'Örn: Kasa sayımı ve anahtar teslimi',
    notPlaceholder: 'Örn: Vardiya çıkışında devir kontrolü tamamlanmalı',
    oncelikGoster: false,
    bumerangGoster: false,
    varlikEtiketiGoster: true,
  },
  kaynak_rezervasyon: {
    detayButonOzeti: 'Teslim/iade kontrol adımları, plaka/cihaz etiketi',
    detayAlanlari: [
      { anahtar: 'cikis_km_saat', etiket: 'Çıkış Sayaç / Durum Notu', tip: 'metin', placeholder: 'Örn: 84.200 km, yakıt tam' },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Teslim Alma / İade Kontrolleri',
    adimlarPlaceholder: 'Örn: Yakıt ve temizlik kontrolü',
    notPlaceholder: 'Örn: Kullanım sonrası anahtarı danışmaya bırak',
    oncelikGoster: false,
    bumerangGoster: false,
    varlikEtiketiGoster: true,
  },
  is_plan_program: {
    detayButonOzeti: 'Risk notu, sonraki faz takibi, doküman ekle',
    detayAlanlari: [
      { anahtar: 'hedef_cikti', etiket: 'Beklenen Çıktı', tip: 'metin', placeholder: 'Örn: Saha montajı tamamlanmış rapor' },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Aşama geçişlerinde yönetici onayı gerekir',
    oncelikGoster: true,
    bumerangGoster: true,
    varlikEtiketiGoster: true,
  },
  bakim_dongusu: {
    detayButonOzeti: 'Parça/servis notu, 3/6 ay Bumerang takip kur',
    detayAlanlari: [
      { anahtar: 'servis_firmasi', etiket: 'Servis / Teknisyen', tip: 'metin', placeholder: 'Örn: ABC Teknik Servis' },
      { anahtar: 'bakim_maliyeti', etiket: 'Tahmini Bakım Bedeli (₺)', tip: 'para', placeholder: 'Örn: 6500' },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Değişen parça faturası ve bakım etiketi fotoğrafı ekle',
    oncelikGoster: true,
    bumerangGoster: true,
    varlikEtiketiGoster: true,
  },
  sayac_olcum: {
    detayButonOzeti: 'Kontrol adımları, sonraki ölçüm takibi, sayaç fotosu',
    detayAlanlari: [
      { anahtar: 'lokasyon_bolum', etiket: 'Sayaç Konumu / Bölüm', tip: 'metin', placeholder: 'Örn: Kazan dairesi ana pano' },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Ölçüm Kontrol Adımları',
    adimlarPlaceholder: 'Örn: Önceki değerle farkı kaydet',
    notPlaceholder: 'Örn: Eşik değer aşıldıysa acil bakım kartı aç',
    oncelikGoster: true,
    bumerangGoster: true,
    varlikEtiketiGoster: true,
  },
  sozlesme: {
    detayButonOzeti: 'Yükümlülük maddeleri, yenileme takibi, belge',
    detayAlanlari: [
      { anahtar: 'sozlesme_no', etiket: 'Sözleşme / Evrak No', tip: 'metin', placeholder: 'Örn: SZL-2026-09' },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Kritik Yükümlülükler',
    adimlarPlaceholder: 'Örn: Aylık SLA raporu teslimi',
    notPlaceholder: 'Örn: Bitişten 30 gün önce yenileme görüşmesi planla',
    oncelikGoster: true,
    bumerangGoster: true,
    varlikEtiketiGoster: true,
  },
  envanter_zimmet: {
    detayButonOzeti: 'Zimmet kontrol listesi, cihaz etiketi, teslim fotosu',
    detayAlanlari: [
      { anahtar: 'teslim_lokasyonu', etiket: 'Kullanım Yeri / Ofis', tip: 'metin', placeholder: 'Örn: Merkez Ofis 2. Kat' },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Zimmet Teslim Kontrolleri',
    adimlarPlaceholder: 'Örn: Şarj adaptörü ve seri no doğrulandı',
    notPlaceholder: 'Örn: Teslim anında cihaz fotoğrafı eklenmelidir',
    oncelikGoster: false,
    bumerangGoster: true,
    varlikEtiketiGoster: true,
  },
  alacak_tahsilat: {
    detayButonOzeti: 'Takip adımları, sonraki arama takibi, fatura/dekont',
    detayAlanlari: [
      { anahtar: 'yetkili_telefon', etiket: 'Cari İrtibat Notu', tip: 'metin', placeholder: 'Örn: Finans sorumlusu Ayşe Hanım' },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Tahsilat Takip Adımları',
    adimlarPlaceholder: 'Örn: Mutabakat ekstresini paylaş',
    notPlaceholder: 'Örn: Tahsilat gerçekleşince Kasa ekranına otomatik işlenir',
    oncelikGoster: true,
    bumerangGoster: true,
    varlikEtiketiGoster: false,
  },
  odeme_gider: {
    detayButonOzeti: 'IBAN/alıcı, belge no, onay adımları, dekont',
    detayAlanlari: [
      { anahtar: 'alici_iban', etiket: 'Alıcı IBAN (İsteğe Bağlı)', tip: 'metin', placeholder: 'TR...' },
      { anahtar: 'fatura_fis_no', etiket: 'Fatura / Fiş No', tip: 'metin', placeholder: 'Örn: GIB2026000412' },
    ],
    adimlarGoster: true,
    adimlarBaslik: 'Ödeme Kontrol Adımları',
    adimlarPlaceholder: 'Örn: Fatura ve tutar karşılaştırması',
    notPlaceholder: 'Örn: Ödeme sonrası dekont görseli ekle',
    oncelikGoster: true,
    bumerangGoster: false,
    varlikEtiketiGoster: false,
  },
  teklif_hakedis: {
    detayButonOzeti: 'Geçerlilik süresi, teslim koşulu, sonraki takip',
    detayAlanlari: [
      { anahtar: 'gecerlilik_gun', etiket: 'Teklif Geçerliliği', tip: 'secim', secenekler: ['7 Gün', '15 Gün', '30 Gün'] },
      { anahtar: 'teslim_kosulu', etiket: 'Teslim / Ödeme Koşulu', tip: 'metin', placeholder: 'Örn: %50 peşin, 7 iş günü teslim' },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Onaylanan teklif doğrudan tahsilat kartına dönüşebilir',
    oncelikGoster: false,
    bumerangGoster: true,
    varlikEtiketiGoster: false,
  },
  aidat_toplu: {
    detayButonOzeti: 'IBAN/ödeme notu, dönem takip hatırlatması',
    detayAlanlari: [
      { anahtar: 'aidat_iban', etiket: 'Tahsilat IBAN', tip: 'metin', placeholder: 'TR...' },
    ],
    adimlarGoster: false,
    notPlaceholder: 'Örn: Ödeme açıklamasına daire/isim yazılması rica olunur',
    oncelikGoster: false,
    bumerangGoster: true,
    varlikEtiketiGoster: true,
  },
};
