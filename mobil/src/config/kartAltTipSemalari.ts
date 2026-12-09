import { ArketipTipi, GorunumModu } from '../types';
import { DETAY_SEMALARI, DetaySemasi } from './kartDetaySemalari';

export type { DetaySemasi };

export type TarihSecimModu =
  | 'yok'
  | 'gun'
  | 'gun_saat'
  | 'saat_araligi'
  | 'tarih_araligi'
  | 'vardiya';

export type ChecklistModu =
  | 'yok'
  | 'adimlar'
  | 'alisveris'
  | 'secenekler'
  | 'kalemler';

export type OzelAlanTipi = 'metin' | 'sayi' | 'para' | 'secim' | 'anahtar';

export interface AltTipOzelAlani {
  anahtar: string;
  etiket: string;
  tip: OzelAlanTipi;
  placeholder?: string;
  secenekler?: readonly string[];
  varsayilan?: string | boolean;
  zorunlu?: boolean;
}

export interface KartAltTipSemasi {
  kod: string;
  etiket: string;
  baslikPlaceholder: string;
  tarihModu: TarihSecimModu;
  tarihEtiketi?: string;
  varsayilanGorselZorunlu?: boolean;
  oncelikGoster?: boolean;
  checklistModu?: ChecklistModu;
  checklistBaslik?: string;
  checklistPlaceholder?: string;
  ozelAlanlar: readonly AltTipOzelAlani[];
  detaySemasi?: DetaySemasi;
}

export function detaySemasiGetir(sema?: KartAltTipSemasi | null): DetaySemasi {
  if (sema?.detaySemasi) return sema.detaySemasi;
  if (sema?.kod && DETAY_SEMALARI[sema.kod]) return DETAY_SEMALARI[sema.kod];
  return {
    detayButonOzeti: 'Adımlar, not ve görsel ekle',
    detayAlanlari: [],
    adimlarGoster: sema?.checklistModu !== 'alisveris' && sema?.checklistModu !== 'kalemler' && sema?.checklistModu !== 'secenekler' && sema?.checklistModu !== 'adimlar',
    adimlarBaslik: 'Adımlar',
    adimlarPlaceholder: 'Örn: Adım ekle',
    notPlaceholder: 'Varsa kısa not veya açıklama yazın...',
    oncelikGoster: sema?.oncelikGoster ?? true,
    sonrakiKontrolGoster: false,
    varlikEtiketiGoster: false,
  };
}

const HAM_KART_ALT_TIP_SEMALARI: Record<
  GorunumModu,
  Record<ArketipTipi, readonly KartAltTipSemasi[]>
> = {
  bireysel: {
    surec_gorev: [
      {
        kod: 'yapilacak',
        etiket: 'Yapılacak',
        baslikPlaceholder: 'Örn: Kargoyu şubeden teslim al',
        tarihModu: 'gun',
        tarihEtiketi: 'Hedef Gün',
        oncelikGoster: true,
        checklistModu: 'adimlar',
        checklistBaslik: 'Adımlar',
        checklistPlaceholder: 'Örn: Takip numarasını kontrol et',
        ozelAlanlar: [
          {
            anahtar: 'kisa_not',
            etiket: 'Kısa Not',
            tip: 'metin',
            placeholder: 'Örn: Akşam 18:00 öncesi uğranacak',
          },
        ],
      },
      {
        kod: 'alisveris_liste',
        etiket: 'Alışveriş / Liste',
        baslikPlaceholder: 'Örn: Haftalık market alışverişi',
        tarihModu: 'yok',
        oncelikGoster: false,
        checklistModu: 'alisveris',
        checklistBaslik: 'Alınacaklar Listesi',
        checklistPlaceholder: 'Örn: Süt',
        ozelAlanlar: [
          {
            anahtar: 'magaza_market',
            etiket: 'Market / Yer (İsteğe Bağlı)',
            tip: 'metin',
            placeholder: 'Örn: Mahalle marketi veya manav',
          },
        ],
      },
      {
        kod: 'karar_fikir',
        etiket: 'Karar / Fikir',
        baslikPlaceholder: 'Örn: Yaz tatili rotası seçimi',
        tarihModu: 'gun',
        tarihEtiketi: 'Son Karar Günü',
        checklistModu: 'secenekler',
        checklistBaslik: 'Seçenekler',
        checklistPlaceholder: 'Örn: Seçenek A: Kaş',
        ozelAlanlar: [
          {
            anahtar: 'degerlendirme_notu',
            etiket: 'Değerlendirme Notu',
            tip: 'metin',
            placeholder: 'Örn: Ulaşım ve bütçe açısından kıyaslayalım',
          },
        ],
      },
      {
        kod: 'rica_istek',
        etiket: 'Rica / İstek',
        baslikPlaceholder: 'Örn: Akşam gelirken ekmek alır mısın?',
        tarihModu: 'yok',
        oncelikGoster: true,
        ozelAlanlar: [
          {
            anahtar: 'ne_zamana_kadar',
            etiket: 'Ne Zamana Kadar?',
            tip: 'secim',
            secenekler: ['Bugün', 'Bu Hafta', 'Esnek'],
            varsayilan: 'Bugün',
          },
          {
            anahtar: 'kisa_not',
            etiket: 'Kısa Not',
            tip: 'metin',
            placeholder: 'Örn: Tam buğday olsun lütfen',
          },
        ],
      },
    ],
    zaman_kaynak: [
      {
        kod: 'bulusma_etkinlik',
        etiket: 'Buluşma / Etkinlik',
        baslikPlaceholder: 'Örn: Cumartesi akşam kahvesi',
        tarihModu: 'saat_araligi',
        tarihEtiketi: 'Buluşma Günü ve Saati',
        ozelAlanlar: [
          {
            anahtar: 'yer_konum',
            etiket: 'Yer / Konum',
            tip: 'metin',
            placeholder: 'Örn: Moda Sahil Kahve',
          },
        ],
      },
      {
        kod: 'randevu_ziyaret',
        etiket: 'Randevu / Ziyaret',
        baslikPlaceholder: 'Örn: Diş hekimi kontrol randevusu',
        tarihModu: 'gun_saat',
        tarihEtiketi: 'Randevu Günü ve Saati',
        ozelAlanlar: [
          {
            anahtar: 'kisi_kurum',
            etiket: 'Kişi / Kurum Adı',
            tip: 'metin',
            placeholder: 'Örn: Dr. Ahmet Yılmaz / Klinik',
          },
          {
            anahtar: 'adres_not',
            etiket: 'Adres / Not',
            tip: 'metin',
            placeholder: 'Örn: 2. kat, 15 dk erken gidilecek',
          },
          {
            anahtar: 'hatirlatma',
            etiket: 'Hatırlatma',
            tip: 'secim',
            secenekler: ['1 saat önce', '1 gün önce'],
            varsayilan: '1 saat önce',
          },
        ],
      },
      {
        kod: 'seyahat_program',
        etiket: 'Seyahat / Program',
        baslikPlaceholder: 'Örn: Hafta sonu Kapadokya gezisi',
        tarihModu: 'tarih_araligi',
        tarihEtiketi: 'Başlangıç & Bitiş Tarihi',
        checklistModu: 'adimlar',
        checklistBaslik: 'Hazırlık Listesi',
        checklistPlaceholder: 'Örn: Kimlik ve şarj kablosu',
        ozelAlanlar: [
          {
            anahtar: 'rota_yer',
            etiket: 'Rota / Yer',
            tip: 'metin',
            placeholder: 'Örn: İstanbul → Nevşehir',
          },
        ],
      },
      {
        kod: 'ev_aile_plani',
        etiket: 'Ev / Aile Planı',
        baslikPlaceholder: 'Örn: Pazar aile kahvaltısı ve ev düzeni',
        tarihModu: 'gun_saat',
        tarihEtiketi: 'Plan Günü ve Saati',
        checklistModu: 'adimlar',
        checklistBaslik: 'Plan Maddeleri',
        checklistPlaceholder: 'Örn: Masa hazırlığı',
        ozelAlanlar: [
          {
            anahtar: 'plan_notu',
            etiket: 'Plan Notu',
            tip: 'metin',
            placeholder: 'Örn: Misafirler 11:00 gibi gelecek',
          },
        ],
      },
    ],
    varlik_dongu: [
      {
        kod: 'tek_seferlik',
        etiket: 'Tek Seferlik',
        baslikPlaceholder: 'Örn: İlacı saat 21:00’de iç',
        tarihModu: 'gun_saat',
        tarihEtiketi: 'Hatırlatma Zamanı',
        oncelikGoster: false,
        ozelAlanlar: [
          {
            anahtar: 'kisa_not',
            etiket: 'Kısa Not',
            tip: 'metin',
            placeholder: 'Örn: Tok karnına alınacak',
          },
        ],
      },
      {
        kod: 'duzenli_tekrarli',
        etiket: 'Düzenli / Tekrarlı',
        baslikPlaceholder: 'Örn: Salon bitkilerini sula',
        tarihModu: 'gun_saat',
        tarihEtiketi: 'İlk Tarih ve Saat',
        ozelAlanlar: [
          {
            anahtar: 'tekrar_periyodu',
            etiket: 'Tekrar Periyodu',
            tip: 'secim',
            secenekler: ['Günlük', 'Haftalık', 'Aylık', 'Yıllık'],
            varsayilan: 'Haftalık',
          },
        ],
      },
      {
        kod: 'onemli_gun',
        etiket: 'Önemli Gün',
        baslikPlaceholder: 'Örn: Evlilik yıldönümü veya doğum günü',
        tarihModu: 'gun',
        tarihEtiketi: 'Tarih',
        ozelAlanlar: [
          {
            anahtar: 'yillik_tekrar',
            etiket: 'Her yıl otomatik tekrarla',
            tip: 'anahtar',
            varsayilan: true,
          },
          {
            anahtar: 'erken_uyari',
            etiket: 'Erken Uyarı',
            tip: 'secim',
            secenekler: ['1 hafta önce', '3 gün önce', 'Aynı gün'],
            varsayilan: '3 gün önce',
          },
        ],
      },
      {
        kod: 'evrak_bakim',
        etiket: 'Evrak / Bakım Takibi',
        baslikPlaceholder: 'Örn: Araç muayene veya kombi bakımı',
        tarihModu: 'gun',
        tarihEtiketi: 'Son Geçerlilik Tarihi',
        ozelAlanlar: [
          {
            anahtar: 'belge_cihaz_plaka',
            etiket: 'Belge / Cihaz / Plaka',
            tip: 'metin',
            placeholder: 'Örn: 34 ABC 123 veya Kombi / Pasaport',
          },
          {
            anahtar: 'erken_uyari',
            etiket: 'Erken Uyarı',
            tip: 'secim',
            secenekler: ['30 gün', '15 gün', '7 gün'],
            varsayilan: '15 gün',
          },
        ],
      },
    ],
    transfer_deger: [
      {
        kod: 'borc_alacak',
        etiket: 'Borç / Alacak',
        baslikPlaceholder: 'Örn: Emanet ödeme iadesi',
        tarihModu: 'gun',
        tarihEtiketi: 'Vade Tarihi',
        ozelAlanlar: [
          {
            anahtar: 'tutar',
            etiket: 'Tutar (₺)',
            tip: 'para',
            placeholder: '0.00',
            zorunlu: true,
          },
          {
            anahtar: 'hesap_yonu',
            etiket: 'Yön',
            tip: 'secim',
            secenekler: ['Alacağım', 'Borcum'],
            varsayilan: 'Alacağım',
          },
          {
            anahtar: 'iban_bilgisi',
            etiket: 'IBAN / Açıklama',
            tip: 'metin',
            placeholder: 'TR... (İsteğe bağlı)',
          },
        ],
      },
      {
        kod: 'ortak_masraf',
        etiket: 'Ortak Masraf',
        baslikPlaceholder: 'Örn: Akşam yemeği veya ortak ev masrafı',
        tarihModu: 'gun',
        tarihEtiketi: 'Hesaplaşma Günü',
        ozelAlanlar: [
          {
            anahtar: 'tutar',
            etiket: 'Toplam Tutar (₺)',
            tip: 'para',
            placeholder: '0.00',
            zorunlu: true,
          },
          {
            anahtar: 'kisi_sayisi',
            etiket: 'Kişi Sayısı',
            tip: 'sayi',
            placeholder: '2',
            varsayilan: '2',
          },
        ],
      },
      {
        kod: 'fatura_aidat',
        etiket: 'Fatura / Aidat',
        baslikPlaceholder: 'Örn: Elektrik faturası veya apartman aidatı',
        tarihModu: 'gun',
        tarihEtiketi: 'Son Ödeme Tarihi',
        ozelAlanlar: [
          {
            anahtar: 'tutar',
            etiket: 'Tutar (₺)',
            tip: 'para',
            placeholder: '0.00',
            zorunlu: true,
          },
          {
            anahtar: 'kurum_kalem',
            etiket: 'Kurum / Kalem',
            tip: 'secim',
            secenekler: ['Elektrik', 'Doğalgaz', 'Su', 'İnternet', 'Aidat', 'Diğer'],
            varsayilan: 'Aidat',
          },
          {
            anahtar: 'aylik_tekrar',
            etiket: 'Her ay tekrarla',
            tip: 'anahtar',
            varsayilan: false,
          },
        ],
      },
      {
        kod: 'duzenli_odeme',
        etiket: 'Düzenli Ödeme',
        baslikPlaceholder: 'Örn: Kira veya kurs ödemesi',
        tarihModu: 'yok',
        ozelAlanlar: [
          {
            anahtar: 'tutar',
            etiket: 'Tutar (₺)',
            tip: 'para',
            placeholder: '0.00',
            zorunlu: true,
          },
          {
            anahtar: 'odeme_periyodu',
            etiket: 'Ödeme Periyodu',
            tip: 'secim',
            secenekler: ['Aylık', '3 Aylık', 'Yıllık'],
            varsayilan: 'Aylık',
          },
          {
            anahtar: 'odeme_gunu',
            etiket: 'Ayın Ödeme Günü',
            tip: 'sayi',
            placeholder: 'Örn: 15',
          },
        ],
      },
    ],
  },
  kurumsal: {
    surec_gorev: [
      {
        kod: 'gorev_atama',
        etiket: 'Görev Atama',
        baslikPlaceholder: 'Örn: Haftalık depo sayımını tamamla',
        tarihModu: 'gun',
        tarihEtiketi: 'Hedef Tarih',
        oncelikGoster: true,
        checklistModu: 'adimlar',
        checklistBaslik: 'İş Adımları',
        checklistPlaceholder: 'Örn: Raf etiketlerini güncelle',
        ozelAlanlar: [
          {
            anahtar: 'birim_bolum',
            etiket: 'Birim / Alan',
            tip: 'metin',
            placeholder: 'Örn: Ana Depo / Saha',
          },
        ],
      },
      {
        kod: 'talep_istek',
        etiket: 'Talep / İstek',
        baslikPlaceholder: 'Örn: Ekipman veya malzeme talebi',
        tarihModu: 'gun',
        tarihEtiketi: 'İstenen Termin',
        oncelikGoster: true,
        ozelAlanlar: [
          {
            anahtar: 'talep_turu',
            etiket: 'Talep Türü',
            tip: 'secim',
            secenekler: ['Malzeme', 'İzin', 'Destek', 'Diğer'],
            varsayilan: 'Malzeme',
          },
          {
            anahtar: 'gerekce',
            etiket: 'Gerekçe / Beklenti',
            tip: 'metin',
            placeholder: 'Örn: Üretim hattı için acil ihtiyaç',
          },
        ],
      },
      {
        kod: 'onay_karti',
        etiket: 'Onay Kartı',
        baslikPlaceholder: 'Örn: Satın alma bütçe onayı',
        tarihModu: 'gun',
        tarihEtiketi: 'Son Karar Tarihi',
        ozelAlanlar: [
          {
            anahtar: 'onay_ozeti',
            etiket: 'Onay Özeti / Kriteri',
            tip: 'metin',
            placeholder: 'Örn: 3 tedarikçi teklifi kıyaslandı',
          },
          {
            anahtar: 'tutar',
            etiket: 'İlgili Tutar (₺, İsteğe Bağlı)',
            tip: 'para',
            placeholder: '0.00',
          },
        ],
      },
      {
        kod: 'teslim_kontrol',
        etiket: 'Teslim Kontrol',
        baslikPlaceholder: 'Örn: Müşteri sevkiyatı teslim kontrolü',
        tarihModu: 'gun',
        tarihEtiketi: 'Teslim Tarihi',
        varsayilanGorselZorunlu: true,
        checklistModu: 'adimlar',
        checklistBaslik: 'Kontrol Maddeleri',
        checklistPlaceholder: 'Örn: İrsaliye imzalandı mı?',
        ozelAlanlar: [
          {
            anahtar: 'teslim_ref_yer',
            etiket: 'Teslim / Referans No veya Yer',
            tip: 'metin',
            placeholder: 'Örn: İrsaliye #402 / Ankara Şube',
          },
        ],
      },
    ],
    zaman_kaynak: [
      {
        kod: 'randevu_toplanti',
        etiket: 'Randevu / Toplantı',
        baslikPlaceholder: 'Örn: Müşteri durum değerlendirme toplantısı',
        tarihModu: 'saat_araligi',
        tarihEtiketi: 'Toplantı Günü ve Saati',
        checklistModu: 'adimlar',
        checklistBaslik: 'Gündem Maddeleri',
        checklistPlaceholder: 'Örn: Aylık bütçe sunumu',
        ozelAlanlar: [
          {
            anahtar: 'konum_link',
            etiket: 'Konum veya Online Link',
            tip: 'metin',
            placeholder: 'Örn: Merkez Ofis / Meet bağlantısı',
          },
        ],
      },
      {
        kod: 'vardiya_nobet',
        etiket: 'Vardiya / Nöbet',
        baslikPlaceholder: 'Örn: Hafta sonu saha nöbeti',
        tarihModu: 'vardiya',
        tarihEtiketi: 'Vardiya Günü ve Saati',
        ozelAlanlar: [
          {
            anahtar: 'gorev_yeri_rol',
            etiket: 'Görev Yeri / Rol',
            tip: 'metin',
            placeholder: 'Örn: Giriş Resepsiyon / Teknik Ekip',
          },
        ],
      },
      {
        kod: 'kaynak_rezervasyon',
        etiket: 'Kaynak Rezervasyon',
        baslikPlaceholder: 'Örn: Toplantı salonu veya şirket aracı rezervasyonu',
        tarihModu: 'saat_araligi',
        tarihEtiketi: 'Rezervasyon Günü ve Saati',
        ozelAlanlar: [
          {
            anahtar: 'kaynak_adi',
            etiket: 'Kaynak',
            tip: 'secim',
            secenekler: ['Araç', 'Toplantı Odası', 'Ekipman', 'Diğer'],
            varsayilan: 'Toplantı Odası',
          },
          {
            anahtar: 'kullanim_amaci',
            etiket: 'Kullanım Amacı / Detay',
            tip: 'metin',
            placeholder: 'Örn: 34 XYZ 99 — Müşteri ziyareti',
          },
        ],
      },
      {
        kod: 'is_plan_program',
        etiket: 'İş Plan / Program',
        baslikPlaceholder: 'Örn: Q4 saha kurulum programı',
        tarihModu: 'tarih_araligi',
        tarihEtiketi: 'Başlangıç & Bitiş Tarihi',
        checklistModu: 'adimlar',
        checklistBaslik: 'Aşamalar / Kilometre Taşları',
        checklistPlaceholder: 'Örn: Ön keşif tamamlanacak',
        ozelAlanlar: [
          {
            anahtar: 'sorumlu_birim',
            etiket: 'Sorumlu Birim',
            tip: 'metin',
            placeholder: 'Örn: Operasyon Ekibi',
          },
        ],
      },
    ],
    varlik_dongu: [
      {
        kod: 'bakim_dongusu',
        etiket: 'Bakım Döngüsü',
        baslikPlaceholder: 'Örn: Jeneratör periyodik bakımı',
        tarihModu: 'gun',
        tarihEtiketi: 'Sonraki Bakım Tarihi',
        checklistModu: 'adimlar',
        checklistBaslik: 'Kontrol Listesi',
        checklistPlaceholder: 'Örn: Yağ seviyesi kontrolü',
        ozelAlanlar: [
          {
            anahtar: 'varlik_cihaz_plaka',
            etiket: 'Varlık / Cihaz / Plaka',
            tip: 'metin',
            placeholder: 'Örn: Jeneratör-02 / 34 ABC 45',
          },
          {
            anahtar: 'bakim_periyodu',
            etiket: 'Bakım Periyodu',
            tip: 'secim',
            secenekler: ['Aylık', '3 Aylık', '6 Aylık', 'Yıllık'],
            varsayilan: '3 Aylık',
          },
        ],
      },
      {
        kod: 'sayac_olcum',
        etiket: 'Sayaç / Ölçüm',
        baslikPlaceholder: 'Örn: Şirket aracı kilometre veya sayaç okuması',
        tarihModu: 'gun',
        tarihEtiketi: 'Ölçüm Tarihi',
        ozelAlanlar: [
          {
            anahtar: 'cihaz_sayac_adi',
            etiket: 'Cihaz / Sayaç Adı',
            tip: 'metin',
            placeholder: 'Örn: Ana Elektrik Sayacı / Araç',
          },
          {
            anahtar: 'mevcut_deger',
            etiket: 'Mevcut Değer',
            tip: 'sayi',
            placeholder: '0',
          },
          {
            anahtar: 'birim',
            etiket: 'Birim',
            tip: 'secim',
            secenekler: ['km', 'saat', 'kWh', 'adet'],
            varsayilan: 'km',
          },
          {
            anahtar: 'hedef_esik',
            etiket: 'Hedef / Eşik Değeri',
            tip: 'sayi',
            placeholder: 'Örn: 15000',
          },
        ],
      },
      {
        kod: 'sozlesme',
        etiket: 'Sözleşme',
        baslikPlaceholder: 'Örn: Ofis kira sözleşmesi yenileme',
        tarihModu: 'tarih_araligi',
        tarihEtiketi: 'Başlangıç & Bitiş Tarihi',
        ozelAlanlar: [
          {
            anahtar: 'karsi_taraf_firma',
            etiket: 'Karşı Taraf / Firma Adı',
            tip: 'metin',
            placeholder: 'Örn: Anadolu Lojistik A.Ş.',
          },
          {
            anahtar: 'yenileme_uyarisi',
            etiket: 'Yenileme Uyarısı',
            tip: 'secim',
            secenekler: ['15 gün önce', '30 gün önce', '60 gün önce'],
            varsayilan: '30 gün önce',
          },
          {
            anahtar: 'tutar',
            etiket: 'Sözleşme Bedeli (₺, İsteğe Bağlı)',
            tip: 'para',
            placeholder: '0.00',
          },
        ],
      },
      {
        kod: 'envanter_zimmet',
        etiket: 'Envanter / Zimmet',
        baslikPlaceholder: 'Örn: Dizüstü bilgisayar zimmet teslimi',
        tarihModu: 'gun',
        tarihEtiketi: 'Zimmet Tarihi',
        ozelAlanlar: [
          {
            anahtar: 'demirbas_adi',
            etiket: 'Demirbaş / Ürün Adı',
            tip: 'metin',
            placeholder: 'Örn: MacBook Pro 14"',
          },
          {
            anahtar: 'seri_kod_no',
            etiket: 'Seri / Kod No',
            tip: 'metin',
            placeholder: 'Örn: SN-88421',
          },
          {
            anahtar: 'adet',
            etiket: 'Adet',
            tip: 'sayi',
            placeholder: '1',
            varsayilan: '1',
          },
          {
            anahtar: 'envanter_durumu',
            etiket: 'Durum',
            tip: 'secim',
            secenekler: ['Sağlam', 'Bakım Gerekli', 'Hasarlı'],
            varsayilan: 'Sağlam',
          },
        ],
      },
    ],
    transfer_deger: [
      {
        kod: 'alacak_tahsilat',
        etiket: 'Alacak / Tahsilat',
        baslikPlaceholder: 'Örn: Mart ayı müşteri fatura tahsilatı',
        tarihModu: 'gun',
        tarihEtiketi: 'Vade Tarihi',
        ozelAlanlar: [
          {
            anahtar: 'tutar',
            etiket: 'Tutar (₺)',
            tip: 'para',
            placeholder: '0.00',
            zorunlu: true,
          },
          {
            anahtar: 'odeme_kanali',
            etiket: 'Ödeme Kanalı',
            tip: 'secim',
            secenekler: ['Nakit', 'Banka', 'Kart', 'Çek'],
            varsayilan: 'Banka',
          },
          {
            anahtar: 'cari_musteri',
            etiket: 'Cari / Müşteri',
            tip: 'metin',
            placeholder: 'Örn: Yılmaz Ticaret',
          },
          {
            anahtar: 'belge_fatura_no',
            etiket: 'Belge / Fatura No',
            tip: 'metin',
            placeholder: 'Örn: FAT-2026-014',
          },
        ],
      },
      {
        kod: 'odeme_gider',
        etiket: 'Ödeme / Gider',
        baslikPlaceholder: 'Örn: Tedarikçi veya kira ödemesi',
        tarihModu: 'gun',
        tarihEtiketi: 'Ödeme Tarihi',
        ozelAlanlar: [
          {
            anahtar: 'tutar',
            etiket: 'Tutar (₺)',
            tip: 'para',
            placeholder: '0.00',
            zorunlu: true,
          },
          {
            anahtar: 'gider_kalemi',
            etiket: 'Gider Kalemi',
            tip: 'secim',
            secenekler: ['Tedarik', 'Personel', 'Kira', 'Yakıt / Lojistik', 'Diğer'],
            varsayilan: 'Tedarik',
          },
        ],
      },
      {
        kod: 'teklif_hakedis',
        etiket: 'Teklif / Hakediş',
        baslikPlaceholder: 'Örn: Aylık taşeron hakedişi veya müşteri teklifi',
        tarihModu: 'gun',
        tarihEtiketi: 'Geçerlilik Tarihi',
        checklistModu: 'kalemler',
        checklistBaslik: 'Teklif / Hakediş Kalemleri',
        checklistPlaceholder: 'Örn: Montaj işçiliği',
        ozelAlanlar: [
          {
            anahtar: 'kdv_orani',
            etiket: 'KDV Oranı',
            tip: 'secim',
            secenekler: ['%0', '%10', '%20'],
            varsayilan: '%20',
          },
        ],
      },
      {
        kod: 'aidat_toplu',
        etiket: 'Aidat / Toplu Dağıtım',
        baslikPlaceholder: 'Örn: Aralık 2026 aidat veya ortak ödeme',
        tarihModu: 'gun',
        tarihEtiketi: 'Son Ödeme Tarihi',
        ozelAlanlar: [
          {
            anahtar: 'dagitim_modu',
            etiket: 'Dağıtım Modu',
            tip: 'secim',
            secenekler: ['Kişi Başı Tutar', 'Toplam Tutarı Eşit Böl'],
            varsayilan: 'Kişi Başı Tutar',
          },
          {
            anahtar: 'tutar',
            etiket: 'Tutar (₺)',
            tip: 'para',
            placeholder: '0.00',
            zorunlu: true,
          },
          {
            anahtar: 'donem',
            etiket: 'Dönem',
            tip: 'metin',
            placeholder: 'Örn: Aralık 2026',
          },
        ],
      },
    ],
  },
};

function semalariDetayla(
  ham: Record<GorunumModu, Record<ArketipTipi, readonly KartAltTipSemasi[]>>
): Record<GorunumModu, Record<ArketipTipi, readonly KartAltTipSemasi[]>> {
  const sonuc = {} as Record<GorunumModu, Record<ArketipTipi, readonly KartAltTipSemasi[]>>;
  for (const mod of Object.keys(ham) as GorunumModu[]) {
    sonuc[mod] = {} as Record<ArketipTipi, readonly KartAltTipSemasi[]>;
    for (const arketip of Object.keys(ham[mod]) as ArketipTipi[]) {
      sonuc[mod][arketip] = ham[mod][arketip].map((item) => ({
        ...item,
        detaySemasi: item.detaySemasi ?? DETAY_SEMALARI[item.kod],
      }));
    }
  }
  return sonuc;
}

export const KART_ALT_TIP_SEMALARI = semalariDetayla(HAM_KART_ALT_TIP_SEMALARI);

export function altTipSemasiBul(
  mod: GorunumModu,
  arketip: ArketipTipi | null | undefined,
  altTipKodu: string | null | undefined
): KartAltTipSemasi | null {
  if (!arketip || !altTipKodu) return null;
  const liste = KART_ALT_TIP_SEMALARI[mod]?.[arketip] ?? [];
  return liste.find((x) => x.kod === altTipKodu) ?? null;
}

export function altTipListesiGetir(
  mod: GorunumModu,
  arketip: ArketipTipi | null | undefined
): readonly KartAltTipSemasi[] {
  if (!arketip) return [];
  return KART_ALT_TIP_SEMALARI[mod]?.[arketip] ?? [];
}
