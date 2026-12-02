import { PaneleKatilGirdisi } from '../components/KodaGoreKatilModali';
import { YeniKartGirdisi } from '../components/YeniKartModali';
import { YeniPanelGirdisi } from '../components/YeniPanelModali';
import { supabase } from '../supabase';
import {
  BagTipi,
  DavetOnizleme,
  GorulebilirPanelEtiketi,
  HareketKaydi,
  HazirKartEki,
  KartDurumu,
  KartEkiKaydi,
  KartKaydi,
  KullaniciKaydi,
  OrtakPanelKisisi,
  PanelDaveti,
  PanelGorunumu,
  PanelKodOnizleme,
  PanelUyesi,
  SapkaKodu,
  TopluTahsilatOzeti,
} from '../types';
import {
  birimEtiketiTemizle,
  ibanTemizle,
  kalipBilgisi,
  rastgelePanelKodu,
} from '../utils/helpers';

async function baslangicPanelleriniHazirla(
  aktifKullanici: KullaniciKaydi
): Promise<PanelGorunumu[]> {
  const ek = Date.now().toString().slice(-4);
  const baslangicPaneller: {
    ad: string;
    kod: string;
    sapka: SapkaKodu;
    bag: BagTipi;
  }[] = [
    { ad: 'Aile & Ev Ortak', kod: `EV-${ek}`, sapka: 'ev_aile', bag: 'ortak_havuz' },
    { ad: 'Saha & Operasyon', kod: `IS-${ek}`, sapka: 'is_mesai', bag: 'yildiz_panel' },
    { ad: 'Hafta Sonu Buluşma', kod: `GN-${ek}`, sapka: 'gunluk_hayat', bag: 'ortak_havuz' },
  ];

  const olusanPaneller: PanelGorunumu[] = [];

  for (const p of baslangicPaneller) {
    const { data: yeniPanel, error: pHata } = await supabase
      .from('paneller')
      .insert({
        panel_kodu: p.kod,
        ad: p.ad,
        bag_tipi: p.bag,
        gorunurluk: 'kapali',
        dogrulanmis_mi: false,
        aktif_mi: true,
        olusturan_kullanici_id: aktifKullanici.id,
      })
      .select('id, panel_kodu, ad, bag_tipi')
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

    olusanPaneller.push({
      id: yeniPanel.id,
      panel_kodu: yeniPanel.panel_kodu,
      ad: yeniPanel.ad,
      bag_tipi: yeniPanel.bag_tipi as BagTipi,
      rol: 'sahip',
      sapka_etiketi: p.sapka,
    });
  }

  if (olusanPaneller[0] && olusanPaneller[1]) {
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
          baslik: 'Canlı Veritabanı Bağlandı!',
          aciklama: 'Bu kart doğrudan Supabase PostgreSQL veritabanından geliyor.',
          para_birimi: 'TRY',
          suresi_dolunca_kilitle: false,
          kismi_islem_acik_mi: false,
          anonim_mi: false,
          fiziksel_kod_zorunlu_mi: false,
        },
        {
          panel_id: olusanPaneller[1].id,
          gonderen_kullanici_id: aktifKullanici.id,
          hedef_kullanici_id: aktifKullanici.id,
          kalip: 'tahsilat_odeme',
          durum: 'iletilen',
          bildirim_kademesi: 'standart',
          baslik: 'Ortak aidat / ödeme teyidi',
          aciklama: 'Kritik kart: önce teyit adımına alınır, sonra onaylanır.',
          tutar: 1250,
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

export async function telefonIleGirisVeyaKayit(devEmail: string, sifre: string) {
  let { data: girisData, error: girisHata } = await supabase.auth.signInWithPassword({
    email: devEmail,
    password: sifre,
  });

  if (girisHata) {
    const { data: kayitData, error: kayitHata } = await supabase.auth.signUp({
      email: devEmail,
      password: sifre,
    });
    if (kayitHata) throw new Error(kayitHata.message);
    if (!kayitData.session || !kayitData.user) {
      return { user: null, onayBekliyor: true };
    }
    girisData = { user: kayitData.user, session: kayitData.session };
  }

  if (!girisData.user) throw new Error('Kullanıcı oturumu alınamadı.');
  return { user: girisData.user, onayBekliyor: false };
}

export async function kullaniciProfiliGetirVeyaOlustur(
  authUserId: string,
  tel: string,
  ad: string
): Promise<KullaniciKaydi> {
  const { data: mevcut, error: okumaHata } = await supabase
    .from('kullanicilar')
    .select(
      'id, auth_user_id, telefon_e164, ad_soyad, sessiz_saat_aktif, sessiz_baslangic, sessiz_bitis, hafta_sonu_sessiz'
    )
    .eq('auth_user_id', authUserId)
    .maybeSingle();

  if (okumaHata) {
    throw new Error('Kullanıcı kaydı kontrol edilemedi: ' + okumaHata.message);
  }
  if (mevcut) return mevcut as KullaniciKaydi;

  const { data: yeniKayit, error: kayitHata } = await supabase
    .from('kullanicilar')
    .insert({
      auth_user_id: authUserId,
      telefon_e164: tel.trim(),
      ad_soyad: ad.trim() || 'Kullanıcı',
      aktif_mi: true,
    })
    .select(
      'id, auth_user_id, telefon_e164, ad_soyad, sessiz_saat_aktif, sessiz_baslangic, sessiz_bitis, hafta_sonu_sessiz'
    )
    .single();

  if (kayitHata || !yeniKayit) {
    throw new Error('Profil oluşturulamadı: ' + (kayitHata?.message ?? ''));
  }
  return yeniKayit as KullaniciKaydi;
}

export async function kullaniciVerileriniGetir(aktifKullanici: KullaniciKaydi) {
  const { data: uyelikler, error: uyelikHata } = await supabase
    .from('panel_uyelikleri')
    .select('panel_id, rol, sapka_etiketi')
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
        'id, panel_kodu, ad, bag_tipi, etiket_basligi, varsayilan_iban, varsayilan_alici_adi, varsayilan_banka_adi, sessiz_saat_aktif, sessiz_baslangic, sessiz_bitis'
      )
      .in('id', panelIdleri)
      .eq('aktif_mi', true)
      .order('olusturulma_tarihi', { ascending: false });

    if (pHata) throw new Error('Paneller okunamadı: ' + pHata.message);

    panelListesi = (panelSatirlari ?? []).map((p) => {
      const u = uyelikler.find((item) => item.panel_id === p.id);
      return {
        id: p.id,
        panel_kodu: p.panel_kodu,
        ad: p.ad,
        bag_tipi: (p.bag_tipi as BagTipi) ?? 'ortak_havuz',
        etiket_basligi: p.etiket_basligi ?? null,
        varsayilan_iban: p.varsayilan_iban ?? null,
        varsayilan_alici_adi: p.varsayilan_alici_adi ?? null,
        varsayilan_banka_adi: p.varsayilan_banka_adi ?? null,
        sessiz_saat_aktif: Boolean(p.sessiz_saat_aktif),
        sessiz_baslangic: p.sessiz_baslangic ?? '22:00',
        sessiz_bitis: p.sessiz_bitis ?? '08:00',
        rol: u?.rol ?? 'katilimci',
        sapka_etiketi: u?.sapka_etiketi ?? '',
      };
    });
  }

  const { data: kisilerVerisi, error: kisilerHata } = await supabase.rpc(
    'ortak_panel_kisilerini_getir'
  );
  const adHaritasi: Record<string, string> = {
    [aktifKullanici.id]: aktifKullanici.ad_soyad,
  };
  if (!kisilerHata && Array.isArray(kisilerVerisi)) {
    for (const kisi of kisilerVerisi as OrtakPanelKisisi[]) {
      if (kisi?.kullanici_id && kisi?.ad_soyad) {
        adHaritasi[kisi.kullanici_id] = kisi.ad_soyad;
      }
    }
  }

  const panelEtiketHaritasi: Record<string, string> = {};
  for (const p of panelListesi) {
    const kendiEtiketim = birimEtiketiTemizle(p.sapka_etiketi);
    if (kendiEtiketim) {
      panelEtiketHaritasi[`${p.id}:${aktifKullanici.id}`] = kendiEtiketim;
    }
  }

  const { data: etiketlerVerisi, error: etiketlerHata } = await supabase.rpc(
    'gorulebilir_panel_etiketleri'
  );
  if (!etiketlerHata && Array.isArray(etiketlerVerisi)) {
    for (const satir of etiketlerVerisi as GorulebilirPanelEtiketi[]) {
      if (satir?.panel_id && satir?.kullanici_id) {
        const hamEtiket = satir.sapka_etiketi ?? satir.etiket ?? null;
        const temiz = birimEtiketiTemizle(hamEtiket);
        if (temiz) {
          panelEtiketHaritasi[`${satir.panel_id}:${satir.kullanici_id}`] = temiz;
        }
        if (satir.ad_soyad && !adHaritasi[satir.kullanici_id]) {
          adHaritasi[satir.kullanici_id] = satir.ad_soyad;
        }
      }
    }
  }

  const { data: kartVerisi, error: kartHata } = await supabase
    .from('kartlar')
    .select(
      'id, panel_id, gonderen_kullanici_id, hedef_kullanici_id, kalip, durum, baslik, aciklama, tutar, para_birimi, iban, alici_adi, banka_adi, vade_tarihi, odeme_aciklamasi, toplu_dagitim_id, acil_mi, olusturulma_tarihi'
    )
    .order('olusturulma_tarihi', { ascending: false });

  if (kartHata) throw new Error('Kartlar okunamadı: ' + kartHata.message);

  const { data: hareketVerisi, error: hareketHata } = await supabase
    .from('kayit_hareketleri')
    .select(
      'id, kart_id, yapan_kullanici_id, aksiyon_etiketi, aciklama_notu, karsi_onay_durumu, olusturulma_tarihi'
    )
    .order('olusturulma_tarihi', { ascending: false })
    .limit(100);

  if (hareketHata) {
    throw new Error('Hareket geçmişi okunamadı: ' + hareketHata.message);
  }

  return {
    panelListesi,
    adHaritasi,
    panelEtiketHaritasi,
    kartListesi: (kartVerisi ?? []) as KartKaydi[],
    hareketListesi: (hareketVerisi ?? []) as HareketKaydi[],
  };
}

export async function kartDurumuIlerlet(kart: KartKaydi, kullaniciId: string) {
  const bilgi = kalipBilgisi(kart.kalip);
  const teyitAdiminaAl = bilgi.kritikMi && kart.durum !== 'teyit_bekliyor';
  const yeniDurum: KartDurumu = teyitAdiminaAl ? 'teyit_bekliyor' : 'tamamlandi';
  const simdi = new Date().toISOString();

  const { error: guncelleHata } = await supabase
    .from('kartlar')
    .update({
      durum: yeniDurum,
      kapanis_tarihi: yeniDurum === 'tamamlandi' ? simdi : null,
      guncellenme_tarihi: simdi,
    })
    .eq('id', kart.id);
  if (guncelleHata) throw new Error(guncelleHata.message);

  const { error: hareketHata } = await supabase.from('kayit_hareketleri').insert({
    kart_id: kart.id,
    yapan_kullanici_id: kullaniciId,
    kanal: 'mobil',
    aksiyon_etiketi: teyitAdiminaAl ? 'teyit_istendi' : 'tamamlandi',
    aciklama_notu: teyitAdiminaAl
      ? `${kart.baslik} için teyit adımı başlatıldı.`
      : `${kart.baslik} tamamlandı.`,
    onay_gerektirir_mi: bilgi.kritikMi,
    karsi_onay_durumu: teyitAdiminaAl
      ? 'bekliyor'
      : bilgi.kritikMi
      ? 'onaylandi'
      : 'gerekmiyor',
    onaylayan_kullanici_id: !teyitAdiminaAl && bilgi.kritikMi ? kullaniciId : null,
    onay_tarihi: !teyitAdiminaAl && bilgi.kritikMi ? simdi : null,
  });
  if (hareketHata) throw new Error(hareketHata.message);
  return teyitAdiminaAl ? ('teyit_istendi' as const) : ('tamamlandi' as const);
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

export async function yeniKartEkle(girdi: YeniKartGirdisi, kullaniciId: string) {
  const temizIban = ibanTemizle(girdi.iban) || null;
  const { data: olusanKart, error: ekleHata } = await supabase
    .from('kartlar')
    .insert({
      panel_id: girdi.panelId,
      gonderen_kullanici_id: kullaniciId,
      hedef_kullanici_id: girdi.hedefKullaniciId,
      kalip: girdi.kalip,
      durum: 'iletilen',
      bildirim_kademesi: 'standart',
      acil_mi: Boolean(girdi.acilMi),
      baslik: girdi.baslik,
      aciklama: girdi.aciklama,
      tutar: girdi.tutar,
      para_birimi: 'TRY',
      iban: girdi.kalip === 'tahsilat_odeme' ? temizIban : null,
      alici_adi:
        girdi.kalip === 'tahsilat_odeme' ? girdi.aliciAdi?.trim() || null : null,
      banka_adi:
        girdi.kalip === 'tahsilat_odeme' ? girdi.bankaAdi?.trim() || null : null,
      vade_tarihi:
        girdi.kalip === 'tahsilat_odeme' ? girdi.vadeTarihi || null : null,
      odeme_aciklamasi:
        girdi.kalip === 'tahsilat_odeme'
          ? girdi.odemeAciklamasi?.trim() || girdi.baslik
          : null,
      suresi_dolunca_kilitle: false,
      kismi_islem_acik_mi: false,
      anonim_mi: false,
      fiziksel_kod_zorunlu_mi: false,
    })
    .select('id, baslik')
    .single();
  if (ekleHata || !olusanKart) {
    throw new Error(ekleHata?.message ?? 'Kart kaydedilemedi');
  }

  await supabase.from('kayit_hareketleri').insert({
    kart_id: olusanKart.id,
    yapan_kullanici_id: kullaniciId,
    kanal: 'mobil',
    aksiyon_etiketi: 'kart_olusturuldu',
    aciklama_notu: `Yeni kart yayınlandı: ${olusanKart.baslik}`,
    onay_gerektirir_mi: false,
    karsi_onay_durumu: 'gerekmiyor',
  });

  return olusanKart.id as string;
}

export async function yeniPanelEkle(girdi: YeniPanelGirdisi, kullaniciId: string) {
  const kod = rastgelePanelKodu(girdi.sapka);
  const temizEtiketBasligi =
    girdi.etiketBasligi &&
    girdi.etiketBasligi.trim() &&
    girdi.etiketBasligi.trim().toLowerCase() !== 'isteğe bağlı'
      ? girdi.etiketBasligi.trim()
      : null;

  const { data: olusanPanel, error: pHata } = await supabase
    .from('paneller')
    .insert({
      panel_kodu: kod,
      ad: girdi.ad,
      bag_tipi: girdi.bagTipi,
      etiket_basligi: temizEtiketBasligi,
      gorunurluk: 'kapali',
      dogrulanmis_mi: false,
      aktif_mi: true,
      olusturan_kullanici_id: kullaniciId,
    })
    .select('id, panel_kodu, ad, bag_tipi, etiket_basligi')
    .single();
  if (pHata || !olusanPanel) {
    throw new Error(pHata?.message ?? 'Panel oluşturulamadı');
  }

  const { error: uHata } = await supabase.from('panel_uyelikleri').insert({
    panel_id: olusanPanel.id,
    kullanici_id: kullaniciId,
    rol: 'sahip',
    sapka_etiketi: girdi.sapka,
    telefon_maskeli_mi: false,
    talep_yetkisi_acik_mi: true,
    sessize_alindi_mi: false,
    engellendi_mi: false,
  });
  if (uHata) throw new Error(uHata.message);

  return olusanPanel;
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

export interface TopluTahsilatGirdisi {
  panelId: string;
  hedefKullaniciIdleri: string[];
  baslik: string;
  aciklama: string | null;
  tutar: number;
  paraBirimi?: string;
  iban?: string | null;
  aliciAdi?: string | null;
  bankaAdi?: string | null;
  vadeTarihi?: string | null;
  acilMi?: boolean;
}

export async function topluTahsilatKartiOlusturRpc(
  girdi: TopluTahsilatGirdisi
): Promise<{ olusturulanAdet: number; topluDagitimId: string }> {
  const { data, error } = await supabase.rpc('toplu_tahsilat_karti_olustur', {
    p_panel_id: girdi.panelId,
    p_hedef_kullanici_idleri: girdi.hedefKullaniciIdleri,
    p_baslik: girdi.baslik,
    p_aciklama: girdi.aciklama,
    p_tutar: girdi.tutar,
    p_para_birimi: girdi.paraBirimi ?? 'TRY',
    p_iban: ibanTemizle(girdi.iban) || null,
    p_alici_adi: girdi.aliciAdi?.trim() || null,
    p_banka_adi: girdi.bankaAdi?.trim() || null,
    p_vade_tarihi: girdi.vadeTarihi || null,
    p_acil_mi: Boolean(girdi.acilMi),
  });
  if (error) throw new Error(error.message);
  const satir = Array.isArray(data) ? data[0] : data;
  return {
    olusturulanAdet: Number(satir?.olusturulan_adet ?? 0),
    topluDagitimId: String(satir?.toplu_dagitim_id ?? ''),
  };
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
  const { error: yuklemeHatasi } = await supabase.storage
    .from(KART_EKLERI_BUCKET)
    .upload(dosyaYolu, ek.bytes, {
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
    await supabase.storage.from(KART_EKLERI_BUCKET).remove([dosyaYolu]).catch(() => {});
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
      const { data: urlVerisi } = await supabase.storage
        .from(KART_EKLERI_BUCKET)
        .createSignedUrl(kayit.dosya_yolu, 600);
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
      .catch(() => {});
  }
}
