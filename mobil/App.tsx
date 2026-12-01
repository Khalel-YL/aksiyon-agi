import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Share, StatusBar, Text, TouchableOpacity, View } from 'react-native';
import { GecmisSekmesi } from './src/components/GecmisSekmesi';
import { GirisEkrani } from './src/components/GirisEkrani';
import { KartlarSekmesi } from './src/components/KartlarSekmesi';
import { KodaGoreKatilModali, PaneleKatilGirdisi } from './src/components/KodaGoreKatilModali';
import { PanellerSekmesi } from './src/components/PanellerSekmesi';
import { PanelUyeleriModali } from './src/components/PanelUyeleriModali';
import { YeniKartGirdisi, YeniKartModali } from './src/components/YeniKartModali';
import { YeniPanelGirdisi, YeniPanelModali } from './src/components/YeniPanelModali';
import {
  kartDurumuIlerlet, kartDuzeltmeAc, kodaGoreKatilRpc, kullaniciProfiliGetirVeyaOlustur,
  kullaniciVerileriniGetir, telefonIleGirisVeyaKayit, yeniKartEkle, yeniPanelEkle,
} from './src/services/veriServisi';
import { styles } from './src/styles';
import { supabase } from './src/supabase';
import { HareketKaydi, KartKaydi, KartYonFiltresi, KullaniciKaydi, PanelGorunumu, SapkaFiltresi, SekmeAdi } from './src/types';
import { karsiTarafOnayiBekleniyorMu, telefonToDevEmail } from './src/utils/helpers';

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
  const [panelEtiketleri, setPanelEtiketleri] = useState<Record<string, string>>({});

  const [aktifSekme, setAktifSekme] = useState<SekmeAdi>('gelenler');
  const [sapkaFiltresi, setSapkaFiltresi] = useState<SapkaFiltresi>('hepsi');
  const [kartYonFiltresi, setKartYonFiltresi] = useState<KartYonFiltresi>('tumu');
  const [seciliPanelFiltresi, setSeciliPanelFiltresi] = useState<string | null>(null);

  const [yeniPanelId, setYeniPanelId] = useState<string>('');
  const [yeniKartAcikMi, setYeniKartAcikMi] = useState(false);
  const [yeniPanelModalAcik, setYeniPanelModalAcik] = useState(false);
  const [katilModalAcik, setKatilModalAcik] = useState(false);
  const [uyelerModaliPaneli, setUyelerModaliPaneli] = useState<PanelGorunumu | null>(null);

  const verileriYukle = useCallback(async (aktifKullanici: KullaniciKaydi) => {
    const {
      panelListesi,
      adHaritasi,
      panelEtiketHaritasi,
      kartListesi,
      hareketListesi,
    } = await kullaniciVerileriniGetir(aktifKullanici);

    setPaneller(panelListesi);
    setYeniPanelId((onceki) =>
      panelListesi.some((p) => p.id === onceki) ? onceki : panelListesi[0]?.id ?? ''
    );
    setSeciliPanelFiltresi((onceki) =>
      onceki && panelListesi.some((p) => p.id === onceki) ? onceki : null
    );
    setKullaniciAdlari(adHaritasi);
    setPanelEtiketleri(panelEtiketHaritasi);
    setKartlar(kartListesi);
    setHareketler(hareketListesi);
  }, []);

  const profiliHazirlaVeYukle = useCallback(
    async (authUserId: string, tel: string, ad: string) => {
      const aktifKullanici = await kullaniciProfiliGetirVeyaOlustur(authUserId, tel, ad);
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
    if (!temizTel) return setDurumNotu('Lütfen telefon numaranı gir.');
    if (temizKod.length < 6) {
      return setDurumNotu('Giriş kodu en az 6 karakter olmalı (örnek: 123456).');
    }

    setYukleniyor(true);
    setDurumNotu('Supabase kimliği doğrulanıyor...');
    try {
      const sonuc = await telefonIleGirisVeyaKayit(telefonToDevEmail(temizTel), temizKod);
      if (sonuc.onayBekliyor || !sonuc.user) {
        setDurumNotu(
          'Hesap oluştu ama oturum açılmadı. Supabase panelinden kullanıcıyı onaylayıp tekrar dene.'
        );
        return;
      }
      await profiliHazirlaVeYukle(sonuc.user.id, temizTel, adSoyad);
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
    setPanelEtiketleri({});
    setYeniPanelId('');
    setSeciliPanelFiltresi(null);
    setSapkaFiltresi('hepsi');
    setKartYonFiltresi('tumu');
    setYeniKartAcikMi(false);
    setYeniPanelModalAcik(false);
    setKatilModalAcik(false);
    setUyelerModaliPaneli(null);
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

  const kartIslemYap = async (kart: KartKaydi) => {
    if (!kullanici || kart.durum === 'tamamlandi') return;
    if (karsiTarafOnayiBekleniyorMu(kart, kullanici.id, hareketler)) {
      return setDurumNotu('Bu kartta karşı tarafın onayı bekleniyor.');
    }
    setIslemdekiKartId(kart.id);
    try {
      await kartDurumuIlerlet(kart, kullanici.id);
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
      await kartDuzeltmeAc(kart, kullanici.id);
      await verileriYukle(kullanici);
    } catch (e: any) {
      setDurumNotu('Düzeltme hatası: ' + (e?.message ?? String(e)));
    } finally {
      setIslemdekiKartId(null);
    }
  };

  const yeniKartKaydet = async (girdi: YeniKartGirdisi) => {
    if (!kullanici) return;
    setYukleniyor(true);
    try {
      await yeniKartEkle(girdi, kullanici.id);
      setYeniKartAcikMi(false);
      setAktifSekme('gelenler');
      await verileriYukle(kullanici);
    } finally {
      setYukleniyor(false);
    }
  };

  const yeniPanelKaydet = async (girdi: YeniPanelGirdisi) => {
    if (!kullanici) return;
    setYukleniyor(true);
    try {
      const olusanPanel = await yeniPanelEkle(girdi, kullanici.id);
      setYeniPanelModalAcik(false);
      setYeniPanelId(olusanPanel.id);
      setDurumNotu(`"${olusanPanel.ad}" paneli açıldı. Davet kodu: ${olusanPanel.panel_kodu}`);
      await verileriYukle(kullanici);
    } finally {
      setYukleniyor(false);
    }
  };

  const kodaGorePaneleKatil = async (girdi: PaneleKatilGirdisi) => {
    if (!kullanici) return;
    setYukleniyor(true);
    try {
      const panelAdi = await kodaGoreKatilRpc(girdi);
      setKatilModalAcik(false);
      setDurumNotu(`"${panelAdi}" paneline başarıyla katıldın.`);
      await verileriYukle(kullanici);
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

  const yeniKartModaliniAc = () => {
    setYeniPanelId((onceki) =>
      paneller.some((p) => p.id === onceki) ? onceki : paneller[0]?.id ?? ''
    );
    setYeniKartAcikMi(true);
  };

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
            <TouchableOpacity style={styles.yeniKartButon} onPress={yeniKartModaliniAc}>
              <Text style={styles.yeniKartButonYazi}>+ Yeni Kart</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.kucukButon} onPress={cikisYap}>
              <Text style={styles.kucukButonYazi}>Çıkış</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {!kullanici ? (
        <GirisEkrani
          adSoyad={adSoyad}
          setAdSoyad={setAdSoyad}
          telefon={telefon}
          setTelefon={setTelefon}
          girisKodu={girisKodu}
          setGirisKodu={setGirisKodu}
          yukleniyor={yukleniyor}
          durumNotu={durumNotu}
          onGirisYap={canliGirisYap}
        />
      ) : (
        <>
          <View style={styles.sekmeCubugu}>
            {([
              ['gelenler', 'Bana Gelenler'],
              ['paneller', 'Panellerim'],
              ['gecmis', 'Geçmiş'],
            ] as const).map(([sekme, etiket]) => (
              <TouchableOpacity
                key={sekme}
                style={[styles.sekmeButon, aktifSekme === sekme && styles.aktifSekme]}
                onPress={() => setAktifSekme(sekme)}
              >
                <Text style={styles.sekmeYazi}>{etiket}</Text>
              </TouchableOpacity>
            ))}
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
              <KartlarSekmesi
                kullanici={kullanici}
                kartlar={kartlar}
                paneller={paneller}
                hareketler={hareketler}
                kullaniciAdlari={kullaniciAdlari}
                panelEtiketleri={panelEtiketleri}
                kartYonFiltresi={kartYonFiltresi}
                setKartYonFiltresi={setKartYonFiltresi}
                seciliPanelFiltresi={seciliPanelFiltresi}
                setSeciliPanelFiltresi={setSeciliPanelFiltresi}
                islemdekiKartId={islemdekiKartId}
                onKartIslemYap={kartIslemYap}
                onDuzeltmeKaydiAc={duzeltmeKaydiAc}
              />
            )}

            {aktifSekme === 'paneller' && (
              <PanellerSekmesi
                paneller={paneller}
                kartlar={kartlar}
                sapkaFiltresi={sapkaFiltresi}
                setSapkaFiltresi={setSapkaFiltresi}
                onYeniPanelAc={() => setYeniPanelModalAcik(true)}
                onKodIleKatilAc={() => setKatilModalAcik(true)}
                onPanelSec={(panelId) => {
                  setSeciliPanelFiltresi(panelId);
                  setAktifSekme('gelenler');
                }}
                onPanelUyeleriAc={(panel) => setUyelerModaliPaneli(panel)}
                onPanelKoduPaylas={panelKoduPaylas}
              />
            )}

            {aktifSekme === 'gecmis' && <GecmisSekmesi hareketler={hareketler} />}
          </ScrollView>
        </>
      )}

      <YeniKartModali
        acikMi={yeniKartAcikMi} kullanici={kullanici} paneller={paneller}
        panelEtiketleri={panelEtiketleri}
        yeniPanelId={yeniPanelId} setYeniPanelId={setYeniPanelId} yukleniyor={yukleniyor}
        onKapat={() => setYeniKartAcikMi(false)} onKaydet={yeniKartKaydet}
      />
      <YeniPanelModali
        acikMi={yeniPanelModalAcik} kullaniciId={kullanici?.id} yukleniyor={yukleniyor}
        onKapat={() => setYeniPanelModalAcik(false)} onOlustur={yeniPanelKaydet}
      />
      <KodaGoreKatilModali
        acikMi={katilModalAcik} kullaniciId={kullanici?.id} yukleniyor={yukleniyor}
        onKapat={() => setKatilModalAcik(false)} onKatil={kodaGorePaneleKatil}
      />
      <PanelUyeleriModali
        panel={uyelerModaliPaneli}
        panelEtiketleri={panelEtiketleri}
        onKapat={() => setUyelerModaliPaneli(null)}
      />
    </View>
  );
}
