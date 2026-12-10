import { PaneleKatilGirdisi } from '../components/KodaGoreKatilModali';
import { YeniPanelGirdisi } from '../components/YeniPanelModali';
import { supabase } from '../supabase';
import {
  AktifBaglam,
  ArketipTipi,
  ArsivPanelKaydi,
  AtanabilirPanelRolu,
  BagTipi,
  DavetOnizleme,
  DisBaglanti,
  FinansDurumu,
  FinansYonu,
  GelenPanelDaveti,
  GorulebilirPanelEtiketi,
  HareketKaydi,
  HazirKartEki,
  IliskiHalkasi,
  KapanisKurali,
  KapanisModu,
  KartAltMaddesi,
  KartAksiyonTipi,
  KartEkiKaydi,
  KartKatilimNotu,
  KartKatilimcisi,
  KartKaydi,
  KartSablonu,
  KopruDurumu,
  KopruTipi,
  KullaniciKaydi,
  KurumsalFinansOzeti,
  OdemeKanali,
  OrtakPanelKisisi,
  OzelYetkilerHaritasi,
  PanelDaveti,
  PanelGorunumu,
  PanelKodOnizleme,
  PanelKoprusu,
  PanelTipi,
  PanelUnvanBilgisi,
  PanelUyesi,
  PanelYasamDongusuIslem,
  PanelYasamDongusuSonuc,
  SapkaKodu,
  TopluTahsilatOzeti,
  UNVAN_RENK_PALETI,
  UnvanRengi,
} from '../types';
import {
  birimEtiketiTemizle,
  ibanTemizle,
  rastgelePanelKodu,
} from '../utils/helpers';
import { izlemeliRpc, logKaydet } from './logServisi';
import { idempotentRpcCalistir } from './offlineKuyrukServisi';

async function baslangicPanelleriniHazirla(
  aktifKullanici: KullaniciKaydi
): Promise<PanelGorunumu[]> {
  const ek = Date.now().toString().slice(-4);
  const baslangicPaneller: {
    ad: string;
    kod: string;
    sapka: SapkaKodu;
    bag: BagTipi;
    tip: PanelTipi;
  }[] = [
    {
      ad: 'Bireysel Alanım',
      kod: `EV-${ek}`,
      sapka: 'ev_aile',
      bag: 'ortak_havuz',
      tip: 'kisisel' as PanelTipi,
    },
  ];

  const olusanPaneller: PanelGorunumu[] = [];

  for (const p of baslangicPaneller) {
    const { data: yeniPanel, error: pHata } = await supabase
      .from('paneller')
      .insert({
        panel_kodu: p.kod,
        ad: p.ad,
        bag_tipi: p.bag,
        tip: p.tip,
        gorunurluk: 'kapali',
        dogrulanmis_mi: false,
        aktif_mi: true,
        olusturan_kullanici_id: aktifKullanici.id,
      })
      .select('id, panel_kodu, ad, bag_tipi, tip')
      .single();

    if (pHata || !yeniPanel) {
      throw new Error('Başlangıç paneli oluşturulamadı: ' + (pHata?.message ?? ''));
    }

    const { error: uHata } = await supabase.from('panel_uyelikleri').insert({
      panel_id: yeniPanel.id,
      kullanici_id: aktifKullanici.id,
      rol: 'sahip',
      sapka_etiketi: p.sapka,
      telefon_maskeli_mi: false,
      talep_yetkisi_acik_mi: true,
      sessize_alindi_mi: false,
      engellendi_mi: false,
    });

    if (uHata) {
      throw new Error('Panel üyeliği eklenemedi: ' + uHata.message);
    }

    const yeniPanelKaydi = yeniPanel as unknown as Record<string, unknown>;
    olusanPaneller.push({
      id: yeniPanel.id,
      panel_kodu: yeniPanel.panel_kodu,
      ad: yeniPanel.ad,
      bag_tipi: yeniPanel.bag_tipi as BagTipi,
      tip:
        typeof yeniPanelKaydi.tip === 'string'
          ? (yeniPanelKaydi.tip as PanelTipi)
          : p.tip,
      finans_katmani_aktif: true,
      aktif_arketipler: ['surec_gorev', 'zaman_kaynak', 'varlik_dongu', 'transfer_deger'],
      rol: 'sahip',
      sapka_etiketi: p.sapka,
    });
  }

  if (olusanPaneller[0]) {
    const { data: ilkKartlar } = await supabase
      .from('kartlar')
      .insert([
        {
          panel_id: olusanPaneller[0].id,
          gonderen_kullanici_id: aktifKullanici.id,
          hedef_kullanici_id: aktifKullanici.id,
          kalip: 'bilgi_duyuru',
          durum: 'iletilen',
          bildirim_kademesi: 'standart',
          baslik: "Aksiyon Ağı'na Hoş Geldiniz",
          aciklama:
            'İlk aksiyon kartınız hazır. Kartı inceleyip Tamamla diyebilir veya alttaki + Yeni butonundan kendi ilk kartınızı oluşturabilirsiniz.',
          para_birimi: 'TRY',
          suresi_dolunca_kilitle: false,
          kismi_islem_acik_mi: false,
          anonim_mi: false,
          fiziksel_kod_zorunlu_mi: false,
        },
      ])
      .select('id, baslik');

    if (ilkKartlar && ilkKartlar.length > 0) {
      await supabase.from('kayit_hareketleri').insert(
        ilkKartlar.map((k) => ({
          kart_id: k.id,
          yapan_kullanici_id: aktifKullanici.id,
          kanal: 'mobil',
          aksiyon_etiketi: 'kart_olusturuldu',
          aciklama_notu: `Başlangıç kartı oluşturuldu: ${k.baslik}`,
          onay_gerektirir_mi: false,
          karsi_onay_durumu: 'gerekmiyor',
        }))
      );
    }
  }

  return olusanPaneller;
}

const KULLANICI_SECIM_SUTUNLARI =
  'id, auth_user_id, telefon_e164, eposta, telefon_dogrulandi_mi, auth_yontemi, ad_soyad, sessiz_saat_aktif, sessiz_baslangic, sessiz_bitis, hafta_sonu_sessiz';

function telefonNormalizeEt(tel: string): string {
  const rakamlar = (tel || '').replace(/\D/g, '');
  if (!rakamlar || rakamlar.length < 10) return '';
  if (rakamlar.startsWith('0') && rakamlar.length === 11) {
    return `+9${rakamlar}`;
  }
  if (rakamlar.length === 10 && rakamlar.startsWith('5')) {
    return `+90${rakamlar}`;
  }
  return `+${rakamlar}`;
}

export async function kullaniciProfiliGetirVeyaOlustur(
  authUserId: string,
  tel: string,
  ad: string,
  eposta?: string | null
): Promise<KullaniciKaydi> {
  const { data: mevcut, error: okumaHata } = await supabase
    .from('kullanicilar')
    .select(KULLANICI_SECIM_SUTUNLARI)
    .eq('auth_user_id', authUserId)
    .maybeSingle();

  if (okumaHata) {
    throw new Error('Kullanıcı kaydı kontrol edilemedi: ' + okumaHata.message);
  }

  const normalizeTel = telefonNormalizeEt(tel);
  const temizAd = ad.trim();
  const temizEposta = (eposta ?? '').trim().toLowerCase();

  if (mevcut) {
    const guncelleme: Record<string, string> = {};
    const mevcutAd = (mevcut.ad_soyad ?? '').trim();
    if (
      (!mevcutAd || mevcutAd === 'Kullanıcı') &&
      temizAd &&
      temizAd !== 'Kullanıcı'
    ) {
      guncelleme.ad_soyad = temizAd;
    }
    if (!(mevcut.telefon_e164 ?? '').trim() && normalizeTel) {
      guncelleme.telefon_e164 = normalizeTel;
    }
    if (!(mevcut.eposta ?? '').trim() && temizEposta) {
      guncelleme.eposta = temizEposta;
    }

    if (Object.keys(guncelleme).length > 0) {
      const { data: guncel, error: guncelHata } = await supabase
        .from('kullanicilar')
        .update(guncelleme)
        .eq('id', mevcut.id)
        .select(KULLANICI_SECIM_SUTUNLARI)
        .single();
      if (guncelHata) {
        console.warn('[veriServisi] Profil tamamlama uyarısı:', guncelHata.message);
        return mevcut as KullaniciKaydi;
      }
      if (guncel) return guncel as KullaniciKaydi;
    }

    return mevcut as KullaniciKaydi;
  }

  const { data: yeniKayit, error: kayitHata } = await supabase
    .from('kullanicilar')
    .insert({
      auth_user_id: authUserId,
      telefon_e164: normalizeTel || null,
      eposta: temizEposta || null,
      telefon_dogrulandi_mi: false,
      auth_yontemi: 'eposta',
      ad_soyad: temizAd || 'Kullanıcı',
      aktif_mi: true,
    })
    .select(KULLANICI_SECIM_SUTUNLARI)
    .single();

  if (kayitHata || !yeniKayit) {
    const mesaj = kayitHata?.message ?? '';
    if (mesaj.includes('kullanicilar_telefon_e164_key')) {
      throw new Error('Bu telefon numarası başka bir hesapta kayıtlı görünüyor.');
    }
    throw new Error('Profil oluşturulamadı: ' + mesaj);
  }
  return yeniKayit as KullaniciKaydi;
}

const KART_KATILIMCI_CHUNK_BOYUTU = 50;
const TAMAMLANAN_SAYFA_BOYUTU = 50;
const KAPANAN_DURUM_DIZISI = ['tamamlandi', 'gecersiz_kilindi', 'arsivlendi'] as const;
const KAPANAN_DURUM_FILTRESI = '(tamamlandi,gecersiz_kilindi,arsivlendi)';

export const KART_SELECT_SUTUNLARI =
  'id, panel_id, gonderen_kullanici_id, hedef_kullanici_id, kalip, durum, baslik, aciklama, tutar, para_birimi, iban, alici_adi, banka_adi, vade_tarihi, odeme_aciklamasi, toplu_dagitim_id, acil_mi, olusturulma_tarihi, sablon_id, ust_kart_id, bagimli_kart_id, dis_baglanti_id, arketip, kapanis, mali_kritik, ortak_vitrin, hedef_miktar, tamamlanan_miktar, birim, onay_esik_yuzde, pasif_onay_bitis, ozel_alanlar, versiyon, finans_yonu, odenen_tutar, gecersiz_kilinma_gerekcesi, kapanis_tarihi, gorsel_zorunlu, kapanis_modu, revize_turu, son_revize_notu, duyuru_modu, sonraki_takip_tarihi, sonraki_takip_notu, sonraki_takip_durumu, varlik_etiketi, erteleme_hatirlatma_tarihi, misafir_alici_adi, misafir_alici_telefon, misafir_erisim_kodu, misafir_durum, misafir_gorulme_sayisi, misafir_ilk_gorulme_tarihi, misafir_onay_tarihi, misafir_onay_notu, misafir_itiraz_notu, misafir_itiraz_tarihi, revizyon_no';

const KART_KATILIMCI_SELECT_SUTUNLARI =
  'id, kart_id, kullanici_id, dis_baglanti_id, katilim_tipi, sira_no, karar, karar_tarihi, durum, revize_notu, revize_turu, son_teslim_tarihi';

export async function kartKatilimcilariniTopluGetir(
  kartIdleri: string[]
): Promise<Map<string, KartKatilimcisi[]>> {
  const katHaritasi = new Map<string, KartKatilimcisi[]>();
  const benzersizIdler = Array.from(new Set(kartIdleri.filter(Boolean)));
  if (benzersizIdler.length === 0) return katHaritasi;

  const parcalar: string[][] = [];
  for (let i = 0; i < benzersizIdler.length; i += KART_KATILIMCI_CHUNK_BOYUTU) {
    parcalar.push(benzersizIdler.slice(i, i + KART_KATILIMCI_CHUNK_BOYUTU));
  }

  const parcaSonuclari = await Promise.all(
    parcalar.map(async (parca) => {
      const { data, error } = await supabase
        .from('kart_katilimcilari')
        .select(KART_KATILIMCI_SELECT_SUTUNLARI)
        .in('kart_id', parca)
        .order('sira_no', { ascending: true, nullsFirst: false });
      if (error) {
        console.warn('[veriServisi] Toplu katılımcı özeti okunamadı:', error.message);
        return [] as KartKatilimcisi[];
      }
      return (Array.isArray(data) ? data : []) as KartKatilimcisi[];
    })
  );

  for (const satirlar of parcaSonuclari) {
    for (const row of satirlar) {
      const mevcut = katHaritasi.get(row.kart_id) ?? [];
      mevcut.push(row);
      katHaritasi.set(row.kart_id, mevcut);
    }
  }

  return katHaritasi;
}

async function kartlaraKatilimciEkle(hamKartlar: KartKaydi[]): Promise<KartKaydi[]> {
  if (hamKartlar.length === 0) return hamKartlar;
  const katHaritasi = await kartKatilimcilariniTopluGetir(
    hamKartlar.map((k) => k.id)
  );
  return hamKartlar.map((k) => ({
    ...k,
    katilimcilar: katHaritasi.get(k.id) ?? [],
  }));
}

function aktifKartlarSorgusu() {
  return supabase
    .from('kartlar')
    .select(KART_SELECT_SUTUNLARI)
    .not('durum', 'in', KAPANAN_DURUM_FILTRESI)
    .order('olusturulma_tarihi', { ascending: false })
    .limit(250);
}

function tamamlananKartlarSorgusu(baslangicOffset = 0, limit = TAMAMLANAN_SAYFA_BOYUTU) {
  return supabase
    .from('kartlar')
    .select(KART_SELECT_SUTUNLARI)
    .in('durum', [...KAPANAN_DURUM_DIZISI])
    .order('olusturulma_tarihi', { ascending: false })
    .range(baslangicOffset, baslangicOffset + limit - 1);
}

function hareketlerSorgusu() {
  return supabase
    .from('kayit_hareketleri')
    .select(
      'id, kart_id, yapan_kullanici_id, aksiyon_etiketi, aciklama_notu, karsi_onay_durumu, olusturulma_tarihi'
    )
    .order('olusturulma_tarihi', { ascending: false })
    .limit(100);
}

async function kartVeHareketSonuclariniIsle(
  aktifKartSonuc: PromiseSettledResult<{ data: any; error: any }>,
  tamamlananKartSonuc: PromiseSettledResult<{ data: any; error: any }>,
  hareketSonuc: PromiseSettledResult<{ data: any; error: any }>
) {
  let aktifHam: KartKaydi[] = [];
  let tamamlananHam: KartKaydi[] = [];
  let kartHatasi: string | null = null;
  let dahaFazlaTamamlananVar = false;

  if (aktifKartSonuc.status === 'fulfilled') {
    if (aktifKartSonuc.value.error) {
      kartHatasi = 'Kartlar yüklenemedi: ' + aktifKartSonuc.value.error.message;
      console.warn('[veriServisi] Aktif kartlar okunamadı:', aktifKartSonuc.value.error.message);
      logKaydet('error', 'veriServisi', 'Aktif kartlar okunamadı', {
        hata: aktifKartSonuc.value.error.message,
      });
    } else {
      aktifHam = (aktifKartSonuc.value.data ?? []) as KartKaydi[];
    }
  } else {
    kartHatasi = 'Kartlar yüklenemedi.';
    console.warn('[veriServisi] Aktif kartlar sorgu istisnası:', aktifKartSonuc.reason);
    logKaydet('error', 'veriServisi', 'Aktif kartlar sorgu istisnası', {
      hata: String(aktifKartSonuc.reason),
    });
  }

  if (tamamlananKartSonuc.status === 'fulfilled') {
    if (tamamlananKartSonuc.value.error) {
      console.warn(
        '[veriServisi] Tamamlanan kartlar okunamadı:',
        tamamlananKartSonuc.value.error.message
      );
      logKaydet('warn', 'veriServisi', 'Tamamlanan kartlar okunamadı', {
        hata: tamamlananKartSonuc.value.error.message,
      });
    } else {
      tamamlananHam = (tamamlananKartSonuc.value.data ?? []) as KartKaydi[];
      dahaFazlaTamamlananVar = tamamlananHam.length >= TAMAMLANAN_SAYFA_BOYUTU;
    }
  } else {
    console.warn(
      '[veriServisi] Tamamlanan kartlar sorgu istisnası:',
      tamamlananKartSonuc.reason
    );
    logKaydet('warn', 'veriServisi', 'Tamamlanan kartlar sorgu istisnası', {
      hata: String(tamamlananKartSonuc.reason),
    });
  }

  const gorulenIdler = new Set<string>();
  const birlesikHam: KartKaydi[] = [];
  for (const k of [...aktifHam, ...tamamlananHam]) {
    if (!gorulenIdler.has(k.id)) {
      gorulenIdler.add(k.id);
      birlesikHam.push(k);
    }
  }

  const kartListesi = await kartlaraKatilimciEkle(birlesikHam);

  let hareketListesi: HareketKaydi[] = [];
  if (hareketSonuc.status === 'fulfilled') {
    if (hareketSonuc.value.error) {
      console.warn('[veriServisi] Hareket geçmişi okunamadı:', hareketSonuc.value.error.message);
      logKaydet('warn', 'veriServisi', 'Hareket geçmişi okunamadı', {
        hata: hareketSonuc.value.error.message,
      });
    } else {
      hareketListesi = (hareketSonuc.value.data ?? []) as HareketKaydi[];
    }
  } else {
    console.warn('[veriServisi] Hareket geçmişi istisnası:', hareketSonuc.reason);
    logKaydet('warn', 'veriServisi', 'Hareket geçmişi istisnası', {
      hata: String(hareketSonuc.reason),
    });
  }

  return {
    kartListesi,
    dahaFazlaTamamlananVar,
    hareketListesi,
    kartHatasi,
  };
}

export async function dahaFazlaTamamlananKartGetir(
  baslangicOffset: number,
  limit = TAMAMLANAN_SAYFA_BOYUTU
): Promise<{ kartlar: KartKaydi[]; dahaFazlaVar: boolean }> {
  const { data, error } = await tamamlananKartlarSorgusu(baslangicOffset, limit);
  if (error) {
    console.warn('[veriServisi] Ek tamamlanan kartlar okunamadı:', error.message);
    logKaydet('warn', 'veriServisi', 'Ek tamamlanan kartlar okunamadı', {
      hata: error.message,
      baslangicOffset,
      limit,
    });
    throw new Error('Tamamlanan kartlar yüklenemedi: ' + error.message);
  }
  const ham = (data ?? []) as KartKaydi[];
  const kartlar = await kartlaraKatilimciEkle(ham);
  return {
    kartlar,
    dahaFazlaVar: ham.length >= limit,
  };
}

export async function sadeceKartVeHareketleriYenile() {
  const [aktifKartSonuc, tamamlananKartSonuc, hareketSonuc] =
    await Promise.allSettled([
      aktifKartlarSorgusu(),
      tamamlananKartlarSorgusu(0, TAMAMLANAN_SAYFA_BOYUTU),
      hareketlerSorgusu(),
    ]);

  return kartVeHareketSonuclariniIsle(
    aktifKartSonuc,
    tamamlananKartSonuc,
    hareketSonuc
  );
}

export async function kullaniciVerileriniGetir(aktifKullanici: KullaniciKaydi) {
  const { data: uyelikler, error: uyelikHata } = await supabase
    .from('panel_uyelikleri')
    .select('panel_id, rol, sapka_etiketi, ozel_yetkiler')
    .eq('kullanici_id', aktifKullanici.id)
    .is('ayrilma_tarihi', null);

  if (uyelikHata) {
    throw new Error('Panel üyelikleri okunamadı: ' + uyelikHata.message);
  }

  let panelListesi: PanelGorunumu[] = [];
  if (!uyelikler || uyelikler.length === 0) {
    panelListesi = await baslangicPanelleriniHazirla(aktifKullanici);
  } else {
    const panelIdleri = uyelikler.map((u) => u.panel_id);
    const { data: panelSatirlari, error: pHata } = await supabase
      .from('paneller')
      .select(
        'id, panel_kodu, portal_kodu, ad, bag_tipi, tip, ust_panel_id, finans_katmani_aktif, aktif_arketipler, pasif_onay_saat, etiket_basligi, varsayilan_iban, varsayilan_alici_adi, varsayilan_banka_adi, sessiz_saat_aktif, sessiz_baslangic, sessiz_bitis'
      )
      .in('id', panelIdleri)
      .eq('aktif_mi', true)
      .order('olusturulma_tarihi', { ascending: false });

    if (pHata) throw new Error('Paneller okunamadı: ' + pHata.message);

    let baglamHaritasi = new Map<string, AktifBaglam>();
    try {
      const baglamlar = await aktifBaglamlarimiGetir();
      baglamHaritasi = new Map(baglamlar.map((b) => [b.panel_id, b]));
    } catch (baglamErr: any) {
      console.warn('[veriServisi] aktif_baglamlarimi_getir alınamadı:', baglamErr);
      logKaydet('warn', 'veriServisi', 'aktif_baglamlarimi_getir alınamadı', {
        hata: baglamErr?.message ?? String(baglamErr),
      });
    }

    panelListesi = (panelSatirlari ?? []).map((p: any) => {
      const u = uyelikler.find((item) => item.panel_id === p.id);
      const baglam = baglamHaritasi.get(p.id);
      return {
        id: p.id,
        panel_kodu: p.panel_kodu,
        portal_kodu: baglam?.portal_kodu ?? p.portal_kodu ?? null,
        ad: baglam?.panel_adi ?? p.ad,
        bag_tipi: (p.bag_tipi as BagTipi) ?? 'ortak_havuz',
        tip: (baglam?.panel_tipi ?? p.tip ?? 'kurum') as PanelTipi,
        ust_panel_id: baglam?.ust_panel_id ?? p.ust_panel_id ?? null,
        finans_katmani_aktif:
          baglam?.finans_katmani_aktif ??
          (typeof p.finans_katmani_aktif === 'boolean' ? p.finans_katmani_aktif : true),
        aktif_arketipler: (baglam?.aktif_arketipler ??
          p.aktif_arketipler ?? ['surec_gorev', 'zaman_kaynak', 'varlik_dongu', 'transfer_deger']) as ArketipTipi[],
        pasif_onay_saat: baglam?.pasif_onay_saat ?? p.pasif_onay_saat ?? null,
        halka: (baglam?.halka ?? null) as IliskiHalkasi | null,
        etiket_basligi: p.etiket_basligi ?? null,
        varsayilan_iban: p.varsayilan_iban ?? null,
        varsayilan_alici_adi: p.varsayilan_alici_adi ?? null,
        varsayilan_banka_adi: p.varsayilan_banka_adi ?? null,
        sessiz_saat_aktif: Boolean(p.sessiz_saat_aktif),
        sessiz_baslangic: p.sessiz_baslangic ?? '22:00',
        sessiz_bitis: p.sessiz_bitis ?? '08:00',
        rol: baglam?.rol ?? u?.rol ?? 'katilimci',
        sapka_etiketi: baglam?.sapka_etiketi ?? u?.sapka_etiketi ?? '',
        ozel_yetkiler: (baglam?.ozel_yetkiler ?? u?.ozel_yetkiler ?? null) as OzelYetkilerHaritasi | null,
      };
    });
  }

  const panelEtiketHaritasi: Record<string, string> = {};
  const panelUnvanHaritasi: Record<string, PanelUnvanBilgisi> = {};
  for (const p of panelListesi) {
    const kendiEtiketim = birimEtiketiTemizle(p.sapka_etiketi);
    if (kendiEtiketim) {
      panelEtiketHaritasi[`${p.id}:${aktifKullanici.id}`] = kendiEtiketim;
    }
  }

  const [
    kisilerSonuc,
    etiketlerSonuc,
    aktifKartSonuc,
    tamamlananKartSonuc,
    hareketSonuc,
  ] = await Promise.allSettled([
    izlemeliRpc('veriServisi', 'ortak_panel_kisilerini_getir', () =>
      supabase.rpc('ortak_panel_kisilerini_getir')
    ),
    izlemeliRpc('veriServisi', 'gorulebilir_panel_etiketleri', () =>
      supabase.rpc('gorulebilir_panel_etiketleri')
    ),
    aktifKartlarSorgusu(),
    tamamlananKartlarSorgusu(0, TAMAMLANAN_SAYFA_BOYUTU),
    hareketlerSorgusu(),
  ]);

  const adHaritasi: Record<string, string> = {
    [aktifKullanici.id]: aktifKullanici.ad_soyad,
  };
  if (kisilerSonuc.status === 'fulfilled') {
    const { data: kisilerVerisi, error: kisilerHata } = kisilerSonuc.value;
    if (kisilerHata) {
      console.warn('[veriServisi] ortak_panel_kisilerini_getir hatası:', kisilerHata.message);
    } else if (Array.isArray(kisilerVerisi)) {
      for (const kisi of kisilerVerisi as OrtakPanelKisisi[]) {
        if (kisi?.kullanici_id && kisi?.ad_soyad) {
          adHaritasi[kisi.kullanici_id] = kisi.ad_soyad;
        }
      }
    }
  } else {
    console.warn('[veriServisi] ortak_panel_kisilerini_getir istisnası:', kisilerSonuc.reason);
  }

  if (etiketlerSonuc.status === 'fulfilled') {
    const { data: etiketlerVerisi, error: etiketlerHata } = etiketlerSonuc.value;
    if (etiketlerHata) {
      console.warn('[veriServisi] gorulebilir_panel_etiketleri hatası:', etiketlerHata.message);
    } else if (Array.isArray(etiketlerVerisi)) {
      for (const satir of etiketlerVerisi as GorulebilirPanelEtiketi[]) {
        if (satir?.panel_id && satir?.kullanici_id) {
          const hamEtiket = satir.sapka_etiketi ?? satir.etiket ?? null;
          const temiz = birimEtiketiTemizle(hamEtiket);
          if (temiz) {
            panelEtiketHaritasi[`${satir.panel_id}:${satir.kullanici_id}`] = temiz;
          }
          const temizUnvan = satir.ozel_unvan?.trim();
          if (temizUnvan) {
            const hamRenk = satir.unvan_rengi;
            const gecerliRenk: UnvanRengi =
              hamRenk && hamRenk in UNVAN_RENK_PALETI
                ? (hamRenk as UnvanRengi)
                : 'slate';
            panelUnvanHaritasi[`${satir.panel_id}:${satir.kullanici_id}`] = {
              unvan: temizUnvan,
              renk: gecerliRenk,
            };
          }
          if (satir.ad_soyad && !adHaritasi[satir.kullanici_id]) {
            adHaritasi[satir.kullanici_id] = satir.ad_soyad;
          }
        }
      }
    }
  } else {
    console.warn('[veriServisi] gorulebilir_panel_etiketleri istisnası:', etiketlerSonuc.reason);
  }

  const {
    kartListesi,
    dahaFazlaTamamlananVar,
    hareketListesi,
    kartHatasi,
  } = await kartVeHareketSonuclariniIsle(
    aktifKartSonuc,
    tamamlananKartSonuc,
    hareketSonuc
  );

  return {
    panelListesi,
    adHaritasi,
    panelEtiketHaritasi,
    panelUnvanHaritasi,
    kartListesi,
    dahaFazlaTamamlananVar,
    hareketListesi,
    kartHatasi,
  };
}

export async function kartDuzeltmeAc(kart: KartKaydi, kullaniciId: string) {
  const { error: guncelleHata } = await supabase
    .from('kartlar')
    .update({
      durum: 'islemde',
      kapanis_tarihi: null,
      guncellenme_tarihi: new Date().toISOString(),
    })
    .eq('id', kart.id);
  if (guncelleHata) throw new Error(guncelleHata.message);

  const { error: hareketHata } = await supabase.from('kayit_hareketleri').insert({
    kart_id: kart.id,
    yapan_kullanici_id: kullaniciId,
    kanal: 'mobil',
    aksiyon_etiketi: 'duzeltme_kaydi',
    aciklama_notu: `Düzeltme kaydı açıldı: ${kart.baslik}`,
    onay_gerektirir_mi: false,
    karsi_onay_durumu: 'gerekmiyor',
  });
  if (hareketHata) throw new Error(hareketHata.message);
}

export async function yeniPanelEkle(
  girdi: YeniPanelGirdisi,
  kullaniciId: string
): Promise<PanelGorunumu> {
  const kod = rastgelePanelKodu(girdi.sapka);
  const temizEtiketBasligi =
    girdi.etiketBasligi &&
    girdi.etiketBasligi.trim() &&
    girdi.etiketBasligi.trim().toLowerCase() !== 'isteğe bağlı'
      ? girdi.etiketBasligi.trim()
      : null;

  const etkinTip: PanelTipi = girdi.tip ?? 'bagimsiz_birim';
  const etkinFinans =
    typeof girdi.finansKatmaniAktif === 'boolean' ? girdi.finansKatmaniAktif : false;
  const etkinArketipler: ArketipTipi[] =
    girdi.aktifArketipler && girdi.aktifArketipler.length > 0
      ? girdi.aktifArketipler
      : ['surec_gorev'];
  const etkinSapkaEtiketi = girdi.sapkaEtiketi ?? girdi.sapka;

  const { data: olusanPanel, error: pHata } = await supabase
    .from('paneller')
    .insert({
      panel_kodu: kod,
      ad: girdi.ad,
      bag_tipi: girdi.bagTipi,
      tip: etkinTip,
      finans_katmani_aktif: etkinFinans,
      aktif_arketipler: etkinArketipler,
      pasif_onay_saat: girdi.pasifOnaySaat ?? 48,
      etiket_basligi: temizEtiketBasligi,
      gorunurluk: 'kapali',
      dogrulanmis_mi: false,
      aktif_mi: true,
      olusturan_kullanici_id: kullaniciId,
    })
    .select(
      'id, panel_kodu, ad, bag_tipi, tip, finans_katmani_aktif, aktif_arketipler, pasif_onay_saat, etiket_basligi'
    )
    .single();
  if (pHata || !olusanPanel) {
    throw new Error(pHata?.message ?? 'Panel oluşturulamadı');
  }

  const { error: uHata } = await supabase.from('panel_uyelikleri').insert({
    panel_id: olusanPanel.id,
    kullanici_id: kullaniciId,
    rol: 'sahip',
    sapka_etiketi: etkinSapkaEtiketi,
    telefon_maskeli_mi: false,
    talep_yetkisi_acik_mi: true,
    sessize_alindi_mi: false,
    engellendi_mi: false,
  });
  if (uHata) throw new Error(uHata.message);

  const olusanPanelKaydi = olusanPanel as unknown as Record<string, unknown>;
  return {
    id: olusanPanel.id,
    panel_kodu: olusanPanel.panel_kodu,
    ad: olusanPanel.ad,
    bag_tipi: (olusanPanel.bag_tipi as BagTipi) ?? girdi.bagTipi,
    tip:
      typeof olusanPanelKaydi.tip === 'string'
        ? (olusanPanelKaydi.tip as PanelTipi)
        : etkinTip,
    ust_panel_id: null,
    finans_katmani_aktif:
      typeof olusanPanelKaydi.finans_katmani_aktif === 'boolean'
        ? olusanPanelKaydi.finans_katmani_aktif
        : etkinFinans,
    aktif_arketipler: Array.isArray(olusanPanelKaydi.aktif_arketipler)
      ? (olusanPanelKaydi.aktif_arketipler as ArketipTipi[])
      : etkinArketipler,
    pasif_onay_saat:
      typeof olusanPanelKaydi.pasif_onay_saat === 'number'
        ? olusanPanelKaydi.pasif_onay_saat
        : 48,
    etiket_basligi: olusanPanel.etiket_basligi ?? null,
    rol: 'sahip',
    sapka_etiketi: etkinSapkaEtiketi,
  };
}

export async function panelKodOnizleRpc(
  panelKodu: string
): Promise<PanelKodOnizleme | null> {
  const temizKod = panelKodu.trim().toUpperCase();
  if (!temizKod) return null;

  const { data, error } = await supabase.rpc('panel_kod_onizle', {
    p_panel_kodu: temizKod,
  });
  if (error) throw new Error(error.message);

  const satir = Array.isArray(data) ? data[0] : data;
  if (!satir) return null;

  const ad = satir.ad ?? satir.panel_adi ?? '';
  if (!ad && !satir.panel_kodu) return null;

  return {
    panel_kodu: satir.panel_kodu ?? temizKod,
    ad: ad || temizKod,
    bag_tipi: (satir.bag_tipi as BagTipi) ?? 'ortak_havuz',
    etiket_basligi: satir.etiket_basligi ?? null,
  };
}

export async function panelUyeleriniGetirRpc(panelId: string): Promise<PanelUyesi[]> {
  const { data, error } = await supabase.rpc('panel_uyelerini_getir', {
    p_panel_id: panelId,
  });
  if (error) throw new Error(error.message);
  return (Array.isArray(data) ? data : []) as PanelUyesi[];
}

export async function kodaGoreKatilRpc(girdi: PaneleKatilGirdisi) {
  const { data, error } = await supabase.rpc('koda_gore_panele_katil', {
    p_panel_kodu: girdi.kod,
    p_sapka_etiketi: girdi.sapkaEtiketi.trim() || null,
  });
  if (error) throw new Error(error.message);
  const katilan = Array.isArray(data) ? data[0] : data;
  return katilan?.panel_adi ?? katilan?.ad ?? girdi.kod;
}

export async function panelTahsilatBilgisiGuncelleRpc(
  panelId: string,
  iban: string,
  aliciAdi: string,
  bankaAdi: string
) {
  const { data, error } = await supabase.rpc('panel_tahsilat_bilgisi_guncelle', {
    p_panel_id: panelId,
    p_iban: ibanTemizle(iban) || null,
    p_alici_adi: aliciAdi.trim() || null,
    p_banka_adi: bankaAdi.trim() || null,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function panelTahsilatOzetiGetirRpc(
  panelId: string
): Promise<TopluTahsilatOzeti[]> {
  const { data, error } = await supabase.rpc('panel_tahsilat_ozeti_getir', {
    p_panel_id: panelId,
  });
  if (error) throw new Error(error.message);
  return (Array.isArray(data) ? data : []).map((s: any) => ({
    toplu_dagitim_id: String(s.toplu_dagitim_id),
    baslik: String(s.baslik ?? ''),
    vade_tarihi: s.vade_tarihi ?? null,
    olusturma_tarihi: String(s.olusturma_tarihi ?? ''),
    toplam_kisi: Number(s.toplam_kisi ?? 0),
    tamamlanan_kisi: Number(s.tamamlanan_kisi ?? 0),
    teyit_bekleyen_kisi: Number(s.teyit_bekleyen_kisi ?? 0),
    bekleyen_kisi: Number(s.bekleyen_kisi ?? 0),
    toplam_tutar: Number(s.toplam_tutar ?? 0),
    tahsil_edilen_tutar: Number(s.tahsil_edilen_tutar ?? 0),
    para_birimi: String(s.para_birimi ?? 'TRY'),
  }));
}

export async function sureliDavetOlusturRpc(
  panelId: string,
  sureDakika: number,
  maksKullanim: number | null,
  etiket: string | null
): Promise<PanelDaveti> {
  const { data, error } = await supabase.rpc('sureli_davet_olustur', {
    p_panel_id: panelId,
    p_sure_dakika: sureDakika,
    p_maks_kullanim: maksKullanim,
    p_etiket: etiket?.trim() || null,
  });
  if (error) throw new Error(error.message);
  const satir = Array.isArray(data) ? data[0] : data;
  return satir as PanelDaveti;
}

export async function panelDavetleriniListeleRpc(
  panelId: string
): Promise<PanelDaveti[]> {
  const { data, error } = await supabase.rpc('panel_davetlerini_listele', {
    p_panel_id: panelId,
  });
  if (error) throw new Error(error.message);
  return (Array.isArray(data) ? data : []) as PanelDaveti[];
}

export async function sureliDavetIptalEtRpc(
  davetId: string
): Promise<PanelDaveti> {
  const { data, error } = await supabase.rpc('sureli_davet_iptal_et', {
    p_davet_id: davetId,
  });
  if (error) throw new Error(error.message);
  const satir = Array.isArray(data) ? data[0] : data;
  return satir as PanelDaveti;
}

export async function davetOnizlemeGetirRpc(
  davetKodu: string
): Promise<DavetOnizleme> {
  const { data, error } = await supabase.rpc('davet_onizleme_getir', {
    p_davet_kodu: davetKodu.trim().toUpperCase(),
  });
  if (error) throw new Error(error.message);
  const satir = Array.isArray(data) ? data[0] : data;
  if (!satir) throw new Error('Davet önizlemesi alınamadı.');
  return {
    davet_kodu: String(satir.davet_kodu),
    panel_id: String(satir.panel_id),
    panel_adi: String(satir.panel_adi),
    panel_tipi: (satir.panel_tipi as BagTipi) ?? 'ortak_havuz',
    etiket: satir.etiket ?? null,
    bitis_tarihi: String(satir.bitis_tarihi),
    maks_kullanim:
      satir.maks_kullanim !== null && satir.maks_kullanim !== undefined
        ? Number(satir.maks_kullanim)
        : null,
    kullanim_sayisi: Number(satir.kullanim_sayisi ?? 0),
    sapka_etiketi_zorunlu: Boolean(satir.sapka_etiketi_zorunlu),
    sapka_etiketi_ornek: satir.sapka_etiketi_ornek ?? null,
    zaten_uye: Boolean(satir.zaten_uye),
  };
}

export async function sureliDavetIleKatilRpc(
  davetKodu: string,
  sapkaEtiketi: string | null
): Promise<{ panelId: string; panelAdi: string; zatenUyeydi: boolean }> {
  const { data, error } = await supabase.rpc('sureli_davet_ile_katil', {
    p_davet_kodu: davetKodu.trim().toUpperCase(),
    p_sapka_etiketi: sapkaEtiketi?.trim() || null,
  });
  if (error) throw new Error(error.message);
  const satir = Array.isArray(data) ? data[0] : data;
  return {
    panelId: String(satir?.panel_id ?? ''),
    panelAdi: String(satir?.panel_adi ?? davetKodu),
    zatenUyeydi: Boolean(satir?.zaten_uyeydi),
  };
}

export async function kullaniciSessizSaatGuncelleRpc(
  aktif: boolean,
  baslangic: string,
  bitis: string,
  haftaSonuSessiz: boolean
) {
  const { data, error } = await supabase.rpc('kullanici_sessiz_saat_guncelle', {
    p_aktif: aktif,
    p_baslangic: baslangic.trim(),
    p_bitis: bitis.trim(),
    p_hafta_sonu: haftaSonuSessiz,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function panelSessizSaatGuncelleRpc(
  panelId: string,
  aktif: boolean,
  baslangic: string,
  bitis: string
) {
  const { data, error } = await supabase.rpc('panel_sessiz_saat_guncelle', {
    p_panel_id: panelId,
    p_aktif: aktif,
    p_baslangic: baslangic.trim(),
    p_bitis: bitis.trim(),
  });
  if (error) throw new Error(error.message);
  return data;
}

const KART_EKLERI_BUCKET = 'kart-ekleri';

function rastgeleDosyaAdiUret(): string {
  const zaman = Date.now().toString(36);
  const rastgele = Math.random().toString(36).slice(2, 10);
  return `${zaman}_${rastgele}.jpg`;
}

export async function kartEkiYukle(params: {
  panelId: string;
  kartId: string;
  ek: HazirKartEki;
}): Promise<KartEkiKaydi> {
  const { panelId, kartId, ek } = params;
  if (!ek.kvkkOnayli) {
    throw new Error('KVKK onayı olmadan dosya yüklenemez.');
  }

  const dosyaYolu = `${panelId}/${kartId}/${rastgeleDosyaAdiUret()}`;
  const arrayBuffer = ek.bytes.buffer.slice(
    ek.bytes.byteOffset,
    ek.bytes.byteOffset + ek.bytes.byteLength
  );
  const { error: yuklemeHatasi } = await supabase.storage
    .from(KART_EKLERI_BUCKET)
    .upload(dosyaYolu, arrayBuffer, {
      contentType: ek.mimeTipi || 'image/jpeg',
      upsert: false,
    });

  if (yuklemeHatasi) {
    throw new Error('Görsel yüklenemedi: ' + yuklemeHatasi.message);
  }

  const { data, error: rpcHatasi } = await supabase.rpc('kart_eki_kaydet', {
    p_kart_id: kartId,
    p_ek_tipi: ek.ekTipi,
    p_dosya_yolu: dosyaYolu,
    p_dosya_boyutu: ek.dosyaBoyutu,
    p_mime_tipi: ek.mimeTipi || 'image/jpeg',
    p_kvkk_onayli: true,
    p_sansur_uygulandi: ek.sansurUygulandi,
    p_saklama_gun: ek.saklamaGun,
  });

  if (rpcHatasi) {
    await supabase.storage
      .from(KART_EKLERI_BUCKET)
      .remove([dosyaYolu])
      .catch((err) => {
        if (__DEV__) {
          console.warn('[veriServisi] Hata sonrası storage temizleme başarısız:', err);
        }
      });
    throw new Error(rpcHatasi.message);
  }

  const satir = Array.isArray(data) ? data[0] : data;
  return satir as KartEkiKaydi;
}

export async function kartEkleriniGetir(kartId: string): Promise<KartEkiKaydi[]> {
  const { data, error } = await supabase.rpc('kart_eklerini_listele', {
    p_kart_id: kartId,
  });

  if (error) {
    throw new Error(error.message);
  }

  const kayitlar = (data ?? []) as KartEkiKaydi[];
  if (kayitlar.length === 0) return [];

  const imzaliKayitlar = await Promise.all(
    kayitlar.map(async (kayit) => {
      const { data: urlVerisi, error: urlHatasi } = await supabase.storage
        .from(KART_EKLERI_BUCKET)
        .createSignedUrl(kayit.dosya_yolu, 600);
      if (urlHatasi) {
        console.warn('[veriServisi] İmzalı URL üretilemedi:', urlHatasi.message);
      }
      return {
        ...kayit,
        imzaliUrl: urlVerisi?.signedUrl ?? null,
      };
    })
  );

  return imzaliKayitlar;
}

export async function kartEkiKaliciSil(ekId: string): Promise<void> {
  const { data, error } = await supabase.rpc('kart_eki_sil', {
    p_ek_id: ekId,
  });
  if (error) {
    throw new Error(error.message);
  }

  const satir = Array.isArray(data) ? data[0] : data;
  const dosyaYolu = satir?.dosya_yolu as string | undefined;
  if (dosyaYolu) {
    await supabase.storage
      .from(KART_EKLERI_BUCKET)
      .remove([dosyaYolu])
      .catch((err) => {
        if (__DEV__) {
          console.warn('[veriServisi] Storage eki silinemedi:', err);
        }
      });
  }
}

/* -------------------------------------------------------------------------- */
/*  Aşama 2 & 3: Evrensel Arketip, Kapanış, Şablon, Dış Tünel ve Idempotent   */
/* -------------------------------------------------------------------------- */

const sonTetiklemeZamani: Record<string, number> = {};

export async function aktifBaglamlarimiGetir(): Promise<AktifBaglam[]> {
  const { data, error } = await izlemeliRpc(
    'veriServisi',
    'aktif_baglamlarimi_getir',
    () => supabase.rpc('aktif_baglamlarimi_getir')
  );
  if (error) {
    console.warn('[veriServisi] aktif_baglamlarimi_getir hatası:', error.message);
    throw new Error(error.message);
  }
  return (Array.isArray(data) ? data : []) as AktifBaglam[];
}

export async function kartKatilimcilariniGetir(
  kartId: string
): Promise<KartKatilimcisi[]> {
  const { data, error } = await supabase
    .from('kart_katilimcilari')
    .select(
      'id, kart_id, kullanici_id, dis_baglanti_id, katilim_tipi, sira_no, karar, karar_tarihi, durum, revize_notu, revize_turu, son_teslim_tarihi'
    )
    .eq('kart_id', kartId)
    .order('sira_no', { ascending: true, nullsFirst: false });

  if (error) {
    console.warn('[veriServisi] kart_katilimcilari okunamadı:', error.message);
    throw new Error(error.message);
  }

  return (data ?? []) as KartKatilimcisi[];
}

export async function kartYanitNotlariniGetir(
  kartId: string
): Promise<KartKatilimNotu[]> {
  const { data, error } = await supabase
    .from('kart_katilim_notlari')
    .select('kullanici_id, durum, not_metni, guncellenme_tarihi')
    .eq('kart_id', kartId)
    .order('guncellenme_tarihi', { ascending: false });

  if (error) {
    console.warn('[veriServisi] kart_katilim_notlari okunamadı:', error.message);
    return [];
  }

  return (data ?? []).map((r: any) => ({
    kullaniciId: String(r?.kullanici_id ?? ''),
    durum: String(r?.durum ?? ''),
    notMetni: String(r?.not_metni ?? ''),
    guncellenmeTarihi: String(r?.guncellenme_tarihi ?? ''),
  }));
}

export async function kartYanitNotuKaydet(
  kartId: string,
  durum: string,
  notMetni: string
): Promise<void> {
  const { error } = await supabase.rpc('kart_yanit_notu_kaydet', {
    p_kart_id: kartId,
    p_durum: durum,
    p_not_metni: notMetni.trim(),
  });

  if (error) {
    console.warn('[veriServisi] kart_yanit_notu_kaydet hatası:', error.message);
    throw new Error(error.message);
  }
}

export async function disBaglantilariGetir(
  panelId: string
): Promise<DisBaglanti[]> {
  const { data, error } = await supabase
    .from('dis_baglantilar')
    .select('id, panel_id, hedef_kullanici_id, ad_soyad, telefon_e164, etiket')
    .eq('panel_id', panelId)
    .order('ad_soyad', { ascending: true });

  if (error) {
    console.warn('[veriServisi] dis_baglantilar okunamadı:', error.message);
    throw new Error(error.message);
  }

  return (data ?? []) as DisBaglanti[];
}

export async function zamanliTetikleyicileriTetikle(
  panelId: string
): Promise<void> {
  if (!panelId) return;
  const simdi = Date.now();
  const onceki = sonTetiklemeZamani[panelId] ?? 0;
  if (simdi - onceki < 60_000) return;

  sonTetiklemeZamani[panelId] = simdi;
  try {
    const { error } = await supabase.rpc('zamanli_tetikleyicileri_isle', {
      p_panel_id: panelId,
    });
    if (error) {
      console.warn('[veriServisi] zamanli_tetikleyicileri_isle:', error.message);
    }
  } catch (err) {
    console.warn('[veriServisi] zamanli_tetikleyicileri_isle istisnası:', err);
  }
}

export interface EvrenselKartOlusturGirdisi {
  panelId: string;
  baslik: string;
  sablonId?: string | null;
  arketip?: ArketipTipi | null;
  kapanis?: KapanisKurali | null;
  maliKritik?: boolean;
  aciklama?: string | null;
  ozelAlanlar?: Record<string, any> | null;
  tutar?: number | null;
  paraBirimi?: string;
  hedefKullaniciId?: string | null;
  disBaglantiId?: string | null;
  ustKartId?: string | null;
  bagimliKartId?: string | null;
  hedefMiktar?: number | null;
  birim?: string | null;
  onayEsikYuzde?: number | null;
  ortakVitrin?: boolean;
  acilMi?: boolean;
  katilimcilar?: Array<{
    kullanici_id?: string | null;
    dis_baglanti_id?: string | null;
    katilim_tipi: string;
    sira_no?: number | null;
  }>;
  periyotGun?: number | null;
  sonrakiTetikZamani?: string | null;
  gorselZorunlu?: boolean;
  kapanisModu?: KapanisModu;
  duyuruModu?: boolean;
  sonrakiTakipTarihi?: string | null;
  sonrakiTakipNotu?: string | null;
  varlikEtiketi?: string | null;
  misafirAliciAdi?: string | null;
  misafirAliciTelefon?: string | null;
}

export async function evrenselKartOlusturRpc(
  girdi: EvrenselKartOlusturGirdisi
): Promise<{
  kuyrugaAlindi: boolean;
  kartId: string | null;
  misafirErisimKodu?: string | null;
}> {
  const sonuc = await idempotentRpcCalistir<any>('evrensel_kart_olustur', {
    p_panel_id: girdi.panelId,
    p_baslik: girdi.baslik,
    p_sablon_id: girdi.sablonId ?? null,
    p_arketip: girdi.arketip ?? null,
    p_kapanis: girdi.kapanis ?? null,
    p_mali_kritik: Boolean(girdi.maliKritik),
    p_aciklama: girdi.aciklama ?? null,
    p_ozel_alanlar: girdi.ozelAlanlar ?? {},
    p_tutar: girdi.tutar ?? null,
    p_para_birimi: girdi.paraBirimi ?? 'TRY',
    p_hedef_kullanici_id: girdi.hedefKullaniciId ?? null,
    p_dis_baglanti_id: girdi.disBaglantiId ?? null,
    p_ust_kart_id: girdi.ustKartId ?? null,
    p_bagimli_kart_id: girdi.bagimliKartId ?? null,
    p_hedef_miktar: girdi.hedefMiktar ?? null,
    p_birim: girdi.birim ?? null,
    p_onay_esik_yuzde: girdi.onayEsikYuzde ?? null,
    p_ortak_vitrin: Boolean(girdi.ortakVitrin),
    p_acil_mi: Boolean(girdi.acilMi),
    p_katilimcilar: girdi.katilimcilar ?? null,
    p_periyot_gun: girdi.periyotGun ?? null,
    p_sonraki_tetik_zamani: girdi.sonrakiTetikZamani ?? null,
    p_gorsel_zorunlu: Boolean(girdi.gorselZorunlu),
    p_kapanis_modu: girdi.kapanisModu ?? 'herkes_ayri',
    p_duyuru_modu: Boolean(girdi.duyuruModu),
    p_sonraki_takip_tarihi: girdi.sonrakiTakipTarihi ?? null,
    p_sonraki_takip_notu: girdi.sonrakiTakipNotu ?? null,
    p_varlik_etiketi: girdi.varlikEtiketi ?? null,
    p_misafir_alici_adi: girdi.misafirAliciAdi ?? null,
    p_misafir_alici_telefon: girdi.misafirAliciTelefon ?? null,
  });

  const satir = Array.isArray(sonuc.veri) ? sonuc.veri[0] : sonuc.veri;
  const kartId =
    typeof satir === 'string' ? satir : satir?.kart_id ?? satir?.id ?? null;
  let misafirErisimKodu: string | null = satir?.misafir_erisim_kodu ?? null;
  if (
    kartId &&
    !misafirErisimKodu &&
    (girdi.misafirAliciAdi || girdi.misafirAliciTelefon)
  ) {
    const { data: kodSatiri } = await supabase
      .from('kartlar')
      .select('misafir_erisim_kodu')
      .eq('id', String(kartId))
      .maybeSingle();
    misafirErisimKodu = kodSatiri?.misafir_erisim_kodu ?? null;
  }
  return {
    kuyrugaAlindi: sonuc.kuyrugaAlindi,
    kartId: kartId ? String(kartId) : null,
    misafirErisimKodu,
  };
}

export async function misafirGecmisKartlarimiEslestirRpc(): Promise<{
  eslesen_adet: number;
  kart_idler: string[];
}> {
  const { data, error } = await supabase.rpc('misafir_gecmis_kartlarimi_eslestir');
  if (error) {
    console.warn('[veriServisi] misafir_gecmis_kartlarimi_eslestir:', error.message);
    return { eslesen_adet: 0, kart_idler: [] };
  }
  const sonuc = (data ?? {}) as { eslesen_adet?: number; kart_idler?: string[] };
  return {
    eslesen_adet: Number(sonuc.eslesen_adet ?? 0),
    kart_idler: Array.isArray(sonuc.kart_idler) ? sonuc.kart_idler : [],
  };
}

export async function kartAksiyonIsleRpc(params: {
  kartId: string;
  aksiyon: KartAksiyonTipi;
  beklenenVersiyon?: number | null;
  hedefKatilimciId?: string | null;
  not?: string | null;
}) {
  return idempotentRpcCalistir<any>('kart_aksiyon_isle', {
    p_kart_id: params.kartId,
    p_aksiyon: params.aksiyon,
    p_beklenen_versiyon: params.beklenenVersiyon ?? null,
    p_hedef_katilimci_id: params.hedefKatilimciId ?? null,
    p_not: params.not ?? null,
  });
}

export async function kartKismiIlerlemeEkleRpc(params: {
  kartId: string;
  eklenenMiktar: number;
  beklenenVersiyon?: number | null;
}) {
  return idempotentRpcCalistir<any>('kart_kismi_ilerleme_ekle', {
    p_kart_id: params.kartId,
    p_eklenen_miktar: params.eklenenMiktar,
    p_beklenen_versiyon: params.beklenenVersiyon ?? null,
  });
}

export interface TopluKartDagitGirdisi {
  panelId: string;
  baslik: string;
  arketip?: ArketipTipi | null;
  maliKritik?: boolean;
  toplamTutar?: number | null;
  paylasimTipi?: 'esit' | 'kisi_basi';
  hedefHalka?: IliskiHalkasi | null;
  hedefKullaniciIdleri?: string[] | null;
  aciklama?: string | null;
  ozelAlanlar?: Record<string, any> | null;
  vadeTarihi?: string | null;
}

export async function topluKartDagitRpc(girdi: TopluKartDagitGirdisi) {
  return idempotentRpcCalistir<any>('toplu_kart_dagit', {
    p_panel_id: girdi.panelId,
    p_baslik: girdi.baslik,
    p_arketip: girdi.arketip ?? null,
    p_mali_kritik: Boolean(girdi.maliKritik),
    p_toplam_tutar: girdi.toplamTutar ?? null,
    p_paylasim_tipi: girdi.paylasimTipi ?? 'esit',
    p_hedef_halka: girdi.hedefHalka ?? null,
    p_hedef_kullanici_idleri: girdi.hedefKullaniciIdleri ?? null,
    p_aciklama: girdi.aciklama ?? null,
    p_ozel_alanlar: girdi.ozelAlanlar ?? {},
    p_vade_tarihi: girdi.vadeTarihi ?? null,
  });
}

/* -------------------------------------------------------------------------- */
/*  Aşama 4: Kurumsal Finans Özeti, Nakit Akışı Öngörüsü ve Hareket Defteri   */
/* -------------------------------------------------------------------------- */

export async function hiyerarsikAltPanellerimiGetir(
  ustPanelId: string
): Promise<Array<{ id: string; ad: string; finans_katmani_aktif: boolean }>> {
  const { data, error } = await supabase.rpc('hiyerarsik_alt_panellerimi_getir', {
    p_ust_panel_id: ustPanelId,
  });
  if (error) {
    console.warn('[veriServisi] hiyerarsik_alt_panellerimi_getir hatası:', error.message);
    return [];
  }
  return Array.isArray(data) ? data : [];
}

export async function kurumsalFinansOzetiGetir(
  panelId: string | null = null,
  donemGun = 30,
  altBirimlerDahil = false
): Promise<KurumsalFinansOzeti> {
  const [{ data, error }, detaySonuc] = await Promise.all([
    supabase.rpc('kurumsal_finans_ozeti_getir', {
      p_panel_id: panelId,
      p_donem_gun: donemGun,
      p_alt_birimler_dahil: altBirimlerDahil,
    }),
    supabase.rpc('kurumsal_finans_detay_getir', {
      p_panel_id: panelId,
      p_donem_gun: donemGun,
      p_alt_birimler_dahil: altBirimlerDahil,
    }),
  ]);
  if (error) {
    console.warn('[veriServisi] kurumsal_finans_ozeti_getir hatası:', error.message);
    throw new Error(error.message);
  }
  if (detaySonuc.error) {
    console.warn(
      '[veriServisi] kurumsal_finans_detay_getir uyarısı:',
      detaySonuc.error.message
    );
  }

  const ham = (Array.isArray(data) ? data[0] : data) ?? {};
  const detayHam = (detaySonuc.data ?? {}) as {
    kanal_kirilimi?: Record<string, { gelir?: number; gider?: number; net?: number }>;
    hareket_detaylari?: Array<{
      id?: string;
      kategori?: string | null;
      muhatap?: string | null;
      belge_yolu?: string | null;
      kaydeden_ad_soyad?: string | null;
    }>;
  };
  const detayHaritasi = new Map<
    string,
    {
      kategori?: string | null;
      muhatap?: string | null;
      belge_yolu?: string | null;
      kaydeden_ad_soyad?: string | null;
    }
  >();
  if (Array.isArray(detayHam.hareket_detaylari)) {
    for (const d of detayHam.hareket_detaylari) {
      if (d?.id) {
        detayHaritasi.set(String(d.id), d);
      }
    }
  }

  const hamHareketler = Array.isArray(ham.son_hareketler) ? ham.son_hareketler : [];
  const zenginHareketler = hamHareketler.map((h: any) => {
    const ekstra = h?.id ? detayHaritasi.get(String(h.id)) : undefined;
    return {
      ...h,
      durum: h?.durum === 'bekliyor' ? ('bekliyor' as const) : ('gerceklesti' as const),
      vade_tarihi: h?.vade_tarihi ?? null,
      kategori: ekstra?.kategori || h?.kategori,
      muhatap: ekstra?.muhatap ?? h?.muhatap ?? null,
      belge_yolu: ekstra?.belge_yolu ?? h?.belge_yolu ?? null,
      kaydeden_ad_soyad: ekstra?.kaydeden_ad_soyad ?? h?.kaydeden_ad_soyad ?? null,
    };
  });

  const hamBekleyenler = Array.isArray(ham.bekleyen_hareketler)
    ? ham.bekleyen_hareketler
    : [];
  const zenginBekleyenler = hamBekleyenler.map((h: any) => {
    const ekstra = h?.id ? detayHaritasi.get(String(h.id)) : undefined;
    return {
      ...h,
      durum: 'bekliyor' as const,
      vade_tarihi: h?.vade_tarihi ?? null,
      kategori: ekstra?.kategori || h?.kategori,
      muhatap: ekstra?.muhatap ?? h?.muhatap ?? null,
      belge_yolu: ekstra?.belge_yolu ?? h?.belge_yolu ?? null,
      kaydeden_ad_soyad: ekstra?.kaydeden_ad_soyad ?? h?.kaydeden_ad_soyad ?? null,
    };
  });

  const kanalKirilimi = detayHam.kanal_kirilimi
    ? Object.fromEntries(
        Object.entries(detayHam.kanal_kirilimi).map(([k, v]) => [
          k,
          {
            gelir: Number(v?.gelir ?? 0),
            gider: Number(v?.gider ?? 0),
            net: Number(v?.net ?? 0),
          },
        ])
      )
    : undefined;

  return {
    aktif_finans_panel_sayisi: Number(ham.aktif_finans_panel_sayisi ?? 0),
    donem_gun: Number(ham.donem_gun ?? donemGun),
    donem_gelir: Number(ham.donem_gelir ?? 0),
    donem_gider: Number(ham.donem_gider ?? 0),
    net_nakit: Number(ham.net_nakit ?? 0),
    bekleyen_tahsilat: Number(ham.bekleyen_tahsilat ?? 0),
    bekleyen_odeme: Number(ham.bekleyen_odeme ?? 0),
    vadesi_gecen_tutar: Number(ham.vadesi_gecen_tutar ?? 0),
    vadesi_gecen_adet: Number(ham.vadesi_gecen_adet ?? 0),
    vadesiz_acik_alacak: Number(ham.vadesiz_acik_alacak ?? 0),
    ongoru: {
      veri_guveni: ham.ongoru?.veri_guveni ?? 'dusuk',
      gunluk_trend_hizi: Number(ham.ongoru?.gunluk_trend_hizi ?? 0),
      gun_30: {
        planli_alacak: Number(ham.ongoru?.gun_30?.planli_alacak ?? 0),
        planli_odeme: Number(ham.ongoru?.gun_30?.planli_odeme ?? 0),
        tahmini_net: Number(ham.ongoru?.gun_30?.tahmini_net ?? 0),
      },
      gun_60: {
        planli_alacak: Number(ham.ongoru?.gun_60?.planli_alacak ?? 0),
        planli_odeme: Number(ham.ongoru?.gun_60?.planli_odeme ?? 0),
        tahmini_net: Number(ham.ongoru?.gun_60?.tahmini_net ?? 0),
      },
      gun_90: {
        planli_alacak: Number(ham.ongoru?.gun_90?.planli_alacak ?? 0),
        planli_odeme: Number(ham.ongoru?.gun_90?.planli_odeme ?? 0),
        tahmini_net: Number(ham.ongoru?.gun_90?.tahmini_net ?? 0),
      },
    },
    kanal_kirilimi: kanalKirilimi,
    panel_kirilimi: Array.isArray(ham.panel_kirilimi) ? ham.panel_kirilimi : [],
    son_hareketler: zenginHareketler,
    bekleyen_hareketler: zenginBekleyenler,
  };
}

export interface FinansHareketiEkleGirdisi {
  panelId: string;
  yon: FinansYonu;
  tutar: number;
  durum?: FinansDurumu;
  vadeTarihi?: string | null;
  kategori?: string | null;
  muhatap?: string | null;
  belgeYolu?: string | null;
  odemeKanali?: OdemeKanali;
  islemTarihi?: string | null;
  kartId?: string | null;
  disBaglantiId?: string | null;
  aciklama?: string | null;
  paraBirimi?: string;
}

export async function finansHareketiEkle(girdi: FinansHareketiEkleGirdisi) {
  const durum = girdi.durum === 'bekliyor' ? 'bekliyor' : 'gerceklesti';
  return idempotentRpcCalistir<any>('finans_hareketi_ekle', {
    p_panel_id: girdi.panelId,
    p_yon: girdi.yon,
    p_tutar: girdi.tutar,
    p_kategori: girdi.kategori?.trim() || null,
    p_odeme_kanali: girdi.odemeKanali ?? 'havale_eft',
    p_islem_tarihi: girdi.islemTarihi ?? null,
    p_kart_id: girdi.kartId ?? null,
    p_dis_baglanti_id: girdi.disBaglantiId ?? null,
    p_aciklama: girdi.aciklama?.trim() || null,
    p_para_birimi: girdi.paraBirimi ?? 'TRY',
    p_muhatap: girdi.muhatap?.trim() || null,
    p_belge_yolu: girdi.belgeYolu?.trim() || null,
    p_durum: durum,
    p_vade_tarihi: durum === 'bekliyor' ? girdi.vadeTarihi?.trim() || null : null,
  });
}

export async function finansHareketiTahsilEt(params: {
  hareketId: string;
  odemeKanali?: OdemeKanali;
  islemTarihi?: string | null;
}): Promise<{ ok: boolean; zaten_gerceklesmis?: boolean }> {
  const { data, error } = await izlemeliRpc(
    'veriServisi',
    'finans_hareketi_tahsil_et',
    () =>
      supabase.rpc('finans_hareketi_tahsil_et', {
        p_hareket_id: params.hareketId,
        p_odeme_kanali: params.odemeKanali ?? null,
        p_islem_tarihi: params.islemTarihi ?? null,
      })
  );
  if (error) {
    console.warn('[veriServisi] finans_hareketi_tahsil_et hatası:', error.message);
    throw new Error(error.message);
  }
  return (data as { ok: boolean; zaten_gerceklesmis?: boolean }) ?? { ok: true };
}

export async function finansBelgesiYukle(params: {
  panelId: string;
  ek: HazirKartEki;
}): Promise<string> {
  const { panelId, ek } = params;
  if (!ek.kvkkOnayli) {
    throw new Error('KVKK onayı olmadan fiş/dekont yüklenemez.');
  }
  const dosyaYolu = `finans/${panelId}/${rastgeleDosyaAdiUret()}`;
  const arrayBuffer = ek.bytes.buffer.slice(
    ek.bytes.byteOffset,
    ek.bytes.byteOffset + ek.bytes.byteLength
  );
  const { error } = await supabase.storage
    .from(KART_EKLERI_BUCKET)
    .upload(dosyaYolu, arrayBuffer, {
      contentType: ek.mimeTipi || 'image/jpeg',
      upsert: false,
    });
  if (error) {
    throw new Error('Fiş/dekont yüklenemedi: ' + error.message);
  }
  return dosyaYolu;
}

export async function finansBelgesiImzaliUrlGetir(
  belgeYolu: string
): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from(KART_EKLERI_BUCKET)
    .createSignedUrl(belgeYolu, 600);
  if (error) {
    console.warn('[veriServisi] Finans belgesi imzalı URL alınamadı:', error.message);
    return null;
  }
  return data?.signedUrl ?? null;
}

export async function finansHareketiTersKayit(params: {
  hareketId: string;
  gerekce: string;
}) {
  return idempotentRpcCalistir<any>('finans_hareketi_ters_kayit', {
    p_hareket_id: params.hareketId,
    p_gerekce: params.gerekce.trim(),
  });
}

/* -------------------------------------------------------------------------- */
/*  Panel Yaşam Döngüsü: Durum Kontrol / Sil / Arşivle / Geri Aç              */
/* -------------------------------------------------------------------------- */

export async function panelYasamDongusuIslem(
  panelId: string,
  islem: PanelYasamDongusuIslem,
  gerekce?: string
): Promise<PanelYasamDongusuSonuc> {
  const { data, error } = await supabase.rpc('panel_yasam_dongusu_islem', {
    p_panel_id: panelId,
    p_islem: islem,
    p_gerekce: gerekce?.trim() || null,
  });
  if (error) {
    console.warn('[veriServisi] panel_yasam_dongusu_islem hatası:', error.message);
    throw new Error(error.message);
  }
  const satir = (Array.isArray(data) ? data[0] : data) ?? {};
  return {
    kalici_silinebilir_mi: Boolean(satir.kalici_silinebilir_mi),
    toplam_kayit: Number(
      satir.toplam_kayit ??
        Number(satir.kart_sayisi ?? 0) + Number(satir.finans_hareket_sayisi ?? 0)
    ),
    acik_kayit: Number(satir.acik_kayit ?? satir.acik_kart_sayisi ?? 0),
    durum: satir.durum ?? satir.sonuc_tipi,
    mesaj: satir.mesaj,
  };
}

export async function arsivPanellerimiGetir(): Promise<ArsivPanelKaydi[]> {
  const { data, error } = await supabase.rpc('arsiv_panellerimi_getir');
  if (error) {
    console.warn('[veriServisi] arsiv_panellerimi_getir hatası:', error.message);
    throw new Error(error.message);
  }
  const hamListe = Array.isArray(data) ? data : [];
  return hamListe.map((r: any) => ({
    id: String(r?.id ?? r?.panel_id ?? ''),
    panel_kodu: String(r?.panel_kodu ?? r?.kod ?? ''),
    ad: String(r?.ad ?? r?.panel_adi ?? r?.name ?? 'Arşivli Panel'),
    tip: r?.tip,
    bag_tipi: r?.bag_tipi,
    arsivlenme_tarihi: r?.arsivlenme_tarihi ?? r?.guncellenme_tarihi ?? null,
    guncellenme_tarihi: r?.guncellenme_tarihi ?? null,
  }));
}

export async function uyeUnvanGuncelle(
  panelId: string,
  hedefKullaniciId: string,
  ozelUnvan: string | null,
  unvanRengi: string
): Promise<void> {
  const temizUnvan = ozelUnvan?.trim() || null;
  const { error } = await supabase.rpc('uye_unvan_guncelle', {
    p_panel_id: panelId,
    p_hedef_kullanici_id: hedefKullaniciId,
    p_ozel_unvan: temizUnvan,
    p_unvan_rengi: unvanRengi || 'slate',
  });
  if (error) {
    console.warn('[veriServisi] uye_unvan_guncelle hatası:', error.message);
    throw new Error(error.message);
  }
}

export async function panelKoprusuTalepEt(
  kaynakPanelId: string,
  hedefPanelId: string,
  kopruTipi: KopruTipi | string,
  aciklama?: string | null
): Promise<unknown> {
  const { data, error } = await supabase.rpc('panel_koprusu_talep_et', {
    p_kaynak_panel_id: kaynakPanelId,
    p_hedef_panel_id: hedefPanelId,
    p_kopru_tipi: kopruTipi,
    p_aciklama: aciklama?.trim() || null,
  });
  if (error) {
    console.warn('[veriServisi] panel_koprusu_talep_et hatası:', error.message);
    throw new Error(error.message);
  }
  return data;
}

export async function panelKopruleriniGetir(
  panelId: string
): Promise<PanelKoprusu[]> {
  const { data, error } = await supabase
    .from('panel_kopruleri')
    .select(
      'id, kaynak_panel_id, hedef_panel_id, kopru_tipi, durum, aciklama, olusturulma_tarihi'
    )
    .or(`kaynak_panel_id.eq.${panelId},hedef_panel_id.eq.${panelId}`)
    .order('olusturulma_tarihi', { ascending: false });

  if (error) {
    console.warn('[veriServisi] panel_kopruleri okuma hatası:', error.message);
    throw new Error(error.message);
  }

  return (Array.isArray(data) ? data : []).map((satir: any) => ({
    id: String(satir.id),
    kaynakPanelId: String(satir.kaynak_panel_id),
    hedefPanelId: String(satir.hedef_panel_id),
    kopruTipi: (satir.kopru_tipi as KopruTipi) ?? 'operasyonel',
    durum: (satir.durum as KopruDurumu) ?? 'beklemede',
    aciklama: satir.aciklama ?? null,
    olusturulmaTarihi: String(satir.olusturulma_tarihi ?? ''),
  }));
}

export async function panelKoprusuYanitla(
  kopruId: string,
  karar: 'aktif' | 'reddedildi' | 'sonlandirildi'
): Promise<void> {
  const { error } = await supabase.rpc('panel_koprusu_yanitla', {
    p_kopru_id: kopruId,
    p_karar: karar,
  });
  if (error) {
    console.warn('[veriServisi] panel_koprusu_yanitla hatası:', error.message);
    throw new Error(error.message);
  }
}

export async function bekleyenKopruSayilariniGetir(
  panelIdleri: string[]
): Promise<Record<string, number>> {
  const temizIdler = Array.from(new Set(panelIdleri.filter(Boolean)));
  if (temizIdler.length === 0) return {};

  const { data, error } = await supabase
    .from('panel_kopruleri')
    .select('hedef_panel_id')
    .in('hedef_panel_id', temizIdler)
    .eq('durum', 'beklemede');

  if (error) {
    console.warn(
      '[veriServisi] bekleyenKopruSayilariniGetir hatası:',
      error.message
    );
    return {};
  }

  const sayilar: Record<string, number> = {};
  for (const satir of Array.isArray(data) ? data : []) {
    const kayit =
      satir && typeof satir === 'object' ? (satir as Record<string, unknown>) : null;
    const hedefId = typeof kayit?.hedef_panel_id === 'string' ? kayit.hedef_panel_id : '';
    if (hedefId) {
      sayilar[hedefId] = (sayilar[hedefId] ?? 0) + 1;
    }
  }
  return sayilar;
}

export async function kullaniciAdSoyadGuncelle(
  kullaniciId: string,
  adSoyad: string
): Promise<KullaniciKaydi> {
  const { data, error } = await supabase
    .from('kullanicilar')
    .update({ ad_soyad: adSoyad.trim() })
    .eq('id', kullaniciId)
    .select(KULLANICI_SECIM_SUTUNLARI)
    .single();
  if (error || !data) {
    console.warn('[veriServisi] kullaniciAdSoyadGuncelle hatası:', error?.message);
    throw new Error(error?.message ?? 'Ad Soyad güncellenemedi.');
  }
  return data as KullaniciKaydi;
}

export async function kartOdemeDetayiGuncelleRpc(
  kartId: string,
  detay: {
    iban?: string | null;
    aliciAdi?: string | null;
    bankaAdi?: string | null;
    vadeTarihi?: string | null;
    odemeAciklamasi?: string | null;
  }
): Promise<void> {
  const { error } = await supabase.rpc('kart_odeme_detayi_guncelle', {
    p_kart_id: kartId,
    p_iban: detay.iban?.trim() || null,
    p_alici_adi: detay.aliciAdi?.trim() || null,
    p_banka_adi: detay.bankaAdi?.trim() || null,
    p_vade_tarihi: detay.vadeTarihi?.trim() || null,
    p_odeme_aciklamasi: detay.odemeAciklamasi?.trim() || null,
  });

  if (error) {
    console.warn('[veriServisi] kart_odeme_detayi_guncelle hatası:', error.message);
    throw new Error(error.message);
  }
}

export async function kartAltMaddeleriniGetir(
  kartId: string
): Promise<KartAltMaddesi[]> {
  const { data, error } = await supabase
    .from('kart_alt_maddeleri')
    .select(
      'id, kart_id, baslik, tamamlandi, mazeret_notu, sira_no, tamamlayan_kullanici_id, guncellenme_tarihi'
    )
    .eq('kart_id', kartId)
    .order('sira_no', { ascending: true });

  if (error) {
    console.warn('[veriServisi] kart_alt_maddeleri okuma hatası:', error.message);
    throw new Error(error.message);
  }

  return (Array.isArray(data) ? data : []) as KartAltMaddesi[];
}

export async function kartAltMaddeleriEkleRpc(
  kartId: string,
  maddeler: string[]
): Promise<void> {
  const temizMaddeler = maddeler.map((m) => m.trim()).filter(Boolean);
  if (temizMaddeler.length === 0) return;

  const { error } = await supabase.rpc('kart_alt_maddeleri_ekle', {
    p_kart_id: kartId,
    p_maddeler: temizMaddeler,
  });

  if (error) {
    console.warn('[veriServisi] kart_alt_maddeleri_ekle hatası:', error.message);
    throw new Error(error.message);
  }
}

export async function kartAltMaddeGuncelleRpc(
  maddeId: string,
  tamamlandi: boolean,
  mazeretNotu?: string | null
): Promise<void> {
  const { error } = await supabase.rpc('kart_alt_madde_guncelle', {
    p_madde_id: maddeId,
    p_tamamlandi: tamamlandi,
    p_mazeret_notu: mazeretNotu?.trim() || null,
  });

  if (error) {
    console.warn('[veriServisi] kart_alt_madde_guncelle hatası:', error.message);
    throw new Error(error.message);
  }
}

export async function kartAltMaddesiSil(maddeId: string): Promise<void> {
  const { error } = await supabase.rpc('kart_alt_maddesi_sil', {
    p_madde_id: maddeId,
  });

  if (error) {
    console.warn('[veriServisi] kart_alt_maddesi_sil hatası:', error.message);
    throw new Error(error.message);
  }
}

export async function kartDuzeltVeTekrarOnayaSun(params: {
  kartId: string;
  baslik: string;
  aciklama?: string | null;
  tutar?: number | null;
  vadeTarihi?: string | null;
  duzeltmeNotu?: string | null;
}): Promise<{
  ok: boolean;
  revizyon_no: number;
  misafir_durum: string;
  ozet: string;
}> {
  const { data, error } = await izlemeliRpc(
    'veriServisi',
    'kart_duzelt_ve_tekrar_onaya_sun',
    () =>
      supabase.rpc('kart_duzelt_ve_tekrar_onaya_sun', {
        p_kart_id: params.kartId,
        p_baslik: params.baslik,
        p_aciklama: params.aciklama?.trim() || null,
        p_tutar: params.tutar ?? null,
        p_vade_tarihi: params.vadeTarihi ?? null,
        p_duzeltme_notu: params.duzeltmeNotu?.trim() || null,
      })
  );

  if (error) {
    console.warn(
      '[veriServisi] kart_duzelt_ve_tekrar_onaya_sun hatası:',
      error.message
    );
    throw new Error(error.message);
  }

  return data as {
    ok: boolean;
    revizyon_no: number;
    misafir_durum: string;
    ozet: string;
  };
}

export async function panelAyarlariGuncelleRpc(params: {
  panelId: string;
  ad: string;
  finansKatmaniAktif: boolean;
  aktifArketipler: string[];
  etiketBasligi?: string | null;
}): Promise<void> {
  const { error } = await supabase.rpc('panel_ayarlari_guncelle', {
    p_panel_id: params.panelId,
    p_ad: params.ad.trim(),
    p_finans_katmani_aktif: params.finansKatmaniAktif,
    p_aktif_arketipler: params.aktifArketipler,
    p_etiket_basligi: params.etiketBasligi?.trim() || null,
  });

  if (error) {
    console.warn('[veriServisi] panel_ayarlari_guncelle hatası:', error.message);
    throw new Error(error.message);
  }
}

export async function panelUyeRolGuncelleRpc(params: {
  panelId: string;
  hedefKullaniciId: string;
  yeniRol: AtanabilirPanelRolu;
  ozelYetkiler?: OzelYetkilerHaritasi | null;
}): Promise<void> {
  const { error } = await supabase.rpc('panel_uye_rol_guncelle', {
    p_panel_id: params.panelId,
    p_hedef_kullanici_id: params.hedefKullaniciId,
    p_yeni_rol: params.yeniRol,
    p_ozel_yetkiler: params.ozelYetkiler ?? null,
  });

  if (error) {
    console.warn('[veriServisi] panel_uye_rol_guncelle hatası:', error.message);
    throw new Error(error.message);
  }
}

export async function panelUyedenCikarRpc(params: {
  panelId: string;
  hedefKullaniciId: string;
}): Promise<void> {
  const { error } = await supabase.rpc('panel_uyeden_cikar', {
    p_panel_id: params.panelId,
    p_hedef_kullanici_id: params.hedefKullaniciId,
  });

  if (error) {
    console.warn('[veriServisi] panel_uyeden_cikar hatası:', error.message);
    throw new Error(error.message);
  }
}

export async function kopruKartiAktarRpc(params: {
  kaynakKartId: string;
  hedefPanelId: string;
  not?: string | null;
}): Promise<{ kart_id: string; hedef_kullanici_id: string }> {
  const { data, error } = await supabase.rpc('kopru_karti_aktar', {
    p_kaynak_kart_id: params.kaynakKartId,
    p_hedef_panel_id: params.hedefPanelId,
    p_not: params.not?.trim() || null,
  });

  if (error) {
    console.warn('[veriServisi] kopru_karti_aktar hatası:', error.message);
    throw new Error(error.message);
  }

  const satir = Array.isArray(data) ? data[0] : data;
  return satir as { kart_id: string; hedef_kullanici_id: string };
}

export async function cemberdenPaneleDavetEtRpc(params: {
  panelId: string;
  hedefAuthUserId: string;
  rol?: AtanabilirPanelRolu;
  sapkaEtiketi?: string | null;
}): Promise<{
  talep_id: string;
  hedef_kullanici_id: string;
  panel_adi: string;
}> {
  const { data, error } = await supabase.rpc('cemberden_panele_davet_et', {
    p_panel_id: params.panelId,
    p_hedef_auth_user_id: params.hedefAuthUserId,
    p_rol: params.rol ?? 'katilimci',
    p_sapka_etiketi: params.sapkaEtiketi?.trim() || null,
  });

  if (error) {
    console.warn('[veriServisi] cemberden_panele_davet_et hatası:', error.message);
    throw new Error(error.message);
  }

  const satir = Array.isArray(data) ? data[0] : data;
  return satir as {
    talep_id: string;
    hedef_kullanici_id: string;
    panel_adi: string;
  };
}

export async function gelenPanelDavetlerimiGetirRpc(): Promise<
  GelenPanelDaveti[]
> {
  const { data, error } = await supabase.rpc('gelen_panel_davetlerimi_getir');

  if (error) {
    console.warn(
      '[veriServisi] gelen_panel_davetlerimi_getir hatası:',
      error.message
    );
    throw new Error(error.message);
  }

  return Array.isArray(data) ? (data as GelenPanelDaveti[]) : [];
}

export async function panelDavetineYanitVerRpc(params: {
  talepId: string;
  karar: 'kabul' | 'red';
}): Promise<{
  panel_adi: string;
}> {
  const { data, error } = await supabase.rpc('panel_davetine_yanit_ver', {
    p_talep_id: params.talepId,
    p_karar: params.karar,
  });

  if (error) {
    console.warn('[veriServisi] panel_davetine_yanit_ver hatası:', error.message);
    throw new Error(error.message);
  }

  if (typeof data === 'string') {
    return { panel_adi: data };
  }
  const satir = Array.isArray(data) ? data[0] : data;
  return {
    panel_adi:
      typeof satir === 'string'
        ? satir
        : (satir as { panel_adi?: string } | null)?.panel_adi ?? 'Panel',
  };
}

export async function kartSonrakiTakipGuncelle(
  kartId: string,
  tarih: string | null,
  not?: string | null,
  durum?: 'yok' | 'planlandi' | 'hatirlatildi' | 'yeni_kart_acildi'
): Promise<void> {
  const { error } = await supabase.rpc('kart_sonraki_takip_guncelle', {
    p_kart_id: kartId,
    p_tarih: tarih,
    p_not: not?.trim() || null,
    p_durum: durum ?? null,
  });
  if (error) {
    console.warn('[veriServisi] kart_sonraki_takip_guncelle hatası:', error.message);
    throw new Error(error.message);
  }
}

export async function kartHatirlatmaErtele(
  kartId: string,
  hatirlatmaTarihi: string | null
): Promise<void> {
  const { error } = await supabase.rpc('kart_hatirlatma_ertele', {
    p_kart_id: kartId,
    p_hatirlatma_tarihi: hatirlatmaTarihi,
  });
  if (error) {
    console.warn('[veriServisi] kart_hatirlatma_ertele hatası:', error.message);
    throw new Error(error.message);
  }
}

export async function kartSablonlarimiGetir(
  kapsam: 'bireysel' | 'kurumsal',
  panelId?: string | null
): Promise<KartSablonu[]> {
  const { data, error } = await supabase.rpc('kart_sablonlarimi_getir', {
    p_kapsam: kapsam,
    p_panel_id: kapsam === 'kurumsal' ? panelId ?? null : null,
  });
  if (error) {
    console.warn('[veriServisi] kart_sablonlarimi_getir hatası:', error.message);
    return [];
  }
  return Array.isArray(data) ? (data as KartSablonu[]) : [];
}

export async function kartSablonuKaydet(girdi: {
  kapsam: 'bireysel' | 'kurumsal';
  panelId?: string | null;
  ad: string;
  arketip: ArketipTipi;
  altTur?: string | null;
  varsayilanBaslik?: string | null;
  varsayilanNot?: string | null;
  varsayilanAdimlar?: string[];
  varsayilanOzelAlanlar?: Record<string, any>;
  gorselZorunlu?: boolean;
  varsayilanTakipGun?: number | null;
}): Promise<KartSablonu> {
  const { data, error } = await supabase.rpc('kart_sablonu_kaydet', {
    p_kapsam: girdi.kapsam,
    p_panel_id: girdi.kapsam === 'kurumsal' ? girdi.panelId ?? null : null,
    p_ad: girdi.ad.trim(),
    p_arketip: girdi.arketip,
    p_alt_tur: girdi.altTur ?? null,
    p_varsayilan_baslik: girdi.varsayilanBaslik ?? null,
    p_varsayilan_not: girdi.varsayilanNot ?? null,
    p_varsayilan_adimlar: girdi.varsayilanAdimlar ?? [],
    p_varsayilan_ozel_alanlar: girdi.varsayilanOzelAlanlar ?? {},
    p_gorsel_zorunlu: Boolean(girdi.gorselZorunlu),
    p_varsayilan_takip_gun: girdi.varsayilanTakipGun ?? null,
  });
  if (error) {
    console.warn('[veriServisi] kart_sablonu_kaydet hatası:', error.message);
    throw new Error(error.message);
  }
  return data as KartSablonu;
}

export async function kartSablonuSil(sablonId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('kart_sablonu_sil', {
    p_sablon_id: sablonId,
  });
  if (error) {
    console.warn('[veriServisi] kart_sablonu_sil hatası:', error.message);
    throw new Error(error.message);
  }
  return Boolean(data);
}
