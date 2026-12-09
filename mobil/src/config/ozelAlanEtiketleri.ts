import {
  DINAMIK_OZEL_ALAN_ETIKETLERI,
  tutarBicimle,
} from '../utils/helpers';

export const GIZLI_OZEL_ALANLAR = new Set([
  'alt_tur',
  'alt_tur_etiket',
  'tamamlanma_notu',
  'saat_baslangic',
  'saat_bitis',
]);

export const ONCELIK_ETIKETLERI: Record<string, string> = {
  dusuk: 'Düşük',
  normal: 'Normal',
  yuksek: 'Yüksek',
  acil: 'Acil',
};

export const OZEL_ALAN_ETIKETLERI: Record<string, string> = {
  ...DINAMIK_OZEL_ALAN_ETIKETLERI,
  // 32 alt başlık için ek/eksik anahtar karşılıkları
  hatirlatma: 'Hatırlatma',
  tekrar_periyodu: 'Tekrar Periyodu',
  iban_bilgisi: 'IBAN / Açıklama',
  birim_bolum: 'Birim / Alan',
  talep_turu: 'Talep Türü',
  gerekce: 'Gerekçe / Beklenti',
  onay_ozeti: 'Onay Özeti / Kriteri',
  birim: 'Birim',
  adet: 'Adet',
  // İzole ve özel kart alanları
  yer_mekan: 'Yer / Mekan',
  takip_dongusu: 'Takip Döngüsü',
  bakim_konusu: 'Bakım Konusu',
  belge_konu: 'Belge Konusu',
  referans_no: 'Referans No',
  // Mevcut tüm detay alanları
  tahmini_butce: 'Tahmini Bütçe (₺)',
  reyon_notu: 'Reyon / Marka Tercihi',
  karar_kriteri: 'Öncelikli Kriter',
  iletisim_tercihi: 'Dönüş Şekli',
  tahmini_sure: 'Tahmini Süre',
  katilim_durumu_notu: 'Masa / Rezervasyon',
  randevu_ref: 'Randevu / Sıra No',
  konaklama_bilgisi: 'Otel / Konaklama',
  rezervasyon_kodu: 'PNR / Rezervasyon Kodu',
  ev_butce: 'Tahmini Bütçe (₺)',
  hatirlatma_kanali: 'Önem Derecesi',
  rutin_notu: 'Uygulama Kuralı',
  hediye_fikri: 'Hediye / Kutlama Fikri',
  hediye_butcesi: 'Bütçe (₺)',
  servis_iletisim: 'Yetkili Servis / Kurum',
  tahmini_maliyet: 'Tahmini Ücret (₺)',
  odeme_yontemi: 'Ödeme Şekli',
  harcama_yeri: 'Harcama Yeri / Fiş No',
  abone_tesisat_no: 'Abone / Tesisat No',
  banka_hesap_adi: 'Banka / Kart Adı',
  tahmini_efor: 'Tahmini Efor',
  referans_kodu: 'Evrak / Form Kodu',
  teslim_alan_kisi: 'Teslim Alan Yetkili',
  toplanti_turu: 'Katılım Şekli',
  yedek_personel: 'Yedek / Devralacak Kişi',
  cikis_km_saat: 'Çıkış Sayaç / Durum',
  hedef_cikti: 'Beklenen Çıktı',
  servis_firmasi: 'Servis / Teknisyen',
  bakim_maliyeti: 'Bakım Bedeli (₺)',
  lokasyon_bolum: 'Sayaç Konumu',
  sozlesme_no: 'Sözleşme No',
  teslim_lokasyonu: 'Kullanım Yeri',
  yetkili_telefon: 'Cari İrtibat Notu',
  alici_iban: 'Alıcı IBAN',
  fatura_fis_no: 'Fatura / Fiş No',
  gecerlilik_gun: 'Teklif Geçerliliği',
  teslim_kosulu: 'Teslim / Ödeme Koşulu',
  aidat_iban: 'Tahsilat IBAN',
  oncelik: 'Öncelik',
  hedef_tarih: 'Tarih',
  tarih: 'Tarih',
  bitis_tarihi: 'Bitiş Tarihi',
  saat: 'Saat',
  saat_araligi: 'Saat Aralığı',
  konum: 'Yer',
  mekan: 'Yer',
  yer_konum: 'Yer / Konum',
  konum_link: 'Konum / Link',
  tutar: 'Tutar',
  ara_toplam: 'Ara Toplam',
  kdv_orani: 'KDV Oranı',
  genel_toplam: 'Genel Toplam',
  teklif_kalemleri: 'Teklif Kalemleri',
  kisi_basi_pay: 'Kişi Başı Pay',
  kisi_sayisi: 'Kişi Sayısı',
  dagitim_modu: 'Dağıtım Modu',
  donem: 'Dönem',
  gorev_yeri_rol: 'Görev Yeri / Rol',
  yillik_tekrar: 'Yıllık Tekrar',
  aylik_tekrar: 'Aylık Tekrar',
  hesap_yonu: 'Yön',
  kurum_kalem: 'Kurum / Kalem',
  odeme_periyodu: 'Ödeme Periyodu',
  odeme_gunu: 'Ödeme Günü',
  belge_cihaz_plaka: 'Belge / Cihaz / Plaka',
  erken_uyari: 'Erken Uyarı',
  ne_zamana_kadar: 'Ne Zamana Kadar',
  kisi_kurum: 'Kişi / Kurum',
  adres_not: 'Adres / Not',
  rota_yer: 'Rota / Yer',
  teslim_ref_yer: 'Teslim Ref / Yer',
  kaynak_adi: 'Kaynak',
  kullanim_amaci: 'Kullanım Amacı',
  sorumlu_birim: 'Sorumlu Birim',
  varlik_cihaz_plaka: 'Varlık / Cihaz / Plaka',
  bakim_periyodu: 'Bakım Periyodu',
  cihaz_sayac_adi: 'Cihaz / Sayaç',
  mevcut_deger: 'Mevcut Değer',
  hedef_esik: 'Hedef / Eşik',
  karsi_taraf_firma: 'Karşı Taraf / Firma',
  yenileme_uyarisi: 'Yenileme Uyarısı',
  demirbas_adi: 'Demirbaş',
  seri_kod_no: 'Seri / Kod No',
  envanter_durumu: 'Durum',
  odeme_kanali: 'Ödeme Kanalı',
  cari_musteri: 'Cari / Müşteri',
  belge_fatura_no: 'Belge / Fatura No',
  gider_kalemi: 'Gider Kalemi',
  magaza_market: 'Market / Yer',
  degerlendirme_notu: 'Değerlendirme Notu',
  kisa_not: 'Not',
  plan_notu: 'Plan Notu',
};

export function ozelAlanAnahtariFormatla(anahtar: string): string {
  if (OZEL_ALAN_ETIKETLERI[anahtar]) {
    return OZEL_ALAN_ETIKETLERI[anahtar];
  }
  return anahtar
    .split('_')
    .filter(Boolean)
    .map((parca) => parca.charAt(0).toUpperCase() + parca.slice(1))
    .join(' ');
}

export function ozelAlanDegeriFormatla(
  anahtar: string,
  deger: unknown,
  paraBirimi = 'TRY'
): string {
  if (deger === null || deger === undefined || String(deger).trim() === '') {
    return '-';
  }
  if (typeof deger === 'boolean') {
    return deger ? 'Evet' : 'Hayır';
  }

  if (Array.isArray(deger)) {
    return deger
      .map((item: any) =>
        item && typeof item === 'object' && 'ad' in item
          ? `${item.ad} (${item.adet} × ${item.birimFiyat} ₺)`
          : String(item)
      )
      .join('\n');
  }

  const metin = String(deger).trim();

  if (anahtar === 'oncelik') {
    return ONCELIK_ETIKETLERI[metin.toLowerCase()] ?? metin;
  }

  if (
    anahtar === 'hedef_tarih' ||
    anahtar === 'tarih' ||
    anahtar === 'bitis_tarihi' ||
    /^\d{4}-\d{2}-\d{2}/.test(metin)
  ) {
    const tarih = new Date(metin.length === 10 ? `${metin}T00:00:00` : metin);
    if (!Number.isNaN(tarih.getTime())) {
      return tarih.toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
  }

  if (
    (anahtar === 'tutar' ||
      anahtar === 'ara_toplam' ||
      anahtar === 'genel_toplam' ||
      anahtar === 'kisi_basi_pay') &&
    !Number.isNaN(Number(metin))
  ) {
    return tutarBicimle(Number(metin), paraBirimi || 'TRY');
  }

  return metin;
}
