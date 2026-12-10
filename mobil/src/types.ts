export type SekmeAdi = 'gelenler' | 'paneller' | 'ozet' | 'gecmis';
export type GorunumModu = 'bireysel' | 'kurumsal';
export type AkisHizliSuzgec =
  | 'yok'
  | 'acil'
  | 'teyit'
  | 'bana_ozel'
  | 'hesaplasma';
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
  auth_user_id: string | null;
  telefon_e164: string | null;
  eposta?: string | null;
  telefon_dogrulandi_mi?: boolean;
  auth_yontemi?: 'eposta' | 'sms_otp';
  ad_soyad: string;
  sessiz_saat_aktif?: boolean;
  sessiz_baslangic?: string;
  sessiz_bitis?: string;
  hafta_sonu_sessiz?: boolean;
}

export type PanelRolu =
  | 'sahip'
  | 'yedek_sahip'
  | 'yonetici'
  | 'muhasebeci'
  | 'saha_gorevlisi'
  | 'katilimci'
  | 'mali_musavir_denetci';

export type AtanabilirPanelRolu = Exclude<PanelRolu, 'sahip'>;

export type PanelYetkiAnahtari =
  | 'kart_olustur'
  | 'toplu_dagitim'
  | 'teslimat_onayla'
  | 'kasa_gor'
  | 'kasa_yaz'
  | 'ters_kayit'
  | 'uye_yonet'
  | 'panel_ayar';

export type OzelYetkilerHaritasi = Partial<Record<PanelYetkiAnahtari, boolean>>;

export interface PanelUnvanBilgisi {
  unvan: string;
  renk: UnvanRengi;
}

export type PanelTipi =
  | 'kisisel'
  | 'bagimsiz_birim'
  | 'kurum'
  | 'departman';

export type IliskiHalkasi = 'ic_ekip' | 'izole_topluluk';

export type ArketipTipi =
  | 'surec_gorev'
  | 'zaman_kaynak'
  | 'varlik_dongu'
  | 'transfer_deger';

export type KapanisKurali =
  | 'tekil'
  | 'ikili_mutabakat'
  | 'pasif_onay'
  | 'havuz_secim'
  | 'toplu_dagitim'
  | 'cogunluk_onayi'
  | 'kademeli_onay';

export type KatilimTipi = 'onayci' | 'talip' | 'oy_veren' | 'muhatap';

export type KatilimKarari =
  | 'bekliyor'
  | 'uygunum'
  | 'onaylandi'
  | 'reddedildi'
  | 'secildi'
  | 'elendi';

export type KartAksiyonTipi =
  | 'uygunum'
  | 'sec'
  | 'onayla'
  | 'reddet'
  | 'kapat'
  | 'geri_cek'
  | 'yeniden_ac'
  | 'teslim_et'
  | 'kisi_onayla'
  | 'revize_iste'
  | 'gordum';

export type KatilimciDurumu =
  | 'acik'
  | 'teyit_bekliyor'
  | 'revize_bekliyor'
  | 'tamamlandi';

export type KapanisModu = 'herkes_ayri' | 'tek_kisi_yeterli';

export type AlanSemasiTipi =
  | 'metin'
  | 'sayi'
  | 'tarih'
  | 'tarih_saat'
  | 'secim';

export interface AlanSemasiAlani {
  anahtar: string;
  etiket: string;
  tip: AlanSemasiTipi;
  secenekler?: string[];
  varsayilan?: string | number;
  zorunlu: boolean;
}

export interface KartSablonu {
  id: string;
  panel_id: string | null;
  ad: string;
  kapsam?: GorunumModu | null;
  ozel_akis?: boolean | null;
  arketip: ArketipTipi;
  varsayilan_kapanis?: KapanisKurali;
  mali_kritik?: boolean;
  alan_semasi?: AlanSemasiAlani[];
  aktif?: boolean;
  olusturan_id?: string | null;
  alt_tur?: string | null;
  varsayilan_baslik?: string | null;
  varsayilan_not?: string | null;
  varsayilan_adimlar?: string[];
  varsayilan_ozel_alanlar?: Record<string, any>;
  gorsel_zorunlu?: boolean;
  varsayilan_takip_gun?: number | null;
  olusturulma_tarihi?: string;
}

export interface KartKatilimcisi {
  id: string;
  kart_id: string;
  kullanici_id: string | null;
  dis_baglanti_id: string | null;
  katilim_tipi: KatilimTipi;
  sira_no: number | null;
  karar: KatilimKarari;
  karar_tarihi: string | null;
  durum?: KatilimciDurumu | null;
  revize_notu?: string | null;
  revize_turu?: number | null;
  son_teslim_tarihi?: string | null;
}

export interface DisBaglanti {
  id: string;
  panel_id: string;
  hedef_kullanici_id: string | null;
  ad_soyad: string;
  telefon_e164: string;
  etiket: string | null;
}

export interface AktifBaglam {
  panel_id: string;
  panel_adi: string;
  panel_tipi: PanelTipi;
  ust_panel_id: string | null;
  rol: PanelRolu | string;
  halka: IliskiHalkasi | null;
  finans_katmani_aktif: boolean;
  aktif_arketipler: ArketipTipi[];
  pasif_onay_saat: number | null;
  sapka_etiketi: string | null;
  ozel_yetkiler?: OzelYetkilerHaritasi | null;
  portal_kodu?: string | null;
}

export interface PanelGorunumu {
  id: string;
  panel_kodu: string;
  portal_kodu?: string | null;
  ad: string;
  bag_tipi: BagTipi;
  tip?: PanelTipi;
  ust_panel_id?: string | null;
  finans_katmani_aktif?: boolean;
  aktif_arketipler?: ArketipTipi[];
  pasif_onay_saat?: number | null;
  halka?: IliskiHalkasi | null;
  etiket_basligi?: string | null;
  varsayilan_iban?: string | null;
  varsayilan_alici_adi?: string | null;
  varsayilan_banka_adi?: string | null;
  sessiz_saat_aktif?: boolean;
  sessiz_baslangic?: string;
  sessiz_bitis?: string;
  rol: string;
  sapka_etiketi: string;
  ozel_yetkiler?: OzelYetkilerHaritasi | null;
}

export type UnvanRengi =
  | 'slate'
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet';

export const UNVAN_RENK_PALETI: Record<
  UnvanRengi,
  { etiket: string; yazi: string; arkaPlan: string; kenarlik: string }
> = {
  slate: {
    etiket: 'Kurşun',
    yazi: '#94A3B8',
    arkaPlan: 'rgba(148, 163, 184, 0.16)',
    kenarlik: 'rgba(148, 163, 184, 0.36)',
  },
  blue: {
    etiket: 'Safir',
    yazi: '#60A5FA',
    arkaPlan: 'rgba(59, 130, 246, 0.16)',
    kenarlik: 'rgba(59, 130, 246, 0.38)',
  },
  emerald: {
    etiket: 'Zümrüt',
    yazi: '#34D399',
    arkaPlan: 'rgba(16, 185, 129, 0.16)',
    kenarlik: 'rgba(16, 185, 129, 0.38)',
  },
  amber: {
    etiket: 'Kehribar',
    yazi: '#FBBF24',
    arkaPlan: 'rgba(245, 158, 11, 0.16)',
    kenarlik: 'rgba(245, 158, 11, 0.38)',
  },
  rose: {
    etiket: 'Gül',
    yazi: '#FB7185',
    arkaPlan: 'rgba(244, 63, 94, 0.16)',
    kenarlik: 'rgba(244, 63, 94, 0.38)',
  },
  violet: {
    etiket: 'Mor',
    yazi: '#A78BFA',
    arkaPlan: 'rgba(139, 92, 246, 0.16)',
    kenarlik: 'rgba(139, 92, 246, 0.38)',
  },
};

export type KopruTipi = 'hiyerarsik' | 'operasyonel' | 'paylasimli';

export type KopruDurumu =
  | 'beklemede'
  | 'aktif'
  | 'reddedildi'
  | 'sonlandirildi';

export interface PanelKoprusu {
  id: string;
  kaynakPanelId: string;
  hedefPanelId: string;
  kopruTipi: KopruTipi;
  durum: KopruDurumu;
  aciklama: string | null;
  olusturulmaTarihi: string;
}

export const KOPRU_TIPI_ETIKETLERI: Record<KopruTipi, string> = {
  hiyerarsik: 'Hiyerarşik',
  operasyonel: 'Operasyonel',
  paylasimli: 'Paylaşımlı',
};

export interface GelenPanelDaveti {
  talep_id: string;
  panel_id: string;
  panel_adi: string;
  panel_tipi: string;
  davet_eden_adi: string;
  rol: string;
  sapka_etiketi?: string | null;
  olusturulma_tarihi: string;
}

export interface PanelUyesi {
  kullanici_id: string;
  auth_user_id?: string | null;
  ad_soyad: string;
  rol: string;
  sapka_etiketi?: string | null;
  ozel_unvan?: string | null;
  unvan_rengi?: UnvanRengi | string | null;
  ozel_yetkiler?: OzelYetkilerHaritasi | null;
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
  ozel_unvan?: string | null;
  unvan_rengi?: UnvanRengi | string | null;
  ozel_yetkiler?: OzelYetkilerHaritasi | null;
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
  sablon_id?: string | null;
  ust_kart_id?: string | null;
  bagimli_kart_id?: string | null;
  dis_baglanti_id?: string | null;
  arketip?: ArketipTipi | null;
  kapanis?: KapanisKurali | null;
  mali_kritik?: boolean | null;
  ortak_vitrin?: boolean | null;
  hedef_miktar?: number | null;
  tamamlanan_miktar?: number | null;
  birim?: string | null;
  onay_esik_yuzde?: number | null;
  pasif_onay_bitis?: string | null;
  ozel_alanlar?: Record<string, any> | null;
  versiyon?: number | null;
  finans_yonu?: FinansYonu | null;
  odenen_tutar?: number | null;
  gecersiz_kilinma_gerekcesi?: string | null;
  kapanis_tarihi?: string | null;
  gorsel_zorunlu?: boolean | null;
  kapanis_modu?: KapanisModu | null;
  revize_turu?: number | null;
  son_revize_notu?: string | null;
  duyuru_modu?: boolean | null;
  sonraki_takip_tarihi?: string | null;
  sonraki_takip_notu?: string | null;
  sonraki_takip_durumu?: 'yok' | 'planlandi' | 'hatirlatildi' | 'yeni_kart_acildi' | null;
  varlik_etiketi?: string | null;
  erteleme_hatirlatma_tarihi?: string | null;
  misafir_alici_adi?: string | null;
  misafir_alici_telefon?: string | null;
  misafir_erisim_kodu?: string | null;
  misafir_durum?: 'yok' | 'bekliyor' | 'gonderildi' | 'goruldu' | 'onaylandi' | 'itiraz_edildi' | null;
  misafir_gorulme_sayisi?: number | null;
  misafir_ilk_gorulme_tarihi?: string | null;
  misafir_onay_tarihi?: string | null;
  misafir_onay_notu?: string | null;
  misafir_itiraz_notu?: string | null;
  misafir_itiraz_tarihi?: string | null;
  revizyon_no?: number | null;
  katilimcilar?: KartKatilimcisi[];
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
  sahip: 'Patron / Kurucu',
  yedek_sahip: 'Genel Müdür / Ortak',
  yonetici: 'Müdür / Yönetici',
  muhasebeci: 'Muhasebe / Finans',
  saha_gorevlisi: 'Ekip Lideri / Saha',
  katilimci: 'Personel / Üye',
  mali_musavir_denetci: 'Mali Müşavir / Denetçi',
  ortak: 'Genel Müdür / Ortak',
  personel: 'Personel / Üye',
  uye: 'Personel / Üye',
};

export const ARKETIP_ETIKETLERI: Record<ArketipTipi, string> = {
  surec_gorev: 'Süreç & Görev',
  zaman_kaynak: 'Zaman & Kaynak',
  varlik_dongu: 'Varlık & Döngü',
  transfer_deger: 'Transfer & Değer',
};

export const BIREYSEL_ARKETIP_ETIKETLERI: Record<ArketipTipi, string> = {
  surec_gorev: 'Görev & Karar',
  zaman_kaynak: 'Buluşma & Plan',
  varlik_dongu: 'Ev, Araç & Bakım',
  transfer_deger: 'Hesap & Paylaşım',
};

export interface KartKatilimNotu {
  kullaniciId: string;
  durum: string;
  notMetni: string;
  guncellenmeTarihi: string;
}

export const KAPANIS_ETIKETLERI: Record<KapanisKurali, string> = {
  tekil: 'Tekil Kapanış',
  ikili_mutabakat: 'İkili Mutabakat',
  pasif_onay: 'Süreli Otomatik Onay',
  havuz_secim: 'Havuzdan Seçim',
  toplu_dagitim: 'Toplu Dağıtım',
  cogunluk_onayi: 'Çoğunluk Onayı',
  kademeli_onay: 'Kademeli Onay',
};

export const KATILIM_KARAR_ETIKETLERI: Record<KatilimKarari, string> = {
  bekliyor: 'Bekliyor',
  uygunum: 'Uygunum',
  onaylandi: 'Onaylandı',
  reddedildi: 'İtiraz Edildi',
  secildi: 'Seçildi',
  elendi: 'Elendi',
};

export const KATILIM_TIPI_ETIKETLERI: Record<KatilimTipi, string> = {
  onayci: 'Onaycı',
  talip: 'Talip',
  oy_veren: 'Oy Veren',
  muhatap: 'Muhatap',
};

export const CATI_ARKETIP_SECENEKLERI: {
  deger: ArketipTipi;
  baslik: string;
  aciklama: string;
  ikon:
    | 'checkmark-done-outline'
    | 'calendar-outline'
    | 'construct-outline'
    | 'wallet-outline';
}[] = [
  {
    deger: 'surec_gorev',
    baslik: 'Süreç & Görev',
    aciklama: 'İş akışı, görev dağılımı, onay ve takip',
    ikon: 'checkmark-done-outline',
  },
  {
    deger: 'zaman_kaynak',
    baslik: 'Zaman & Kaynak',
    aciklama: 'Planlama, randevu, çizelge, vardiya, rezervasyon',
    ikon: 'calendar-outline',
  },
  {
    deger: 'varlik_dongu',
    baslik: 'Varlık & Döngü',
    aciklama: 'Araç, cihaz, tesis, periyodik bakım ve sayaç',
    ikon: 'construct-outline',
  },
  {
    deger: 'transfer_deger',
    baslik: 'Transfer & Değer',
    aciklama: 'Tahsilat, ödeme, aidat, tedarik ve hakediş',
    ikon: 'wallet-outline',
  },
];

export type FinansYonu = 'gelir' | 'gider';
export type FinansDurumu = 'gerceklesti' | 'bekliyor';

export type OdemeKanali =
  | 'nakit'
  | 'havale_eft'
  | 'kart'
  | 'cek_senet'
  | 'diger';

export type FinansVeriGuveni = 'dusuk' | 'orta' | 'yuksek';

export interface FinansOngoruDonem {
  planli_alacak: number;
  planli_odeme: number;
  tahmini_net: number;
}

export interface FinansPanelKirilimi {
  panel_id: string;
  panel_adi: string;
  net_nakit: number;
  bekleyen_tahsilat: number;
}

export interface FinansKanalKirilimiKalemi {
  gelir: number;
  gider: number;
  net: number;
}

export interface FinansHareketi {
  id: string;
  panel_id: string;
  panel_adi: string;
  kart_id: string | null;
  yon: FinansYonu;
  kategori: string;
  muhatap?: string | null;
  belge_yolu?: string | null;
  kaydeden_ad_soyad?: string | null;
  tutar: number;
  para_birimi: string;
  odeme_kanali: OdemeKanali;
  islem_tarihi: string;
  vade_tarihi?: string | null;
  durum?: FinansDurumu;
  aciklama: string | null;
  iptal_edildi: boolean;
}

export interface KurumsalFinansOzeti {
  aktif_finans_panel_sayisi: number;
  donem_gun: number;
  donem_gelir: number;
  donem_gider: number;
  net_nakit: number;
  bekleyen_tahsilat: number;
  bekleyen_odeme: number;
  vadesi_gecen_tutar: number;
  vadesi_gecen_adet: number;
  vadesiz_acik_alacak: number;
  ongoru: {
    veri_guveni: FinansVeriGuveni;
    gunluk_trend_hizi: number;
    gun_30: FinansOngoruDonem;
    gun_60: FinansOngoruDonem;
    gun_90: FinansOngoruDonem;
  };
  kanal_kirilimi?: Partial<Record<OdemeKanali, FinansKanalKirilimiKalemi>>;
  panel_kirilimi: FinansPanelKirilimi[];
  son_hareketler: FinansHareketi[];
  bekleyen_hareketler?: FinansHareketi[];
}

export const FINANS_KATEGORI_SECENEKLERI = [
  'Satış / Tahsilat',
  'İşçilik',
  'Malzeme / Tedarik',
  'Personel / Avans',
  'Kira / Sabit',
  'Diğer',
] as const;

export const ODEME_KANALI_ETIKETLERI: Record<OdemeKanali, string> = {
  havale_eft: 'Havale/EFT',
  nakit: 'Nakit',
  kart: 'Kart',
  cek_senet: 'Çek/Senet',
  diger: 'Diğer',
};

export type PanelYasamDongusuIslem =
  | 'durum_kontrol'
  | 'sil'
  | 'arsivle'
  | 'geri_ac';

export interface PanelYasamDongusuSonuc {
  kalici_silinebilir_mi: boolean;
  toplam_kayit: number;
  acik_kayit: number;
  durum?: string;
  mesaj?: string;
}

export interface ArsivPanelKaydi {
  id: string;
  panel_kodu: string;
  ad: string;
  tip?: PanelTipi;
  bag_tipi?: BagTipi;
  arsivlenme_tarihi?: string | null;
  guncellenme_tarihi?: string | null;
}

export const ALT_BOLUM_MATRISI: Record<
  ArketipTipi,
  { kod: string; etiket: string; ornekPlaceholder: string }[]
> = {
  surec_gorev: [
    { kod: 'gorev_is', etiket: 'Görev & İş', ornekPlaceholder: 'Örn: Haftalık kontrolü tamamla' },
    { kod: 'talep_istek', etiket: 'Talep & İstek', ornekPlaceholder: 'Örn: Malzeme veya izin talebi' },
    { kod: 'onay_karar', etiket: 'Onay & Karar', ornekPlaceholder: 'Örn: Teklif veya plan onayı' },
    { kod: 'kontrol_teslim', etiket: 'Kontrol & Teslim', ornekPlaceholder: 'Örn: İş teslim ve kalite kontrolü' },
  ],
  zaman_kaynak: [
    { kod: 'randevu_bulusma', etiket: 'Randevu & Buluşma', ornekPlaceholder: 'Örn: Servis / doktor randevusu' },
    { kod: 'plan_program', etiket: 'Plan & Program', ornekPlaceholder: 'Örn: Haftalık çalışma planı' },
    { kod: 'vardiya_paylasim', etiket: 'Vardiya & Paylaşım', ornekPlaceholder: 'Örn: Nöbet / vardiya değişimi' },
    { kod: 'rezervasyon_tahsis', etiket: 'Rezervasyon & Tahsis', ornekPlaceholder: 'Örn: Araç veya toplantı odası tahsisi' },
  ],
  varlik_dongu: [
    { kod: 'periyodik_bakim', etiket: 'Periyodik Bakım', ornekPlaceholder: 'Örn: Asansör / araç periyodik bakımı' },
    { kod: 'sayac_esik', etiket: 'Sayaç & Eşik', ornekPlaceholder: 'Örn: 10.000 km veya su sayacı okuma' },
    { kod: 'sozlesme_yenileme', etiket: 'Sözleşme & Yenileme', ornekPlaceholder: 'Örn: Kira / sigorta poliçe yenilemesi' },
    { kod: 'envanter_zimmet', etiket: 'Envanter & Zimmet', ornekPlaceholder: 'Örn: Ekipman veya cihaz zimmeti' },
  ],
  transfer_deger: [
    { kod: 'alacak_tahsilat', etiket: 'Alacak & Tahsilat', ornekPlaceholder: 'Örn: Aidat veya fatura tahsilatı' },
    { kod: 'odeme_gider', etiket: 'Ödeme & Gider', ornekPlaceholder: 'Örn: Tedarik veya bakım ödemesi' },
    { kod: 'teklif_hakedis', etiket: 'Teklif & Hakediş', ornekPlaceholder: 'Örn: Aylık hakediş onayı' },
    { kod: 'paylasim_dagitim', etiket: 'Paylaşım & Dağıtım', ornekPlaceholder: 'Örn: Ortak gider paylaşımı' },
  ],
};

export const UYE_KIMLIK_BASLIGI_SECENEKLERI: string[] = [
  'Sadece Ad Soyad',
  'Birim / Görev',
  'Daire / Konut No',
  'Firma / Kurum',
  'Özel Bilgi',
];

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
  teslim_edildi: 'Teslim Edildi',
  kisi_onaylandi: 'Kişi Onaylandı',
  revize_istendi: 'Revize İstendi',
  gordu: 'Gördü / Okudu',
  misafir_onayladi: 'Web Kartı Onaylandı',
  misafir_itiraz_etti: 'Düzeltme İstendi',
  kart_guncellendi: 'Kart Güncellendi',
  tahsilat_kaydedildi: 'Tahsilat / Ödeme',
  tamamlandi: 'Tamamlandı',
  duzeltme_kaydi: 'Düzeltme Kaydı',
};

export type BildirimOlayTipi =
  | 'yeni_kart'
  | 'toplu_tahsilat'
  | 'teyit_istendi'
  | 'kart_onaylandi'
  | 'itiraz_edildi'
  | 'yeniden_acildi'
  | 'yanit_notu'
  | 'izole_kart';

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
  izoleKartId?: string | null;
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
  revize_turu?: number | null;
  imzaliUrl?: string | null;
}

export type PersonalRelationType =
  | 'spouse'
  | 'sibling'
  | 'parent'
  | 'child'
  | 'in_law'
  | 'relative'
  | 'close_friend';

export type PersonalConnectionStatus = 'pending' | 'accepted' | 'rejected';

export type PrivacyVisibilityMode =
  | 'full'
  | 'time_window'
  | 'restricted'
  | 'invisible';

export type PrivateCardTemplate =
  | 'spouse_only'
  | 'family_plan'
  | 'custom_group';

export interface PersonalConnectionRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  relation_type: PersonalRelationType;
  status: PersonalConnectionStatus;
  created_at: string;
  updated_at: string;
}

export interface ConnectionPrivacyControlRow {
  owner_id: string;
  target_id: string;
  visibility_mode: PrivacyVisibilityMode;
  allowed_start_time: string | null;
  allowed_end_time: string | null;
  timezone: string;
  mute_notifications: boolean;
  updated_at: string;
}

export interface PersonalConnectionWithPrivacy {
  connection: PersonalConnectionRow;
  otherAuthUserId: string;
  otherFullName: string;
  isIncoming: boolean;
  privacyControl: ConnectionPrivacyControlRow | null;
}

export interface ConnectionsWithPrivacyResult {
  accepted: PersonalConnectionWithPrivacy[];
  incomingPending: PersonalConnectionWithPrivacy[];
  outgoingPending: PersonalConnectionWithPrivacy[];
}

export interface PersonalGroupRow {
  id: string;
  owner_id: string;
  name: string;
  member_auth_ids: string[];
  created_at: string;
}

export interface PrivateCardAttachmentRow {
  id: string;
  card_id: string;
  uploader_auth_id: string;
  ek_tipi: 'foto' | 'dekont' | 'belge';
  dosya_yolu: string;
  dosya_boyutu: number;
  mime_tipi: string;
  kvkk_onayli: boolean;
  sansur_uygulandi: boolean;
  created_at: string;
  imzali_url?: string | null;
}

export interface PrivateCardRow {
  id: string;
  creator_id: string;
  template: PrivateCardTemplate;
  title: string;
  content: Record<string, unknown>;
  status?: 'active' | 'pending_confirm' | 'disputed' | 'completed';
  kapanis?: 'tekil' | 'ikili_mutabakat';
  itiraz_gerekcesi?: string | null;
  acil_mi?: boolean;
  tutar?: number | null;
  completed_at?: string | null;
  completed_by?: string | null;
  created_at: string;
}

export interface PrivateCardNoteRow {
  id: string;
  card_id: string;
  user_id: string;
  note_text: string;
  updated_at: string;
  authorFullName?: string;
}

export interface KartAltMaddesi {
  id: string;
  kart_id: string;
  baslik: string;
  tamamlandi: boolean;
  mazeret_notu: string | null;
  sira_no: number;
  tamamlayan_kullanici_id: string | null;
  guncellenme_tarihi: string;
}

export interface IzoleAltMadde {
  baslik: string;
  tamamlandi: boolean;
  mazeret_notu?: string | null;
}

export interface PrivateCardMemberRow {
  card_id: string;
  member_id: string;
  added_at?: string;
}

export interface PersonalInviteRow {
  id: string;
  creator_id: string;
  invite_code: string;
  relation_type: PersonalRelationType;
  note: string | null;
  expires_at: string;
  used_by: string | null;
  used_at: string | null;
  is_active: boolean;
  created_at: string;
}

export interface PersonalInvitePreview {
  invite_code: string;
  creator_full_name: string;
  relation_type: PersonalRelationType;
  note: string | null;
  expires_at: string;
  is_own_invite: boolean;
}

export interface RedeemPersonalInviteResult {
  connection_id: string;
  target_full_name: string;
  relation_type: PersonalRelationType;
  status: string;
}

export interface PrivateCardWithMembers extends PrivateCardRow {
  members: PrivateCardMemberRow[];
  creatorFullName?: string;
}

export type EnrichedConnection = PersonalConnectionWithPrivacy;
export type VisibilityMode = PrivacyVisibilityMode;
export type CardTemplate = PrivateCardTemplate;

export const RELATION_LABELS: Record<PersonalRelationType, string> = {
  spouse: 'Eş',
  sibling: 'Kardeş',
  parent: 'Anne / Baba',
  child: 'Çocuk',
  in_law: 'Kayın Ailesi',
  relative: 'Geniş Aile / Akraba',
  close_friend: 'Arkadaş',
};

export const VISIBILITY_META: Record<
  PrivacyVisibilityMode,
  {
    label: string;
    description: string;
    color: string;
    softColor: string;
  }
> = {
  full: {
    label: 'Tam Güven',
    description: 'Dahil olduğun izole kartları kısıtlamasız görür.',
    color: '#059669',
    softColor: 'rgba(5, 150, 105, 0.14)',
  },
  time_window: {
    label: 'Saat Pencereli',
    description: 'Dahil olduğu kartları yalnızca belirlediğin saat aralığında görür.',
    color: '#3E6AE1',
    softColor: 'rgba(62, 106, 225, 0.14)',
  },
  restricted: {
    label: 'Kısıtlı Mod',
    description: 'Bağlantı normal görünür ama dahil olduğu kartları bile göremez.',
    color: '#D97706',
    softColor: 'rgba(217, 119, 6, 0.14)',
  },
  invisible: {
    label: 'Görünmez',
    description: 'Karşı tarafa tamamen kapalı olursun; kartlarını görmez, bildirim iletilmez.',
    color: '#6B7280',
    softColor: 'rgba(107, 114, 128, 0.16)',
  },
};

export const PRIVATE_CARD_TEMPLATE_META: Record<
  PrivateCardTemplate,
  {
    label: string;
    description: string;
  }
> = {
  spouse_only: {
    label: 'Sadece Eş',
    description:
      'Çekirdek hane içinde yalnızca onaylı eşine özeldir; diğer aile bireyleri dahil edilmez.',
  },
  family_plan: {
    label: 'Çekirdek Aile',
    description:
      'Geniş aile, akraba, kayın ailesi veya yakın arkadaşlar otomatik eklenmez; yalnızca seçtiğin kişiler görür. Eşe özel kartlar ayrıca bağımsız açılabilir.',
  },
  custom_group: {
    label: 'Geniş Aile & Çevre',
    description:
      'Akraba, kayın ailesi veya yakın arkadaşlardan yalnızca işaretlediğin kişilere özel izole kart oluşturur.',
  },
};
