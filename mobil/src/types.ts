export type SekmeAdi = 'gelenler' | 'paneller' | 'gecmis';
export type GorunumModu = 'tumu' | 'bireysel' | 'kurumsal';
export type SapkaKodu = 'ev_aile' | 'is_mesai' | 'gunluk_hayat';
export type SapkaFiltresi = 'hepsi' | SapkaKodu;
export type KartYonFiltresi = 'tumu' | 'bekleyen' | 'bana_gelenler' | 'gonderdiklerim';
export type BagTipi = 'ortak_havuz' | 'yildiz_panel';

export type KartKalibi =
  | 'bilgi_duyuru'
  | 'gorev_havuz'
  | 'onay_mutabakat'
  | 'tahsilat_odeme'
  | 'karar_katilim';

export type KartDurumu =
  | 'taslak'
  | 'iletilen'
  | 'goruldu'
  | 'islemde'
  | 'teyit_bekliyor'
  | 'ihtilafli'
  | 'gecersiz_kilindi'
  | 'tamamlandi'
  | 'arsivlendi';

export interface KullaniciKaydi {
  id: string;
  auth_user_id: string;
  telefon_e164: string;
  ad_soyad: string;
  sessiz_saat_aktif?: boolean;
  sessiz_baslangic?: string;
  sessiz_bitis?: string;
  hafta_sonu_sessiz?: boolean;
}

export interface PanelGorunumu {
  id: string;
  panel_kodu: string;
  ad: string;
  bag_tipi: BagTipi;
  etiket_basligi?: string | null;
  varsayilan_iban?: string | null;
  varsayilan_alici_adi?: string | null;
  varsayilan_banka_adi?: string | null;
  sessiz_saat_aktif?: boolean;
  sessiz_baslangic?: string;
  sessiz_bitis?: string;
  rol: string;
  sapka_etiketi: string;
}

export interface PanelUyesi {
  kullanici_id: string;
  ad_soyad: string;
  rol: string;
  sapka_etiketi?: string | null;
  ben_mi: boolean;
}

export interface PanelKodOnizleme {
  panel_kodu: string;
  ad: string;
  bag_tipi: BagTipi;
  etiket_basligi: string | null;
}

export interface GorulebilirPanelEtiketi {
  panel_id: string;
  kullanici_id: string;
  sapka_etiketi?: string | null;
  etiket?: string | null;
  ad_soyad?: string | null;
}

export interface OrtakPanelKisisi {
  kullanici_id: string;
  ad_soyad: string;
}

export interface KartKaydi {
  id: string;
  panel_id: string;
  gonderen_kullanici_id: string | null;
  hedef_kullanici_id: string | null;
  kalip: KartKalibi;
  durum: KartDurumu;
  baslik: string;
  aciklama: string | null;
  tutar: number | null;
  para_birimi: string;
  iban?: string | null;
  alici_adi?: string | null;
  banka_adi?: string | null;
  vade_tarihi?: string | null;
  odeme_aciklamasi?: string | null;
  toplu_dagitim_id?: string | null;
  acil_mi?: boolean;
  olusturulma_tarihi: string;
}

export interface TopluTahsilatOzeti {
  toplu_dagitim_id: string;
  baslik: string;
  vade_tarihi: string | null;
  olusturma_tarihi: string;
  toplam_kisi: number;
  tamamlanan_kisi: number;
  teyit_bekleyen_kisi: number;
  bekleyen_kisi: number;
  toplam_tutar: number;
  tahsil_edilen_tutar: number;
  para_birimi: string;
}

export interface PanelDaveti {
  id: string;
  panel_id: string;
  olusturan_id: string;
  davet_kodu: string;
  etiket: string | null;
  bitis_tarihi: string;
  maks_kullanim: number | null;
  kullanim_sayisi: number;
  aktif: boolean;
  olusturma_tarihi: string;
}

export interface DavetOnizleme {
  davet_kodu: string;
  panel_id: string;
  panel_adi: string;
  panel_tipi: BagTipi;
  etiket: string | null;
  bitis_tarihi: string;
  maks_kullanim: number | null;
  kullanim_sayisi: number;
  sapka_etiketi_zorunlu: boolean;
  sapka_etiketi_ornek: string | null;
  zaten_uye: boolean;
}

export interface HareketKaydi {
  id: string;
  kart_id: string;
  yapan_kullanici_id: string | null;
  aksiyon_etiketi: string;
  aciklama_notu: string | null;
  karsi_onay_durumu: string;
  olusturulma_tarihi: string;
}

export const KALIP_SECENEKLERI: {
  deger: KartKalibi;
  etiket: string;
  kritikMi: boolean;
}[] = [
  { deger: 'bilgi_duyuru', etiket: 'Bilgi / Duyuru', kritikMi: false },
  { deger: 'gorev_havuz', etiket: 'Görev / Havuz', kritikMi: false },
  { deger: 'onay_mutabakat', etiket: 'Onay / Mutabakat', kritikMi: true },
  { deger: 'tahsilat_odeme', etiket: 'Tahsilat / Ödeme', kritikMi: true },
  { deger: 'karar_katilim', etiket: 'Karar / Katılım', kritikMi: false },
];

export const SAPKA_SECENEKLERI: {
  deger: SapkaKodu;
  etiket: string;
  onEk: string;
}[] = [
  { deger: 'ev_aile', etiket: 'Ev / Aile', onEk: 'EV' },
  { deger: 'is_mesai', etiket: 'İş / Mesai', onEk: 'IS' },
  { deger: 'gunluk_hayat', etiket: 'Günlük Hayat', onEk: 'GN' },
];

export const BAG_TIPI_ETIKETLERI: Record<BagTipi, string> = {
  ortak_havuz: 'Ortak Havuz',
  yildiz_panel: 'Yıldız Panel',
};

export const BAG_TIPI_ACIKLAMALARI: Record<BagTipi, string> = {
  yildiz_panel: 'Yıldız Panel (Üyeler birbirini görmez)',
  ortak_havuz: 'Ortak Havuz (Herkes birbirini görür)',
};

export const ETIKET_BASLIGI_CIPLERI: string[] = [
  'Daire No',
  'Firma / Müşteri',
  'Öğrenci Adı',
  'İsteğe Bağlı',
];

export const ROL_ETIKETLERI: Record<string, string> = {
  sahip: 'Sahip',
  yonetici: 'Yönetici',
  ortak: 'Ortak',
  personel: 'Personel',
  katilimci: 'Katılımcı',
  uye: 'Üye',
};

export const SAPKA_ETIKETLERI: Record<string, string> = {
  ev_aile: 'Ev / Aile',
  is_mesai: 'İş / Mesai',
  gunluk_hayat: 'Günlük Hayat',
};

export const KART_DURUM_ETIKETLERI: Record<KartDurumu, string> = {
  taslak: 'Taslak',
  iletilen: 'Bekliyor',
  goruldu: 'Görüldü',
  islemde: 'İşlemde',
  teyit_bekliyor: 'Teyit Bekliyor',
  ihtilafli: 'İhtilaflı',
  gecersiz_kilindi: 'Geçersiz',
  tamamlandi: 'Tamamlandı',
  arsivlendi: 'Arşivlendi',
};

export const AKSIYON_ETIKETLERI: Record<string, string> = {
  kart_olusturuldu: 'Kart Oluşturuldu',
  teyit_istendi: 'Teyit İstendi',
  tamamlandi: 'Tamamlandı',
  duzeltme_kaydi: 'Düzeltme Kaydı',
};

export type BildirimOlayTipi =
  | 'yeni_kart'
  | 'toplu_tahsilat'
  | 'teyit_istendi'
  | 'kart_onaylandi';

export interface HedefPushTokenKaydi {
  kullanici_id: string;
  expo_push_token: string;
  platform: string | null;
  sessiz_saat_engelli: boolean;
  sessiz_saat_aktif: boolean;
  sessiz_baslangic: string | null;
  sessiz_bitis: string | null;
  hafta_sonu_sessiz: boolean;
}

export interface BildirimVerisi {
  kartId?: string | null;
  panelId?: string | null;
  acilMi?: boolean;
  tip?: BildirimOlayTipi;
}

export type KartEkTipi = 'dekont' | 'foto' | 'belge';
export type SansurStili = 'mozaik' | 'siyah';

export interface SansurKutusu {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HazirKartEki {
  ekTipi: KartEkTipi;
  bytes: Uint8Array;
  onizlemeBase64: string;
  mimeTipi: string;
  dosyaBoyutu: number;
  kvkkOnayli: boolean;
  sansurUygulandi: boolean;
  saklamaGun: number;
}

export interface KartEkiKaydi {
  id: string;
  kart_id: string;
  panel_id: string;
  yukleyen_id: string;
  yukleyen_ad_soyad?: string | null;
  ek_tipi: KartEkTipi;
  dosya_yolu: string;
  dosya_boyutu: number | null;
  mime_tipi: string;
  kvkk_onayli: boolean;
  sansur_uygulandi: boolean;
  exif_temizlendi: boolean;
  saklama_bitis_tarihi: string | null;
  olusturma_tarihi: string;
  imzaliUrl?: string | null;
}
