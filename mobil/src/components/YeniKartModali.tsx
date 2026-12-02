import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  TopluTahsilatGirdisi,
  panelUyeleriniGetirRpc,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { KALIP_GORSELLERI, Tema } from '../theme';
import {
  HazirKartEki,
  KALIP_SECENEKLERI,
  KartKalibi,
  KullaniciKaydi,
  PanelGorunumu,
  PanelUyesi,
} from '../types';
import {
  HazirlananGorsel,
  kameraVeyaGaleridenGorselSec,
} from '../utils/kvkkGorsel';
import { KvkkGorselModali } from './KvkkGorselModali';
import {
  birimEtiketiTemizle,
  ibanBicimle,
  ibanTemizle,
  panelKisiEtiketiBul,
  panelYoneticiMi,
  trIbanGecerliMi,
  vadeHizliTarihUret,
} from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

export interface YeniKartGirdisi {
  panelId: string;
  hedefKullaniciId: string;
  kalip: KartKalibi;
  baslik: string;
  aciklama: string | null;
  tutar: number | null;
  iban?: string | null;
  aliciAdi?: string | null;
  bankaAdi?: string | null;
  vadeTarihi?: string | null;
  odemeAciklamasi?: string | null;
  acilMi?: boolean;
  hazirEkler?: HazirKartEki[];
}

interface YeniKartModaliProps {
  acikMi: boolean;
  kullanici: KullaniciKaydi | null;
  paneller: PanelGorunumu[];
  panelEtiketleri: Record<string, string>;
  yeniPanelId: string;
  setYeniPanelId: (panelId: string) => void;
  yukleniyor: boolean;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
  onKaydet: (girdi: YeniKartGirdisi) => Promise<void>;
  onTopluTahsilatOlustur?: (
    girdi: TopluTahsilatGirdisi
  ) => Promise<{ olusturulanAdet: number; topluDagitimId: string }>;
}

export function YeniKartModali({
  acikMi,
  kullanici,
  paneller,
  panelEtiketleri,
  yeniPanelId,
  setYeniPanelId,
  yukleniyor,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onKaydet,
  onTopluTahsilatOlustur,
}: YeniKartModaliProps) {
  const [yeniKalip, setYeniKalip] = useState<KartKalibi>('bilgi_duyuru');
  const [panelUyeleri, setPanelUyeleri] = useState<PanelUyesi[]>([]);
  const [hedefKullaniciId, setHedefKullaniciId] = useState<string>('');
  const [topluMod, setTopluMod] = useState(false);
  const [seciliTopluUyeler, setSeciliTopluUyeler] = useState<string[]>([]);
  const [uyelerYukleniyor, setUyelerYukleniyor] = useState(false);
  const [yeniBaslik, setYeniBaslik] = useState('');
  const [yeniOzet, setYeniOzet] = useState('');
  const [yeniTutar, setYeniTutar] = useState('');
  const [vadeTarihi, setVadeTarihi] = useState('');
  const [iban, setIban] = useState('');
  const [aliciAdi, setAliciAdi] = useState('');
  const [bankaAdi, setBankaAdi] = useState('');
  const [acilMi, setAcilMi] = useState(false);
  const [ekSeceneklerAcik, setEkSeceneklerAcik] = useState(false);
  const [ibanAlaniAcik, setIbanAlaniAcik] = useState(false);
  const [hazirEkler, setHazirEkler] = useState<HazirKartEki[]>([]);
  const [duzenlenecekGorsel, setDuzenlenecekGorsel] =
    useState<HazirlananGorsel | null>(null);
  const [gorselSeciliyor, setGorselSeciliyor] = useState(false);
  const [formHatasi, setFormHatasi] = useState('');

  const seciliPanel = paneller.find((p) => p.id === yeniPanelId) ?? paneller[0];
  const seciliYeniPanelId = seciliPanel?.id ?? '';
  const yoneticiMi = panelYoneticiMi(seciliPanel?.rol);
  const yildizKatilimciMi =
    seciliPanel?.bag_tipi === 'yildiz_panel' &&
    (seciliPanel.rol === 'katilimci' || seciliPanel.rol === 'uye');

  useEffect(() => {
    setPanelUyeleri([]);
    setHedefKullaniciId('');
    setTopluMod(false);
    setSeciliTopluUyeler([]);
    setFormHatasi('');
    setYeniBaslik('');
    setYeniOzet('');
    setYeniTutar('');
    setVadeTarihi('');
    setIban('');
    setAliciAdi('');
    setBankaAdi('');
    setAcilMi(false);
    setEkSeceneklerAcik(false);
    setIbanAlaniAcik(false);
    setHazirEkler([]);
    setDuzenlenecekGorsel(null);
    setYeniKalip('bilgi_duyuru');
  }, [kullanici?.id]);

  useEffect(() => {
    if (acikMi) {
      setFormHatasi('');
    }
  }, [acikMi]);

  useEffect(() => {
    if (!yoneticiMi || yeniKalip !== 'tahsilat_odeme') {
      setTopluMod(false);
    }
  }, [yoneticiMi, yeniKalip]);

  useEffect(() => {
    if (!seciliPanel || yeniKalip !== 'tahsilat_odeme') return;
    setIban(ibanBicimle(seciliPanel.varsayilan_iban ?? ''));
    setAliciAdi(seciliPanel.varsayilan_alici_adi ?? '');
    setBankaAdi(seciliPanel.varsayilan_banka_adi ?? '');
  }, [
    seciliPanel?.id,
    seciliPanel?.varsayilan_iban,
    seciliPanel?.varsayilan_alici_adi,
    seciliPanel?.varsayilan_banka_adi,
    yeniKalip,
  ]);

  useEffect(() => {
    if (!acikMi || !seciliYeniPanelId || !kullanici) return;

    let iptalEdildi = false;
    setUyelerYukleniyor(true);

    const uyeleriGetir = async () => {
      try {
        const hamListe = await panelUyeleriniGetirRpc(seciliYeniPanelId);
        if (iptalEdildi) return;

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
        const digerUyeler = liste
          .filter((u) => !u.ben_mi && u.kullanici_id !== kullanici.id)
          .map((u) => u.kullanici_id);
        setSeciliTopluUyeler(
          digerUyeler.length > 0
            ? digerUyeler
            : liste.map((u) => u.kullanici_id)
        );
      } catch (e: any) {
        if (iptalEdildi) return;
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
        setFormHatasi('Panel üyeleri alınamadı: ' + (e?.message ?? String(e)));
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
  }, [acikMi, seciliYeniPanelId, kullanici]);

  const topluUyeSecimDegistir = (uyeId: string) => {
    setSeciliTopluUyeler((onceki) =>
      onceki.includes(uyeId)
        ? onceki.filter((id) => id !== uyeId)
        : [...onceki, uyeId]
    );
  };

  const tumunuSecVeyaTemizle = () => {
    if (seciliTopluUyeler.length === panelUyeleri.length) {
      setSeciliTopluUyeler([]);
    } else {
      setSeciliTopluUyeler(panelUyeleri.map((u) => u.kullanici_id));
    }
  };

  const formuSifirla = () => {
    setYeniBaslik('');
    setYeniOzet('');
    setYeniTutar('');
    setVadeTarihi('');
    setAcilMi(false);
    setEkSeceneklerAcik(false);
    setIbanAlaniAcik(false);
    setHazirEkler([]);
    setDuzenlenecekGorsel(null);
    setFormHatasi('');
  };

  const kvkkGorselSec = async (kaynak: 'kamera' | 'galeri') => {
    setFormHatasi('');
    setGorselSeciliyor(true);
    try {
      const secilen = await kameraVeyaGaleridenGorselSec(kaynak);
      if (secilen) {
        setDuzenlenecekGorsel(secilen);
      }
    } catch (e: any) {
      setFormHatasi(e?.message ?? 'Görsel seçilemedi.');
    } finally {
      setGorselSeciliyor(false);
    }
  };

  const formuGonder = async () => {
    if (!kullanici) return;
    if (!yeniBaslik.trim()) {
      setFormHatasi('Kart başlığı boş bırakılamaz.');
      return;
    }
    if (!seciliYeniPanelId) {
      setFormHatasi('Önce bir panel bulunmalı.');
      return;
    }

    const tahsilatMi = yeniKalip === 'tahsilat_odeme';
    const sayisalTutar =
      tahsilatMi && yeniTutar.trim()
        ? Number(yeniTutar.replace(',', '.'))
        : null;

    if (tahsilatMi) {
      if (sayisalTutar === null || !Number.isFinite(sayisalTutar) || sayisalTutar <= 0) {
        setFormHatasi('Tahsilat kartı için geçerli bir tutar giriniz.');
        return;
      }
      const temizIban = ibanTemizle(iban);
      if (temizIban && !trIbanGecerliMi(temizIban)) {
        setFormHatasi('TR IBAN 26 karakter olmalıdır (TR + 24 rakam).');
        return;
      }
      const temizVade = vadeTarihi.trim();
      if (temizVade && !/^\d{4}-\d{2}-\d{2}$/.test(temizVade)) {
        setFormHatasi('Son ödeme tarihi YYYY-AA-GG formatında olmalıdır.');
        return;
      }
    }

    if (tahsilatMi && topluMod && yoneticiMi) {
      if (seciliTopluUyeler.length === 0) {
        setFormHatasi('Toplu dağıtım için en az bir üye seçiniz.');
        return;
      }
      if (!onTopluTahsilatOlustur) {
        setFormHatasi('Toplu tahsilat servisi bağlanmadı.');
        return;
      }
      try {
        await onTopluTahsilatOlustur({
          panelId: seciliYeniPanelId,
          hedefKullaniciIdleri: seciliTopluUyeler,
          baslik: yeniBaslik.trim(),
          aciklama: yeniOzet.trim() || null,
          tutar: sayisalTutar!,
          paraBirimi: 'TRY',
          iban: ibanTemizle(iban) || null,
          aliciAdi: aliciAdi.trim() || null,
          bankaAdi: bankaAdi.trim() || null,
          vadeTarihi: vadeTarihi.trim() || null,
          acilMi,
        });
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        formuSifirla();
        setTopluMod(false);
      } catch (e: any) {
        setFormHatasi('Veritabanı hatası: ' + (e?.message ?? String(e)));
      }
      return;
    }

    const seciliHedefId = hedefKullaniciId || kullanici.id;
    const hedefUye = panelUyeleri.find((u) => u.kullanici_id === seciliHedefId);
    const hedefEtiket =
      birimEtiketiTemizle(hedefUye?.sapka_etiketi) ||
      panelKisiEtiketiBul(seciliYeniPanelId, seciliHedefId, panelEtiketleri);
    const odemeAciklamasi = tahsilatMi
      ? hedefEtiket
        ? `${hedefEtiket} - ${yeniBaslik.trim()}`
        : yeniBaslik.trim()
      : null;

    try {
      await onKaydet({
        panelId: seciliYeniPanelId,
        hedefKullaniciId: seciliHedefId,
        kalip: yeniKalip,
        baslik: yeniBaslik.trim(),
        aciklama: yeniOzet.trim() || null,
        tutar: Number.isFinite(sayisalTutar) ? sayisalTutar : null,
        iban: tahsilatMi ? ibanTemizle(iban) || null : null,
        aliciAdi: tahsilatMi ? aliciAdi.trim() || null : null,
        bankaAdi: tahsilatMi ? bankaAdi.trim() || null : null,
        vadeTarihi: tahsilatMi ? vadeTarihi.trim() || null : null,
        odemeAciklamasi,
        acilMi,
        hazirEkler,
      });
      formuSifirla();
    } catch (e: any) {
      setFormHatasi('Veritabanı hatası: ' + (e?.message ?? String(e)));
    }
  };

  return (
    <BottomSheetKapsayici
      acikMi={acikMi}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
    >
      <View style={styles.modalUst}>
        <Text style={styles.modalBaslik}>Yeni Aksiyon Kartı</Text>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.alanEtiketi}>1. Panel</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          overScrollMode="never"
          contentContainerStyle={{ gap: 8, paddingBottom: 6 }}
        >
          {paneller.map((panel) => {
            const aktifMi = seciliYeniPanelId === panel.id;
            return (
              <TouchableOpacity
                key={panel.id}
                style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                onPress={() => {
                  setFormHatasi('');
                  setYeniPanelId(panel.id);
                }}
              >
                <Text
                  style={[
                    styles.filtreYazi,
                    aktifMi && styles.aktifFiltreYazi,
                  ]}
                >
                  {panel.ad}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
          2. Kart Tipi
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          overScrollMode="never"
          contentContainerStyle={{ gap: 8, paddingBottom: 6 }}
        >
          {KALIP_SECENEKLERI.map((secenek) => {
            const aktifMi = yeniKalip === secenek.deger;
            const gorsel = KALIP_GORSELLERI[secenek.deger];
            const kalipRenk = tema.koyuMu ? gorsel.renkKoyu : gorsel.renkAcik;
            return (
              <TouchableOpacity
                key={secenek.deger}
                style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                onPress={() => setYeniKalip(secenek.deger)}
              >
                <Ionicons
                  name={gorsel.ikon}
                  size={14}
                  color={aktifMi ? tema.monokromButonYazi : kalipRenk}
                />
                <Text
                  style={[
                    styles.filtreYazi,
                    aktifMi && styles.aktifFiltreYazi,
                  ]}
                >
                  {secenek.etiket}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 10,
            marginBottom: 6,
          }}
        >
          <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
            {topluMod ? 'Hedef Üyeler (Toplu Dağıtım)' : 'Hedef Kişi Seç'}
          </Text>
          {topluMod && panelUyeleri.length > 0 ? (
            <TouchableOpacity onPress={tumunuSecVeyaTemizle}>
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '700',
                  color: tema.vurgu,
                }}
              >
                {seciliTopluUyeler.length === panelUyeleri.length
                  ? 'Temizle'
                  : 'Tümünü Seç'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {yeniKalip === 'tahsilat_odeme' && yoneticiMi ? (
          <View style={[styles.filtreSatir, { marginBottom: 8 }]}>
            <TouchableOpacity
              style={[styles.filtreHap, !topluMod && styles.aktifFiltreHap]}
              onPress={() => setTopluMod(false)}
            >
              <Ionicons
                name="person-outline"
                size={13}
                color={!topluMod ? tema.monokromButonYazi : tema.ikincilMetin}
              />
              <Text
                style={[
                  styles.filtreYazi,
                  !topluMod && styles.aktifFiltreYazi,
                ]}
              >
                Tek Kişi
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filtreHap, topluMod && styles.aktifFiltreHap]}
              onPress={() => setTopluMod(true)}
            >
              <Ionicons
                name="people-outline"
                size={13}
                color={topluMod ? tema.monokromButonYazi : tema.ikincilMetin}
              />
              <Text
                style={[
                  styles.filtreYazi,
                  topluMod && styles.aktifFiltreYazi,
                ]}
              >
                Toplu Dağıtım
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {yildizKatilimciMi ? (
          <View style={styles.yildizBilgiSeridi}>
            <Ionicons
              name="shield-checkmark-outline"
              size={16}
              color={tema.uyari}
            />
            <Text style={styles.yildizBilgiYazi}>
              Sadece yöneticilere kart gönderebilirsin
            </Text>
          </View>
        ) : null}
        {uyelerYukleniyor ? (
          <View style={styles.uyeYuklemeSatir}>
            <ActivityIndicator size="small" color={tema.vurgu} />
            <Text style={styles.panelEtiket}>Panel üyeleri yükleniyor...</Text>
          </View>
        ) : (
          <View style={styles.filtreSatir}>
            {panelUyeleri.map((uye) => {
              const seciliMi = topluMod
                ? seciliTopluUyeler.includes(uye.kullanici_id)
                : (hedefKullaniciId || kullanici?.id) === uye.kullanici_id;
              const uyeEtiketi =
                birimEtiketiTemizle(uye.sapka_etiketi) ||
                panelKisiEtiketiBul(
                  seciliYeniPanelId,
                  uye.kullanici_id,
                  panelEtiketleri
                );
              return (
                <TouchableOpacity
                  key={uye.kullanici_id}
                  style={[styles.filtreHap, seciliMi && styles.aktifFiltreHap]}
                  onPress={() =>
                    topluMod
                      ? topluUyeSecimDegistir(uye.kullanici_id)
                      : setHedefKullaniciId(uye.kullanici_id)
                  }
                >
                  {topluMod ? (
                    <Ionicons
                      name={seciliMi ? 'checkbox' : 'square-outline'}
                      size={14}
                      color={
                        seciliMi ? tema.monokromButonYazi : tema.ikincilMetin
                      }
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.filtreYazi,
                      seciliMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {uye.ad_soyad || 'Üye'}
                    {uyeEtiketi ? ` • ${uyeEtiketi}` : ''}
                    {uye.ben_mi ? ' (Ben)' : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
          3. Kart Başlığı
        </Text>
        <TextInput
          style={styles.girdi}
          value={yeniBaslik}
          onChangeText={(metin) => {
            setYeniBaslik(metin);
            if (formHatasi) setFormHatasi('');
          }}
          placeholder="Örn: Aralık aidat ödemesi"
          placeholderTextColor={tema.placeholder}
        />

        {yeniKalip === 'tahsilat_odeme' && (
          <>
            <Text style={styles.alanEtiketi}>Tutar (TRY - Zorunlu)</Text>
            <TextInput
              style={styles.girdi}
              value={yeniTutar}
              onChangeText={(metin) => {
                setYeniTutar(metin);
                if (formHatasi) setFormHatasi('');
              }}
              placeholder="Örn: 1500"
              placeholderTextColor={tema.placeholder}
              keyboardType="numeric"
            />

            <Text style={styles.alanEtiketi}>
              Son Ödeme Tarihi (İsteğe Bağlı)
            </Text>
            <View style={[styles.filtreSatir, { marginBottom: 8 }]}>
              {(
                [
                  ['3_gun', '+3 Gün'],
                  ['7_gun', '+7 Gün'],
                  ['ay_sonu', 'Ay Sonu'],
                  ['vadesiz', 'Vadesiz'],
                ] as const
              ).map(([kod, etiket]) => {
                const hedefDeger =
                  kod === 'vadesiz' ? '' : vadeHizliTarihUret(kod);
                const seciliMi = vadeTarihi === hedefDeger;
                return (
                  <TouchableOpacity
                    key={kod}
                    style={[styles.filtreHap, seciliMi && styles.aktifFiltreHap]}
                    onPress={() => setVadeTarihi(hedefDeger)}
                  >
                    <Text
                      style={[
                        styles.filtreYazi,
                        seciliMi && styles.aktifFiltreYazi,
                      ]}
                    >
                      {etiket}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TextInput
              style={styles.girdi}
              value={vadeTarihi}
              onChangeText={setVadeTarihi}
              placeholder="YYYY-AA-GG (örn: 2026-12-15)"
              placeholderTextColor={tema.placeholder}
            />

            <TouchableOpacity
              onPress={() => setIbanAlaniAcik((o) => !o)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 12,
                paddingVertical: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: tema.sinir,
                backgroundColor: tema.ikincilYuzey,
                marginBottom: 10,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <Ionicons name="wallet-outline" size={16} color={tema.metin} />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: tema.metin }} numberOfLines={1}>
                  {iban.trim()
                    ? `IBAN: ${iban.slice(0, 14)}...`
                    : 'IBAN / Alıcı Bilgisi Ekle (İsteğe Bağlı)'}
                </Text>
              </View>
              <Ionicons
                name={ibanAlaniAcik ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={tema.ikincilMetin}
              />
            </TouchableOpacity>

            {ibanAlaniAcik ? (
              <>
                <Text style={styles.alanEtiketi}>IBAN (İsteğe Bağlı)</Text>
                <TextInput
                  style={styles.girdi}
                  value={iban}
                  onChangeText={(metin) =>
                    setIban(ibanBicimle(ibanTemizle(metin).slice(0, 26)))
                  }
                  placeholder="TR00 0000 0000 0000 0000 0000 00"
                  placeholderTextColor={tema.placeholder}
                  autoCapitalize="characters"
                />

                <Text style={styles.alanEtiketi}>Alıcı Adı (İsteğe Bağlı)</Text>
                <TextInput
                  style={styles.girdi}
                  value={aliciAdi}
                  onChangeText={setAliciAdi}
                  placeholder="Örn: Güneş Sitesi Yönetimi"
                  placeholderTextColor={tema.placeholder}
                />

                <Text style={styles.alanEtiketi}>Banka Adı (İsteğe Bağlı)</Text>
                <TextInput
                  style={styles.girdi}
                  value={bankaAdi}
                  onChangeText={setBankaAdi}
                  placeholder="Örn: Ziraat Bankası"
                  placeholderTextColor={tema.placeholder}
                />
              </>
            ) : null}
          </>
        )}

        <Text style={styles.alanEtiketi}>
          Kısa Not (İsteğe Bağlı)
        </Text>
        <TextInput
          style={[styles.girdi, { minHeight: 74, textAlignVertical: 'top' }]}
          value={yeniOzet}
          onChangeText={setYeniOzet}
          placeholder="Sohbet açmadan net aksiyon detayını yaz..."
          placeholderTextColor={tema.placeholder}
          multiline
        />

        {/* Kompakt Ek Seçenekler (Kademeli Gösterim) */}
        <TouchableOpacity
          onPress={() => setEkSeceneklerAcik((o) => !o)}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 14,
            paddingVertical: 11,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: acilMi ? 'rgba(255, 56, 92, 0.45)' : tema.sinir,
            backgroundColor: tema.ikincilYuzey,
            marginBottom: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Ionicons name="options-outline" size={17} color={tema.metin} />
            <Text style={{ fontSize: 13, fontWeight: '700', color: tema.metin }}>
              Ek Seçenekler
            </Text>
            <Text style={{ fontSize: 11.5, color: tema.ikincilMetin }} numberOfLines={1}>
              {acilMi || hazirEkler.length > 0
                ? [
                    hazirEkler.length > 0 ? `${hazirEkler.length} ek` : null,
                    acilMi ? 'Acil' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : 'Fotoğraf ekle · Acil işaretle'}
            </Text>
          </View>
          <Ionicons
            name={ekSeceneklerAcik ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={tema.ikincilMetin}
          />
        </TouchableOpacity>

        {ekSeceneklerAcik ? (
          <>
            {!(yeniKalip === 'tahsilat_odeme' && topluMod && yoneticiMi) ? (
              <View
                style={{
                  borderRadius: 14,
              borderWidth: 1,
              borderColor: tema.sinir,
              backgroundColor: tema.ikincilYuzey,
              padding: 12,
              marginBottom: 12,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="shield-checkmark-outline" size={16} color={tema.basari} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: tema.metin }}>
                  Fotoğraf / Belge Ekle (KVKK Korumalı)
                </Text>
              </View>
              {hazirEkler.length > 0 ? (
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: tema.basari }}>
                  {hazirEkler.length} ek hazır
                </Text>
              ) : null}
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                onPress={() => kvkkGorselSec('kamera')}
                disabled={gorselSeciliyor}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 9,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  backgroundColor: tema.kart,
                }}
              >
                <Ionicons name="camera-outline" size={16} color={tema.metin} />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: tema.metin }}>
                  Kamera
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => kvkkGorselSec('galeri')}
                disabled={gorselSeciliyor}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 9,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  backgroundColor: tema.kart,
                }}
              >
                <Ionicons name="images-outline" size={16} color={tema.metin} />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: tema.metin }}>
                  Galeri
                </Text>
              </TouchableOpacity>
            </View>

            {gorselSeciliyor ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator size="small" color={tema.metin} />
                <Text style={{ fontSize: 12, color: tema.ikincilMetin }}>
                  Görsel hazırlanıyor ve EXIF temizleniyor...
                </Text>
              </View>
            ) : null}

            {hazirEkler.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {hazirEkler.map((ek, idx) => (
                  <View
                    key={`hazir-ek-${idx}`}
                    style={{
                      width: 84,
                      borderRadius: 10,
                      overflow: 'hidden',
                      borderWidth: 1,
                      borderColor: tema.sinir,
                      backgroundColor: tema.kart,
                    }}
                  >
                    <Image
                      source={{ uri: `data:image/jpeg;base64,${ek.onizlemeBase64}` }}
                      style={{ width: 84, height: 64 }}
                      resizeMode="cover"
                    />
                    <TouchableOpacity
                      onPress={() =>
                        setHazirEkler((o) => o.filter((_, i) => i !== idx))
                      }
                      style={{
                        position: 'absolute',
                        top: 4,
                        right: 4,
                        backgroundColor: 'rgba(0,0,0,0.65)',
                        borderRadius: 999,
                      }}
                    >
                      <Ionicons name="close-circle" size={18} color="#FFFFFF" />
                    </TouchableOpacity>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 10,
                        fontWeight: '600',
                        color: tema.ikincilMetin,
                        paddingHorizontal: 5,
                        paddingVertical: 4,
                      }}
                    >
                      {ek.sansurUygulandi ? 'Sansürlü' : 'EXIF Temiz'}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            ) : null}
          </View>
        ) : null}

        <View
          style={{
            borderRadius: 14,
            borderWidth: 1,
            borderColor: acilMi ? 'rgba(255, 56, 92, 0.45)' : tema.sinir,
            backgroundColor: acilMi
              ? 'rgba(255, 56, 92, 0.09)'
              : tema.ikincilYuzey,
            paddingHorizontal: 14,
            paddingVertical: 11,
            marginBottom: 12,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Ionicons
                name={acilMi ? 'alert-circle' : 'alert-circle-outline'}
                size={18}
                color={acilMi ? '#FF385C' : tema.ikincilMetin}
              />
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '700',
                  color: acilMi ? '#FF385C' : tema.metin,
                }}
              >
                Acil Durum (Sessiz Saati Del)
              </Text>
            </View>
            <Switch
              value={acilMi}
              onValueChange={(deger) => {
                setAcilMi(deger);
                Haptics.selectionAsync().catch(() => {});
              }}
              trackColor={{ false: tema.sinir, true: '#FF385C' }}
              thumbColor="#FFFFFF"
            />
          </View>
          {acilMi ? (
            <Text
              style={{
                fontSize: 12,
                fontWeight: '600',
                color: '#FF385C',
                marginTop: 6,
              }}
            >
              Sessiz saatte bile alıcının ekranında öne çıkar
            </Text>
          ) : null}
        </View>
          </>
        ) : null}

        {formHatasi ? (
          <Text style={styles.hataYazi}>{formHatasi}</Text>
        ) : null}

        <TouchableOpacity
          style={[styles.anaButon, yukleniyor && { opacity: 0.7 }]}
          onPress={formuGonder}
          disabled={yukleniyor}
        >
          <Ionicons
            name="paper-plane-outline"
            size={18}
            color={tema.monokromButonYazi}
          />
          <Text style={styles.anaButonYazi}>
            {yukleniyor
              ? 'Gönderiliyor...'
              : yeniKalip === 'tahsilat_odeme' && topluMod && yoneticiMi
              ? `${seciliTopluUyeler.length} Kişiye Tahsilat Gönder`
              : 'Kartı Yayınla'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <KvkkGorselModali
        acikMi={Boolean(duzenlenecekGorsel)}
        gorsel={duzenlenecekGorsel}
        ekTipi={yeniKalip === 'tahsilat_odeme' ? 'dekont' : 'foto'}
        tema={tema}
        onKapat={() => setDuzenlenecekGorsel(null)}
        onHazirlandi={(hazirEk) => {
          setHazirEkler((onceki) => [...onceki, hazirEk]);
          setDuzenlenecekGorsel(null);
        }}
      />
    </BottomSheetKapsayici>
  );
}
