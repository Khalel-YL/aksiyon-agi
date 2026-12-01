import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { supabase } from './src/supabase';

type SekmeAdi = 'gelenler' | 'paneller' | 'gecmis';
type SapkaKodu = 'ev_aile' | 'is_mesai' | 'gunluk_hayat';
type SapkaFiltresi = 'hepsi' | SapkaKodu;
type KartYonFiltresi = 'tumu' | 'bana_gelenler' | 'gonderdiklerim';
type BagTipi = 'ortak_havuz' | 'yildiz_panel';
type KartKalibi =
  | 'bilgi_duyuru'
  | 'gorev_havuz'
  | 'onay_mutabakat'
  | 'tahsilat_odeme'
  | 'karar_katilim';
type KartDurumu =
  | 'taslak'
  | 'iletilen'
  | 'goruldu'
  | 'islemde'
  | 'teyit_bekliyor'
  | 'ihtilafli'
  | 'gecersiz_kilindi'
  | 'tamamlandi'
  | 'arsivlendi';

interface KullaniciKaydi {
  id: string;
  auth_user_id: string;
  telefon_e164: string;
  ad_soyad: string;
}

interface PanelGorunumu {
  id: string;
  panel_kodu: string;
  ad: string;
  bag_tipi: BagTipi;
  rol: string;
  sapka_etiketi: string;
}

interface PanelUyesi {
  kullanici_id: string;
  ad_soyad: string;
  rol: string;
  ben_mi: boolean;
}

interface OrtakPanelKisisi {
  kullanici_id: string;
  ad_soyad: string;
}

interface KartKaydi {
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
  olusturulma_tarihi: string;
}

interface HareketKaydi {
  id: string;
  kart_id: string;
  yapan_kullanici_id: string | null;
  aksiyon_etiketi: string;
  aciklama_notu: string | null;
  karsi_onay_durumu: string;
  olusturulma_tarihi: string;
}

const KALIP_SECENEKLERI: {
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

const SAPKA_SECENEKLERI: { deger: SapkaKodu; etiket: string; onEk: string }[] = [
  { deger: 'ev_aile', etiket: 'Ev / Aile', onEk: 'EV' },
  { deger: 'is_mesai', etiket: 'İş / Mesai', onEk: 'IS' },
  { deger: 'gunluk_hayat', etiket: 'Günlük Hayat', onEk: 'GN' },
];

const BAG_TIPI_ETIKETLERI: Record<BagTipi, string> = {
  ortak_havuz: 'Ortak Havuz',
  yildiz_panel: 'Yıldız Panel',
};

const SAPKA_ETIKETLERI: Record<string, string> = {
  ev_aile: 'Ev / Aile',
  is_mesai: 'İş / Mesai',
  gunluk_hayat: 'Günlük Hayat',
};

const UST_BOSLUK =
  Platform.OS === 'android' ? (StatusBar.currentHeight ?? 32) + 8 : 52;

const telefonToDevEmail = (tel: string) => {
  const rakamlar = tel.replace(/\D/g, '');
  return `aksiyon.${rakamlar || '905000000000'}@gmail.com`;
};

const rastgelePanelKodu = (sapka: SapkaKodu) => {
  const onEk = SAPKA_SECENEKLERI.find((s) => s.deger === sapka)?.onEk ?? 'PN';
  const sayi = Math.floor(1000 + Math.random() * 9000);
  return `${onEk}-${sayi}`;
};

const saatBicimle = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
};

const kalipBilgisi = (kalip: KartKalibi) =>
  KALIP_SECENEKLERI.find((k) => k.deger === kalip) ?? KALIP_SECENEKLERI[0];

export default function App() {
  const [telefon, setTelefon] = useState('+905000000000');
  const [adSoyad, setAdSoyad] = useState('İbrahim Halil');
  const [girisKodu, setGirisKodu] = useState('123456');

  const [yukleniyor, setYukleniyor] = useState(false);
  const [yenileniyor, setYenileniyor] = useState(false);
  const [islemdekiKartId, setIslemdekiKartId] = useState<string | null>(null);
  const [durumNotu, setDurumNotu] = useState(
    'Canlı Supabase bağlantısı hazır. Giriş yaptığında veriler doğrudan PostgreSQL veritabanına yazılacak.'
  );

  const [kullanici, setKullanici] = useState<KullaniciKaydi | null>(null);
  const [paneller, setPaneller] = useState<PanelGorunumu[]>([]);
  const [kartlar, setKartlar] = useState<KartKaydi[]>([]);
  const [hareketler, setHareketler] = useState<HareketKaydi[]>([]);
  const [kullaniciAdlari, setKullaniciAdlari] = useState<Record<string, string>>({});

  const [aktifSekme, setAktifSekme] = useState<SekmeAdi>('gelenler');
  const [sapkaFiltresi, setSapkaFiltresi] = useState<SapkaFiltresi>('hepsi');
  const [kartYonFiltresi, setKartYonFiltresi] = useState<KartYonFiltresi>('tumu');
  const [seciliPanelFiltresi, setSeciliPanelFiltresi] = useState<string | null>(null);

  // Yeni Kart Modalı
  const [yeniKartAcikMi, setYeniKartAcikMi] = useState(false);
  const [yeniKalip, setYeniKalip] = useState<KartKalibi>('bilgi_duyuru');
  const [yeniPanelId, setYeniPanelId] = useState<string>('');
  const [panelUyeleri, setPanelUyeleri] = useState<PanelUyesi[]>([]);
  const [hedefKullaniciId, setHedefKullaniciId] = useState<string>('');
  const [uyelerYukleniyor, setUyelerYukleniyor] = useState(false);
  const [yeniBaslik, setYeniBaslik] = useState('');
  const [yeniOzet, setYeniOzet] = useState('');
  const [yeniTutar, setYeniTutar] = useState('');
  const [formHatasi, setFormHatasi] = useState('');

  // Yeni Panel Modalı
  const [yeniPanelModalAcik, setYeniPanelModalAcik] = useState(false);
  const [yeniPanelAdi, setYeniPanelAdi] = useState('');
  const [yeniPanelSapka, setYeniPanelSapka] = useState<SapkaKodu>('ev_aile');
  const [yeniPanelBagTipi, setYeniPanelBagTipi] = useState<BagTipi>('ortak_havuz');
  const [panelFormHatasi, setPanelFormHatasi] = useState('');

  // Kod ile Katıl Modalı
  const [katilModalAcik, setKatilModalAcik] = useState(false);
  const [katilKodu, setKatilKodu] = useState('');
  const [katilSapka, setKatilSapka] = useState<SapkaKodu>('gunluk_hayat');
  const [katilHatasi, setKatilHatasi] = useState('');

  const verileriYukle = useCallback(async (aktifKullanici: KullaniciKaydi) => {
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

      panelListesi = olusanPaneller;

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
    } else {
      const panelIdleri = uyelikler.map((u) => u.panel_id);
      const { data: panelSatirlari, error: pHata } = await supabase
        .from('paneller')
        .select('id, panel_kodu, ad, bag_tipi')
        .in('id', panelIdleri)
        .eq('aktif_mi', true)
        .order('olusturulma_tarihi', { ascending: false });

      if (pHata) {
        throw new Error('Paneller okunamadı: ' + pHata.message);
      }

      panelListesi = (panelSatirlari ?? []).map((p) => {
        const u = uyelikler.find((item) => item.panel_id === p.id);
        return {
          id: p.id,
          panel_kodu: p.panel_kodu,
          ad: p.ad,
          bag_tipi: (p.bag_tipi as BagTipi) ?? 'ortak_havuz',
          rol: u?.rol ?? 'katilimci',
          sapka_etiketi: u?.sapka_etiketi ?? 'gunluk_hayat',
        };
      });
    }

    setPaneller(panelListesi);
    setYeniPanelId((onceki) =>
      panelListesi.some((p) => p.id === onceki)
        ? onceki
        : panelListesi[0]?.id ?? ''
    );
    setSeciliPanelFiltresi((onceki) =>
      onceki && panelListesi.some((p) => p.id === onceki) ? onceki : null
    );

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
    setKullaniciAdlari(adHaritasi);

    const { data: kartVerisi, error: kartHata } = await supabase
      .from('kartlar')
      .select(
        'id, panel_id, gonderen_kullanici_id, hedef_kullanici_id, kalip, durum, baslik, aciklama, tutar, para_birimi, olusturulma_tarihi'
      )
      .order('olusturulma_tarihi', { ascending: false });

    if (kartHata) {
      throw new Error('Kartlar okunamadı: ' + kartHata.message);
    }
    setKartlar((kartVerisi ?? []) as KartKaydi[]);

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
    setHareketler((hareketVerisi ?? []) as HareketKaydi[]);
  }, []);

  const profiliHazirlaVeYukle = useCallback(
    async (authUserId: string, tel: string, ad: string) => {
      const { data: mevcut, error: okumaHata } = await supabase
        .from('kullanicilar')
        .select('id, auth_user_id, telefon_e164, ad_soyad')
        .eq('auth_user_id', authUserId)
        .maybeSingle();

      if (okumaHata) {
        throw new Error('Kullanıcı kaydı kontrol edilemedi: ' + okumaHata.message);
      }

      let aktifKullanici = mevcut as KullaniciKaydi | null;

      if (!aktifKullanici) {
        const { data: yeniKayit, error: kayitHata } = await supabase
          .from('kullanicilar')
          .insert({
            auth_user_id: authUserId,
            telefon_e164: tel.trim(),
            ad_soyad: ad.trim() || 'Kullanıcı',
            aktif_mi: true,
          })
          .select('id, auth_user_id, telefon_e164, ad_soyad')
          .single();

        if (kayitHata || !yeniKayit) {
          throw new Error('Profil oluşturulamadı: ' + (kayitHata?.message ?? ''));
        }
        aktifKullanici = yeniKayit as KullaniciKaydi;
      }

      setKullanici(aktifKullanici);
      await verileriYukle(aktifKullanici);
    },
    [verileriYukle]
  );

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const sessionUser = data.session?.user;
      if (!sessionUser) return;
      try {
        setYukleniyor(true);
        await profiliHazirlaVeYukle(sessionUser.id, telefon, adSoyad);
      } catch (e: any) {
        setDurumNotu('Oturum yüklenemedi: ' + (e?.message ?? String(e)));
      } finally {
        setYukleniyor(false);
      }
    });
  }, []);

  const canliGirisYap = async () => {
    const temizTel = telefon.trim();
    const temizKod = girisKodu.trim();
    if (!temizTel) {
      setDurumNotu('Lütfen telefon numaranı gir.');
      return;
    }
    if (temizKod.length < 6) {
      setDurumNotu('Giriş kodu en az 6 karakter olmalı (örnek: 123456).');
      return;
    }

    setYukleniyor(true);
    setDurumNotu('Supabase kimliği doğrulanıyor...');

    try {
      const devEmail = telefonToDevEmail(temizTel);

      let { data: girisData, error: girisHata } = await supabase.auth.signInWithPassword({
        email: devEmail,
        password: temizKod,
      });

      if (girisHata) {
        const { data: kayitData, error: kayitHata } = await supabase.auth.signUp({
          email: devEmail,
          password: temizKod,
        });

        if (kayitHata) {
          throw new Error(kayitHata.message);
        }

        if (!kayitData.session || !kayitData.user) {
          setDurumNotu(
            'Hesap oluştu ama oturum açılmadı. Supabase panelinden kullanıcıyı onaylayıp tekrar dene.'
          );
          setYukleniyor(false);
          return;
        }

        girisData = { user: kayitData.user, session: kayitData.session };
      }

      if (!girisData.user) {
        throw new Error('Kullanıcı oturumu alınamadı.');
      }

      await profiliHazirlaVeYukle(girisData.user.id, temizTel, adSoyad);
      setDurumNotu('Canlı Supabase bağlantısı aktif.');
    } catch (e: any) {
      setDurumNotu('Bağlantı hatası: ' + (e?.message ?? String(e)));
    } finally {
      setYukleniyor(false);
    }
  };

  const cikisYap = async () => {
    await supabase.auth.signOut();
    setKullanici(null);
    setPaneller([]);
    setKartlar([]);
    setHareketler([]);
    setKullaniciAdlari({});
    setYeniPanelId('');
    setPanelUyeleri([]);
    setHedefKullaniciId('');
    setSeciliPanelFiltresi(null);
    setSapkaFiltresi('hepsi');
    setKartYonFiltresi('tumu');
    setFormHatasi('');
    setPanelFormHatasi('');
    setKatilHatasi('');
    setYeniKartAcikMi(false);
    setYeniPanelModalAcik(false);
    setKatilModalAcik(false);
    setDurumNotu('Oturum kapatıldı.');
  };

  const yenile = async () => {
    if (!kullanici) return;
    setYenileniyor(true);
    try {
      await verileriYukle(kullanici);
    } catch (e: any) {
      setDurumNotu('Yenileme hatası: ' + (e?.message ?? String(e)));
    } finally {
      setYenileniyor(false);
    }
  };

  const karsiTarafOnayiBekleniyorMu = (kart: KartKaydi): boolean => {
    if (!kullanici) return false;
    if (kart.durum !== 'teyit_bekliyor') return false;
    if (
      !kart.gonderen_kullanici_id ||
      !kart.hedef_kullanici_id ||
      kart.gonderen_kullanici_id === kart.hedef_kullanici_id
    ) {
      return false;
    }
    const sonTeyitHareketi = hareketler.find(
      (h) => h.kart_id === kart.id && h.aksiyon_etiketi === 'teyit_istendi'
    );
    return sonTeyitHareketi?.yapan_kullanici_id === kullanici.id;
  };

  const kartIslemYap = async (kart: KartKaydi) => {
    if (!kullanici || kart.durum === 'tamamlandi') return;
    if (karsiTarafOnayiBekleniyorMu(kart)) {
      setDurumNotu('Bu kartta karşı tarafın onayı bekleniyor.');
      return;
    }
    setIslemdekiKartId(kart.id);

    try {
      const bilgi = kalipBilgisi(kart.kalip);
      const teyitAdiminaAl = bilgi.kritikMi && kart.durum !== 'teyit_bekliyor';
      const yeniDurum: KartDurumu = teyitAdiminaAl ? 'teyit_bekliyor' : 'tamamlandi';

      const { error: guncelleHata } = await supabase
        .from('kartlar')
        .update({
          durum: yeniDurum,
          kapanis_tarihi: yeniDurum === 'tamamlandi' ? new Date().toISOString() : null,
          guncellenme_tarihi: new Date().toISOString(),
        })
        .eq('id', kart.id);

      if (guncelleHata) throw new Error(guncelleHata.message);

      const { error: hareketHata } = await supabase.from('kayit_hareketleri').insert({
        kart_id: kart.id,
        yapan_kullanici_id: kullanici.id,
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
        onaylayan_kullanici_id:
          !teyitAdiminaAl && bilgi.kritikMi ? kullanici.id : null,
        onay_tarihi:
          !teyitAdiminaAl && bilgi.kritikMi ? new Date().toISOString() : null,
      });

      if (hareketHata) throw new Error(hareketHata.message);

      await verileriYukle(kullanici);
    } catch (e: any) {
      setDurumNotu('İşlem hatası: ' + (e?.message ?? String(e)));
    } finally {
      setIslemdekiKartId(null);
    }
  };

  const duzeltmeKaydiAc = async (kart: KartKaydi) => {
    if (!kullanici) return;
    setIslemdekiKartId(kart.id);

    try {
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
        yapan_kullanici_id: kullanici.id,
        kanal: 'mobil',
        aksiyon_etiketi: 'duzeltme_kaydi',
        aciklama_notu: `Düzeltme kaydı açıldı: ${kart.baslik}`,
        onay_gerektirir_mi: false,
        karsi_onay_durumu: 'gerekmiyor',
      });

      if (hareketHata) throw new Error(hareketHata.message);

      await verileriYukle(kullanici);
    } catch (e: any) {
      setDurumNotu('Düzeltme hatası: ' + (e?.message ?? String(e)));
    } finally {
      setIslemdekiKartId(null);
    }
  };

  const seciliYeniPanelId = paneller.some((p) => p.id === yeniPanelId)
    ? yeniPanelId
    : paneller[0]?.id ?? '';

  const yeniKartModaliniAc = () => {
    const gecerliPanelId = paneller.some((p) => p.id === yeniPanelId)
      ? yeniPanelId
      : paneller[0]?.id ?? '';
    setYeniPanelId(gecerliPanelId);
    setFormHatasi('');
    setYeniKartAcikMi(true);
  };

  const yeniKartOlustur = async () => {
    if (!kullanici) return;
    if (!yeniBaslik.trim()) {
      setFormHatasi('Kart başlığı boş bırakılamaz.');
      return;
    }
    const hedefPanelId = seciliYeniPanelId;
    if (!hedefPanelId) {
      setFormHatasi('Önce bir panel bulunmalı.');
      return;
    }

    const sayisalTutar =
      yeniKalip === 'tahsilat_odeme' && yeniTutar.trim()
        ? Number(yeniTutar.replace(',', '.'))
        : null;

    const seciliHedefKullaniciId = hedefKullaniciId || kullanici.id;

    setYukleniyor(true);
    try {
      const { data: olusanKart, error: ekleHata } = await supabase
        .from('kartlar')
        .insert({
          panel_id: hedefPanelId,
          gonderen_kullanici_id: kullanici.id,
          hedef_kullanici_id: seciliHedefKullaniciId,
          kalip: yeniKalip,
          durum: 'iletilen',
          bildirim_kademesi: 'standart',
          baslik: yeniBaslik.trim(),
          aciklama: yeniOzet.trim() || null,
          tutar: Number.isFinite(sayisalTutar) ? sayisalTutar : null,
          para_birimi: 'TRY',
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
        yapan_kullanici_id: kullanici.id,
        kanal: 'mobil',
        aksiyon_etiketi: 'kart_olusturuldu',
        aciklama_notu: `Yeni kart yayınlandı: ${olusanKart.baslik}`,
        onay_gerektirir_mi: false,
        karsi_onay_durumu: 'gerekmiyor',
      });

      setYeniBaslik('');
      setYeniOzet('');
      setYeniTutar('');
      setFormHatasi('');
      setYeniKartAcikMi(false);
      setAktifSekme('gelenler');

      await verileriYukle(kullanici);
    } catch (e: any) {
      setFormHatasi('Veritabanı hatası: ' + (e?.message ?? String(e)));
    } finally {
      setYukleniyor(false);
    }
  };

  const yeniPanelOlustur = async () => {
    if (!kullanici) return;
    if (!yeniPanelAdi.trim()) {
      setPanelFormHatasi('Panel adı boş bırakılamaz.');
      return;
    }

    setYukleniyor(true);
    try {
      const kod = rastgelePanelKodu(yeniPanelSapka);

      const { data: olusanPanel, error: pHata } = await supabase
        .from('paneller')
        .insert({
          panel_kodu: kod,
          ad: yeniPanelAdi.trim(),
          bag_tipi: yeniPanelBagTipi,
          gorunurluk: 'kapali',
          dogrulanmis_mi: false,
          aktif_mi: true,
          olusturan_kullanici_id: kullanici.id,
        })
        .select('id, panel_kodu, ad')
        .single();

      if (pHata || !olusanPanel) {
        throw new Error(pHata?.message ?? 'Panel oluşturulamadı');
      }

      const { error: uHata } = await supabase.from('panel_uyelikleri').insert({
        panel_id: olusanPanel.id,
        kullanici_id: kullanici.id,
        rol: 'sahip',
        sapka_etiketi: yeniPanelSapka,
        telefon_maskeli_mi: false,
        talep_yetkisi_acik_mi: true,
        sessize_alindi_mi: false,
        engellendi_mi: false,
      });

      if (uHata) {
        throw new Error(uHata.message);
      }

      setYeniPanelAdi('');
      setPanelFormHatasi('');
      setYeniPanelModalAcik(false);
      setYeniPanelId(olusanPanel.id);
      setDurumNotu(`"${olusanPanel.ad}" paneli açıldı. Davet kodu: ${olusanPanel.panel_kodu}`);

      await verileriYukle(kullanici);
    } catch (e: any) {
      setPanelFormHatasi('Panel hatası: ' + (e?.message ?? String(e)));
    } finally {
      setYukleniyor(false);
    }
  };

  const kodaGoreKatil = async () => {
    if (!kullanici) return;
    const temizKod = katilKodu.trim().toUpperCase();
    if (!temizKod) {
      setKatilHatasi('Lütfen panel kodunu gir (örnek: EV-4821).');
      return;
    }

    setYukleniyor(true);
    try {
      const { data, error } = await supabase.rpc('koda_gore_panele_katil', {
        p_panel_kodu: temizKod,
        p_sapka_etiketi: katilSapka,
      });

      if (error) {
        throw new Error(error.message);
      }

      const katilan = Array.isArray(data) ? data[0] : data;
      setKatilKodu('');
      setKatilHatasi('');
      setKatilModalAcik(false);
      setDurumNotu(
        `"${katilan?.panel_adi ?? temizKod}" paneline başarıyla katıldın.`
      );

      await verileriYukle(kullanici);
    } catch (e: any) {
      setKatilHatasi(e?.message ?? 'Panele katılınamadı.');
    } finally {
      setYukleniyor(false);
    }
  };

  const panelKoduPaylas = async (panel: PanelGorunumu) => {
    try {
      await Share.share({
        message: `Aksiyon Ağı "${panel.ad}" paneline katıl!\nPanel Kodu: ${panel.panel_kodu}`,
      });
    } catch {
      setDurumNotu(`Panel Kodu: ${panel.panel_kodu}`);
    }
  };

  useEffect(() => {
    if (!yeniKartAcikMi || !seciliYeniPanelId || !kullanici) return;

    let iptalEdildi = false;
    setUyelerYukleniyor(true);

    const uyeleriGetir = async () => {
      try {
        const { data, error } = await supabase.rpc('panel_uyelerini_getir', {
          p_panel_id: seciliYeniPanelId,
        });
        if (iptalEdildi) return;

        if (error) {
          const yedekKendim: PanelUyesi[] = [
            {
              kullanici_id: kullanici.id,
              ad_soyad: kullanici.ad_soyad,
              rol: 'uye',
              ben_mi: true,
            },
          ];
          setPanelUyeleri(yedekKendim);
          setHedefKullaniciId(kullanici.id);
          setFormHatasi('Panel üyeleri alınamadı: ' + error.message);
          return;
        }

        const hamListe = (Array.isArray(data) ? data : []) as PanelUyesi[];
        const liste: PanelUyesi[] =
          hamListe.length > 0
            ? hamListe
            : [
                {
                  kullanici_id: kullanici.id,
                  ad_soyad: kullanici.ad_soyad,
                  rol: 'uye',
                  ben_mi: true,
                },
              ];

        setPanelUyeleri(liste);
        const ilkBaskasi = liste.find(
          (u) => !u.ben_mi && u.kullanici_id !== kullanici.id
        );
        const kendim = liste.find(
          (u) => u.ben_mi || u.kullanici_id === kullanici.id
        );
        setHedefKullaniciId(
          ilkBaskasi?.kullanici_id ??
            kendim?.kullanici_id ??
            liste[0]?.kullanici_id ??
            kullanici.id
        );
      } finally {
        if (!iptalEdildi) {
          setUyelerYukleniyor(false);
        }
      }
    };

    uyeleriGetir();

    return () => {
      iptalEdildi = true;
    };
  }, [yeniKartAcikMi, seciliYeniPanelId, kullanici]);

  const panelAdiBul = (panelId: string) =>
    paneller.find((p) => p.id === panelId)?.ad ?? 'Panel';

  const kisiAdiBul = (kisiId: string | null) => {
    if (!kisiId) return 'Kullanıcı';
    if (kullaniciAdlari[kisiId]) return kullaniciAdlari[kisiId];
    if (kullanici && kisiId === kullanici.id) {
      return kullanici.ad_soyad || 'Kullanıcı';
    }
    return 'Kullanıcı';
  };

  const filtrelenmisKartlar = useMemo(() => {
    let liste = kartlar;
    if (seciliPanelFiltresi) {
      liste = liste.filter((k) => k.panel_id === seciliPanelFiltresi);
    }
    if (!kullanici) return liste;
    if (kartYonFiltresi === 'bana_gelenler') {
      return liste.filter((k) => k.hedef_kullanici_id === kullanici.id);
    }
    if (kartYonFiltresi === 'gonderdiklerim') {
      return liste.filter(
        (k) =>
          k.gonderen_kullanici_id === kullanici.id &&
          k.hedef_kullanici_id !== kullanici.id
      );
    }
    return liste;
  }, [kartlar, seciliPanelFiltresi, kartYonFiltresi, kullanici]);

  const filtrelenmisPaneller = useMemo(() => {
    if (sapkaFiltresi === 'hepsi') return paneller;
    return paneller.filter((p) => p.sapka_etiketi === sapkaFiltresi);
  }, [paneller, sapkaFiltresi]);

  const panelAcikKartSayisi = (panelId: string) =>
    kartlar.filter((k) => k.panel_id === panelId && k.durum !== 'tamamlandi').length;

  return (
    <View style={styles.kapsayici}>
      <StatusBar barStyle="light-content" />

      <View style={styles.ustBar}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.ustEtiket}>AKSİYON AĞI • CANLI SUPABASE</Text>
          <Text style={styles.ustBaslik} numberOfLines={1}>
            {kullanici ? `${kullanici.ad_soyad} • Tek Kimlik` : 'Tek Kimlik Giriş'}
          </Text>
        </View>

        {kullanici && (
          <View style={styles.ustAksiyonlar}>
            <TouchableOpacity
              style={styles.yeniKartButon}
              onPress={yeniKartModaliniAc}
            >
              <Text style={styles.yeniKartButonYazi}>+ Yeni Kart</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.kucukButon} onPress={cikisYap}>
              <Text style={styles.kucukButonYazi}>Çıkış</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {!kullanici ? (
        <ScrollView contentContainerStyle={styles.girisKutu}>
          <Text style={styles.girisBaslik}>Tek Telefon = Tek Kimlik</Text>
          <Text style={styles.girisAciklama}>
            Gerçek Supabase oturumu ve RLS mahremiyet kalkanı ile bağlan. SMS servisi bağlanana kadar geliştirme kodu (123456) ile devam ediyoruz.
          </Text>

          <Text style={styles.alanEtiketi}>Ad Soyad</Text>
          <TextInput
            style={styles.girdi}
            value={adSoyad}
            onChangeText={setAdSoyad}
            placeholder="Adınız Soyadınız"
            placeholderTextColor="#64748B"
          />

          <Text style={styles.alanEtiketi}>Telefon Numarası</Text>
          <TextInput
            style={styles.girdi}
            value={telefon}
            onChangeText={setTelefon}
            placeholder="+905000000000"
            placeholderTextColor="#64748B"
            keyboardType="phone-pad"
          />

          <Text style={styles.alanEtiketi}>Geliştirme Giriş Kodu (en az 6 hane)</Text>
          <TextInput
            style={styles.girdi}
            value={girisKodu}
            onChangeText={setGirisKodu}
            placeholder="123456"
            placeholderTextColor="#64748B"
            keyboardType="number-pad"
          />

          <TouchableOpacity
            style={[styles.anaButon, yukleniyor && { opacity: 0.7 }]}
            onPress={canliGirisYap}
            disabled={yukleniyor}
          >
            {yukleniyor ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.anaButonYazi}>Supabase ile Bağlan ve Başla</Text>
            )}
          </TouchableOpacity>

          <View style={styles.notKutusu}>
            <Text style={styles.notYazi}>{durumNotu}</Text>
          </View>
        </ScrollView>
      ) : (
        <>
          <View style={styles.sekmeCubugu}>
            <TouchableOpacity
              style={[styles.sekmeButon, aktifSekme === 'gelenler' && styles.aktifSekme]}
              onPress={() => setAktifSekme('gelenler')}
            >
              <Text style={styles.sekmeYazi}>Bana Gelenler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sekmeButon, aktifSekme === 'paneller' && styles.aktifSekme]}
              onPress={() => setAktifSekme('paneller')}
            >
              <Text style={styles.sekmeYazi}>Panellerim</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sekmeButon, aktifSekme === 'gecmis' && styles.aktifSekme]}
              onPress={() => setAktifSekme('gecmis')}
            >
              <Text style={styles.sekmeYazi}>Geçmiş</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.icerikKutu}
            refreshControl={
              <RefreshControl refreshing={yenileniyor} onRefresh={yenile} tintColor="#38BDF8" />
            }
          >
            {durumNotu ? (
              <View style={styles.bilgiSeridi}>
                <Text style={styles.bilgiSeridiYazi}>{durumNotu}</Text>
              </View>
            ) : null}

            {aktifSekme === 'gelenler' && (
              <>
                <Text style={styles.bolumBaslik}>
                  Canlı Aksiyon Kartları (
                  {filtrelenmisKartlar.filter((k) => k.durum !== 'tamamlandi').length} açık)
                </Text>
                {seciliPanelFiltresi ? (
                  <View style={styles.filtreSatir}>
                    <TouchableOpacity
                      style={styles.panelFiltreEtiketHap}
                      onPress={() => setSeciliPanelFiltresi(null)}
                    >
                      <Text style={styles.panelFiltreEtiketYazi}>
                        Panel: {panelAdiBul(seciliPanelFiltresi)} ✕
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
                <View style={styles.filtreSatir}>
                  {(
                    [
                      ['tumu', 'Tümü'],
                      ['bana_gelenler', 'Bana Gelenler'],
                      ['gonderdiklerim', 'Gönderdiklerim'],
                    ] as const
                  ).map(([deger, etiket]) => (
                    <TouchableOpacity
                      key={deger}
                      style={[
                        styles.filtreHap,
                        kartYonFiltresi === deger && styles.aktifFiltreHap,
                      ]}
                      onPress={() => setKartYonFiltresi(deger)}
                    >
                      <Text style={styles.filtreYazi}>{etiket}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {filtrelenmisKartlar.length === 0 ? (
                  <View style={styles.bilgiSeridi}>
                    <Text style={styles.bilgiSeridiYazi}>
                      Bu filtrede görüntülenecek aksiyon kartı bulunmuyor.
                    </Text>
                  </View>
                ) : null}
                {filtrelenmisKartlar.map((kart) => {
                  const bilgi = kalipBilgisi(kart.kalip);
                  const tamamlandi = kart.durum === 'tamamlandi';
                  const teyitBekliyor = kart.durum === 'teyit_bekliyor';
                  const karsiOnayKilidi = karsiTarafOnayiBekleniyorMu(kart);
                  const mesgul = islemdekiKartId === kart.id;
                  const banaGelenMi = kart.hedef_kullanici_id === kullanici.id;
                  const gonderdigimMi =
                    kart.gonderen_kullanici_id === kullanici.id &&
                    kart.hedef_kullanici_id !== kullanici.id;

                  return (
                    <View key={kart.id} style={styles.kart}>
                      <View style={styles.kartUst}>
                        <Text style={styles.kalipRozet}>{bilgi.etiket}</Text>
                        <View style={styles.kartUstSag}>
                          {(banaGelenMi || gonderdigimMi) && (
                            <View
                              style={[
                                styles.yonRozet,
                                banaGelenMi
                                  ? styles.banaGelenRozet
                                  : styles.gonderdigimRozet,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.yonRozetYazi,
                                  banaGelenMi
                                    ? styles.banaGelenRozetYazi
                                    : styles.gonderdigimRozetYazi,
                                ]}
                              >
                                {banaGelenMi ? 'Bana Gelen' : 'Gönderdiğim'}
                              </Text>
                            </View>
                          )}
                          <Text style={styles.panelEtiket}>
                            {panelAdiBul(kart.panel_id)}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.kartBaslik}>
                        {kart.baslik}
                        {kart.tutar ? ` — ${kart.tutar} ${kart.para_birimi}` : ''}
                      </Text>
                      <Text style={styles.kisiSatiri}>
                        Gönderen: {kisiAdiBul(kart.gonderen_kullanici_id)} • Hedef:{' '}
                        {kisiAdiBul(kart.hedef_kullanici_id)}
                      </Text>
                      {kart.aciklama ? (
                        <Text style={styles.kartOzet}>{kart.aciklama}</Text>
                      ) : null}

                      <View style={styles.aksiyonSatir}>
                        {!tamamlandi ? (
                          karsiOnayKilidi ? (
                            <View style={styles.karsiOnayBekliyorKutu}>
                              <Text style={styles.karsiOnayBekliyorYazi}>
                                Karşı tarafın onayı bekleniyor
                              </Text>
                            </View>
                          ) : (
                            <TouchableOpacity
                              style={[
                                styles.aksiyonButon,
                                teyitBekliyor && styles.teyitButon,
                                mesgul && { opacity: 0.6 },
                              ]}
                              onPress={() => kartIslemYap(kart)}
                              disabled={mesgul}
                            >
                              <Text style={styles.aksiyonButonYazi}>
                                {mesgul
                                  ? 'Kaydediliyor...'
                                  : bilgi.kritikMi && !teyitBekliyor
                                  ? 'Teyit Adımına Al'
                                  : teyitBekliyor
                                  ? 'Onayı Tamamla'
                                  : 'Tek Dokunuşla Tamamla'}
                              </Text>
                            </TouchableOpacity>
                          )
                        ) : (
                          <View style={styles.tamamSatir}>
                            <Text style={styles.tamamYazi}>Tamamlandı (DB Kayıtlı)</Text>
                            <TouchableOpacity
                              style={styles.duzeltmeButon}
                              onPress={() => duzeltmeKaydiAc(kart)}
                              disabled={mesgul}
                            >
                              <Text style={styles.duzeltmeYazi}>
                                {mesgul ? 'İşleniyor...' : 'Düzeltme Kaydı Aç'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })}
              </>
            )}

            {aktifSekme === 'paneller' && (
              <>
                <View style={styles.panelAksiyonSatir}>
                  <TouchableOpacity
                    style={[styles.panelAksiyonButon, { backgroundColor: '#2563EB' }]}
                    onPress={() => {
                      setPanelFormHatasi('');
                      setYeniPanelModalAcik(true);
                    }}
                  >
                    <Text style={styles.panelAksiyonYazi}>+ Yeni Panel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.panelAksiyonButon, { backgroundColor: '#0F766E' }]}
                    onPress={() => {
                      setKatilHatasi('');
                      setKatilModalAcik(true);
                    }}
                  >
                    <Text style={styles.panelAksiyonYazi}>Kod ile Katıl</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.bolumBaslik}>Şapka Filtresi</Text>
                <View style={styles.filtreSatir}>
                  {(
                    [
                      ['hepsi', 'Tümü'],
                      ['ev_aile', 'Ev / Aile'],
                      ['is_mesai', 'İş / Mesai'],
                      ['gunluk_hayat', 'Günlük'],
                    ] as const
                  ).map(([deger, etiket]) => (
                    <TouchableOpacity
                      key={deger}
                      style={[
                        styles.filtreHap,
                        sapkaFiltresi === deger && styles.aktifFiltreHap,
                      ]}
                      onPress={() => setSapkaFiltresi(deger)}
                    >
                      <Text style={styles.filtreYazi}>{etiket}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {filtrelenmisPaneller.map((panel) => (
                  <TouchableOpacity
                    key={panel.id}
                    style={styles.kart}
                    activeOpacity={0.85}
                    onPress={() => {
                      setSeciliPanelFiltresi(panel.id);
                      setAktifSekme('gelenler');
                    }}
                  >
                    <View style={styles.kartUst}>
                      <Text style={styles.kalipRozet}>
                        {SAPKA_ETIKETLERI[panel.sapka_etiketi] ?? panel.sapka_etiketi} •{' '}
                        {BAG_TIPI_ETIKETLERI[panel.bag_tipi] ?? panel.bag_tipi}
                      </Text>
                      <Text style={styles.panelEtiket}>
                        Açık kart: {panelAcikKartSayisi(panel.id)}
                      </Text>
                    </View>
                    <Text style={styles.kartBaslik}>{panel.ad}</Text>
                    <View style={styles.panelAltSatir}>
                      <Text style={styles.kartOzet}>
                        Kod: <Text style={styles.kodVurgu}>{panel.panel_kodu}</Text> • Rol: {panel.rol}
                      </Text>
                      <TouchableOpacity
                        style={styles.paylasButon}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          panelKoduPaylas(panel);
                        }}
                      >
                        <Text style={styles.paylasButonYazi}>Kodu Paylaş</Text>
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                ))}
              </>
            )}

            {aktifSekme === 'gecmis' && (
              <>
                <Text style={styles.bolumBaslik}>Canlı Hareket ve Düzeltme Kayıtları</Text>
                {hareketler.map((h) => (
                  <View key={h.id} style={styles.kart}>
                    <View style={styles.kartUst}>
                      <Text style={styles.kalipRozet}>
                        {h.aksiyon_etiketi.toUpperCase()}
                      </Text>
                      <Text style={styles.panelEtiket}>
                        {saatBicimle(h.olusturulma_tarihi)}
                      </Text>
                    </View>
                    <Text style={styles.kartBaslik}>
                      {h.aciklama_notu || h.aksiyon_etiketi}
                    </Text>
                    <Text style={styles.kartOzet}>
                      Karşı onay durumu: {h.karsi_onay_durumu}
                    </Text>
                  </View>
                ))}
              </>
            )}
          </ScrollView>
        </>
      )}

      {/* Yeni Aksiyon Kartı Modalı */}
      <Modal
        visible={yeniKartAcikMi}
        animationType="slide"
        transparent
        onRequestClose={() => setYeniKartAcikMi(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalArkaPlan}
        >
          <View style={styles.modalKutu}>
            <View style={styles.modalUst}>
              <Text style={styles.modalBaslik}>Yeni Canlı Aksiyon Kartı</Text>
              <TouchableOpacity onPress={() => setYeniKartAcikMi(false)}>
                <Text style={styles.modalKapat}>Kapat</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.alanEtiketi}>1. Kart Kalıbı Seç</Text>
              <View style={styles.filtreSatir}>
                {KALIP_SECENEKLERI.map((secenek) => (
                  <TouchableOpacity
                    key={secenek.deger}
                    style={[
                      styles.filtreHap,
                      yeniKalip === secenek.deger && styles.aktifFiltreHap,
                    ]}
                    onPress={() => setYeniKalip(secenek.deger)}
                  >
                    <Text style={styles.filtreYazi}>{secenek.etiket}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>2. Panel Seç</Text>
              <View style={styles.filtreSatir}>
                {paneller.map((panel) => (
                  <TouchableOpacity
                    key={panel.id}
                    style={[
                      styles.filtreHap,
                      seciliYeniPanelId === panel.id && styles.aktifFiltreHap,
                    ]}
                    onPress={() => {
                      setFormHatasi('');
                      setYeniPanelId(panel.id);
                    }}
                  >
                    <Text style={styles.filtreYazi}>{panel.ad}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>Hedef Kişi Seç</Text>
              {uyelerYukleniyor ? (
                <View style={styles.uyeYuklemeSatir}>
                  <ActivityIndicator size="small" color="#38BDF8" />
                  <Text style={styles.panelEtiket}>Panel üyeleri yükleniyor...</Text>
                </View>
              ) : (
                <View style={styles.filtreSatir}>
                  {panelUyeleri.map((uye) => {
                    const seciliMi =
                      (hedefKullaniciId || kullanici?.id) === uye.kullanici_id;
                    return (
                      <TouchableOpacity
                        key={uye.kullanici_id}
                        style={[
                          styles.filtreHap,
                          seciliMi && styles.aktifFiltreHap,
                        ]}
                        onPress={() => setHedefKullaniciId(uye.kullanici_id)}
                      >
                        <Text style={styles.filtreYazi}>
                          {uye.ad_soyad || 'Üye'}
                          {uye.ben_mi ? ' (Ben)' : ''}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>3. Kart Başlığı</Text>
              <TextInput
                style={styles.girdi}
                value={yeniBaslik}
                onChangeText={(metin) => {
                  setYeniBaslik(metin);
                  if (formHatasi) setFormHatasi('');
                }}
                placeholder="Örn: Aralık aidat ödemesi"
                placeholderTextColor="#64748B"
              />

              {yeniKalip === 'tahsilat_odeme' && (
                <>
                  <Text style={styles.alanEtiketi}>Tutar (TRY - İsteğe Bağlı)</Text>
                  <TextInput
                    style={styles.girdi}
                    value={yeniTutar}
                    onChangeText={setYeniTutar}
                    placeholder="Örn: 1500"
                    placeholderTextColor="#64748B"
                    keyboardType="numeric"
                  />
                </>
              )}

              <Text style={styles.alanEtiketi}>4. Kısa Açıklama (İsteğe Bağlı)</Text>
              <TextInput
                style={[styles.girdi, { minHeight: 74, textAlignVertical: 'top' }]}
                value={yeniOzet}
                onChangeText={setYeniOzet}
                placeholder="Sohbet açmadan net aksiyon detayını yaz..."
                placeholderTextColor="#64748B"
                multiline
              />

              {formHatasi ? <Text style={styles.hataYazi}>{formHatasi}</Text> : null}

              <TouchableOpacity
                style={[styles.anaButon, yukleniyor && { opacity: 0.7 }]}
                onPress={yeniKartOlustur}
                disabled={yukleniyor}
              >
                <Text style={styles.anaButonYazi}>
                  {yukleniyor ? 'Veritabanına Yazılıyor...' : 'Kartı Supabase’e Kaydet'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Yeni Panel Oluşturma Modalı */}
      <Modal
        visible={yeniPanelModalAcik}
        animationType="slide"
        transparent
        onRequestClose={() => setYeniPanelModalAcik(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalArkaPlan}
        >
          <View style={styles.modalKutu}>
            <View style={styles.modalUst}>
              <Text style={styles.modalBaslik}>Yeni Panel Oluştur</Text>
              <TouchableOpacity onPress={() => setYeniPanelModalAcik(false)}>
                <Text style={styles.modalKapat}>Kapat</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.alanEtiketi}>1. Panel Adı</Text>
              <TextInput
                style={styles.girdi}
                value={yeniPanelAdi}
                onChangeText={(m) => {
                  setYeniPanelAdi(m);
                  if (panelFormHatasi) setPanelFormHatasi('');
                }}
                placeholder="Örn: Apartman Yönetimi veya Aile Planı"
                placeholderTextColor="#64748B"
              />

              <Text style={styles.alanEtiketi}>2. Hangi Şapkada Görünsün?</Text>
              <View style={styles.filtreSatir}>
                {SAPKA_SECENEKLERI.map((s) => (
                  <TouchableOpacity
                    key={s.deger}
                    style={[
                      styles.filtreHap,
                      yeniPanelSapka === s.deger && styles.aktifFiltreHap,
                    ]}
                    onPress={() => setYeniPanelSapka(s.deger)}
                  >
                    <Text style={styles.filtreYazi}>{s.etiket}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>3. Panel Bağ Tipi</Text>
              <View style={styles.filtreSatir}>
                {(
                  [
                    ['ortak_havuz', 'Ortak Havuz (Ekip / Aile)'],
                    ['yildiz_panel', 'Yıldız Panel (Yönetici – Üye)'],
                  ] as const
                ).map(([deger, etiket]) => (
                  <TouchableOpacity
                    key={deger}
                    style={[
                      styles.filtreHap,
                      yeniPanelBagTipi === deger && styles.aktifFiltreHap,
                    ]}
                    onPress={() => setYeniPanelBagTipi(deger)}
                  >
                    <Text style={styles.filtreYazi}>{etiket}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {panelFormHatasi ? <Text style={styles.hataYazi}>{panelFormHatasi}</Text> : null}

              <TouchableOpacity
                style={[styles.anaButon, yukleniyor && { opacity: 0.7 }]}
                onPress={yeniPanelOlustur}
                disabled={yukleniyor}
              >
                <Text style={styles.anaButonYazi}>
                  {yukleniyor ? 'Panel Açılıyor...' : 'Paneli Oluştur ve Kod Üret'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Kod ile Panele Katıl Modalı */}
      <Modal
        visible={katilModalAcik}
        animationType="slide"
        transparent
        onRequestClose={() => setKatilModalAcik(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalArkaPlan}
        >
          <View style={styles.modalKutu}>
            <View style={styles.modalUst}>
              <Text style={styles.modalBaslik}>Kod ile Panele Katıl</Text>
              <TouchableOpacity onPress={() => setKatilModalAcik(false)}>
                <Text style={styles.modalKapat}>Kapat</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.alanEtiketi}>1. Panel Davet Kodu</Text>
              <TextInput
                style={styles.girdi}
                value={katilKodu}
                onChangeText={(m) => {
                  setKatilKodu(m.toUpperCase());
                  if (katilHatasi) setKatilHatasi('');
                }}
                placeholder="Örn: EV-4821"
                placeholderTextColor="#64748B"
                autoCapitalize="characters"
              />

              <Text style={styles.alanEtiketi}>2. Kendi Şapkanı Seç</Text>
              <View style={styles.filtreSatir}>
                {SAPKA_SECENEKLERI.map((s) => (
                  <TouchableOpacity
                    key={s.deger}
                    style={[
                      styles.filtreHap,
                      katilSapka === s.deger && styles.aktifFiltreHap,
                    ]}
                    onPress={() => setKatilSapka(s.deger)}
                  >
                    <Text style={styles.filtreYazi}>{s.etiket}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {katilHatasi ? <Text style={styles.hataYazi}>{katilHatasi}</Text> : null}

              <TouchableOpacity
                style={[styles.anaButon, { backgroundColor: '#0F766E' }, yukleniyor && { opacity: 0.7 }]}
                onPress={kodaGoreKatil}
                disabled={yukleniyor}
              >
                <Text style={styles.anaButonYazi}>
                  {yukleniyor ? 'Katılınıyor...' : 'Panele Katıl'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  kapsayici: {
    flex: 1,
    backgroundColor: '#0F172A',
    paddingTop: UST_BOSLUK,
  },
  ustBar: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ustEtiket: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  ustBaslik: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '800',
    marginTop: 2,
  },
  ustAksiyonlar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  yeniKartButon: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 8,
  },
  yeniKartButonYazi: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  kucukButon: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  kucukButonYazi: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  girisKutu: {
    padding: 20,
  },
  girisBaslik: {
    color: '#F8FAFC',
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 8,
  },
  girisAciklama: {
    color: '#94A3B8',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
  },
  alanEtiketi: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  girdi: {
    backgroundColor: '#1E293B',
    color: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    padding: 13,
    fontSize: 15,
    marginBottom: 14,
  },
  anaButon: {
    backgroundColor: '#2563EB',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  anaButonYazi: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  notKutusu: {
    marginTop: 18,
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  notYazi: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 19,
  },
  bilgiSeridi: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  bilgiSeridiYazi: {
    color: '#94A3B8',
    fontSize: 12,
  },
  sekmeCubugu: {
    flexDirection: 'row',
    padding: 10,
    gap: 8,
    backgroundColor: '#0F172A',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  sekmeButon: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    alignItems: 'center',
  },
  aktifSekme: {
    backgroundColor: '#2563EB',
  },
  sekmeYazi: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  icerikKutu: {
    padding: 16,
    paddingBottom: 36,
    gap: 12,
  },
  bolumBaslik: {
    color: '#E2E8F0',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  panelAksiyonSatir: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 4,
  },
  panelAksiyonButon: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  panelAksiyonYazi: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  panelAltSatir: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  kodVurgu: {
    color: '#F8FAFC',
    fontWeight: '700',
  },
  paylasButon: {
    backgroundColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
  },
  paylasButonYazi: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '600',
  },
  kart: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  kartUst: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  kartUstSag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  yonRozet: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  banaGelenRozet: {
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  gonderdigimRozet: {
    backgroundColor: 'rgba(148, 163, 184, 0.12)',
    borderColor: '#475569',
  },
  yonRozetYazi: {
    fontSize: 10,
    fontWeight: '700',
  },
  banaGelenRozetYazi: {
    color: '#38BDF8',
  },
  gonderdigimRozetYazi: {
    color: '#CBD5E1',
  },
  uyeYuklemeSatir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    marginBottom: 6,
  },
  kalipRozet: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
  },
  panelEtiket: {
    color: '#94A3B8',
    fontSize: 11,
  },
  kartBaslik: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
  kisiSatiri: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '500',
  },
  kartOzet: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 18,
  },
  aksiyonSatir: {
    marginTop: 8,
  },
  aksiyonButon: {
    backgroundColor: '#2563EB',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  teyitButon: {
    backgroundColor: '#D97706',
  },
  karsiOnayBekliyorKutu: {
    backgroundColor: 'rgba(217, 119, 6, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  karsiOnayBekliyorYazi: {
    color: '#FBBF24',
    fontSize: 13,
    fontWeight: '700',
  },
  panelFiltreEtiketHap: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(37, 99, 235, 0.2)',
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  panelFiltreEtiketYazi: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  aksiyonButonYazi: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  tamamSatir: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tamamYazi: {
    color: '#4ADE80',
    fontSize: 13,
    fontWeight: '700',
  },
  duzeltmeButon: {
    backgroundColor: '#334155',
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 7,
  },
  duzeltmeYazi: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '600',
  },
  filtreSatir: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  filtreHap: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  aktifFiltreHap: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  filtreYazi: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '600',
  },
  modalArkaPlan: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    justifyContent: 'flex-end',
  },
  modalKutu: {
    backgroundColor: '#0F172A',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: '#334155',
    padding: 20,
    maxHeight: '88%',
  },
  modalUst: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalBaslik: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '800',
  },
  modalKapat: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '600',
  },
  hataYazi: {
    color: '#F87171',
    fontSize: 13,
    marginBottom: 10,
  },
});