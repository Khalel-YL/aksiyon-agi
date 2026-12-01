import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { panelUyeleriniGetirRpc } from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { KALIP_GORSELLERI, Tema } from '../theme';
import {
  KALIP_SECENEKLERI,
  KartKalibi,
  KullaniciKaydi,
  PanelGorunumu,
  PanelUyesi,
} from '../types';
import { birimEtiketiTemizle, panelKisiEtiketiBul } from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

export interface YeniKartGirdisi {
  panelId: string;
  hedefKullaniciId: string;
  kalip: KartKalibi;
  baslik: string;
  aciklama: string | null;
  tutar: number | null;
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
  onKapat: () => void;
  onKaydet: (girdi: YeniKartGirdisi) => Promise<void>;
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
  onKapat,
  onKaydet,
}: YeniKartModaliProps) {
  const [yeniKalip, setYeniKalip] = useState<KartKalibi>('bilgi_duyuru');
  const [panelUyeleri, setPanelUyeleri] = useState<PanelUyesi[]>([]);
  const [hedefKullaniciId, setHedefKullaniciId] = useState<string>('');
  const [uyelerYukleniyor, setUyelerYukleniyor] = useState(false);
  const [yeniBaslik, setYeniBaslik] = useState('');
  const [yeniOzet, setYeniOzet] = useState('');
  const [yeniTutar, setYeniTutar] = useState('');
  const [formHatasi, setFormHatasi] = useState('');

  const seciliPanel = paneller.find((p) => p.id === yeniPanelId) ?? paneller[0];
  const seciliYeniPanelId = seciliPanel?.id ?? '';
  const yildizKatilimciMi =
    seciliPanel?.bag_tipi === 'yildiz_panel' &&
    (seciliPanel.rol === 'katilimci' || seciliPanel.rol === 'uye');

  useEffect(() => {
    setPanelUyeleri([]);
    setHedefKullaniciId('');
    setFormHatasi('');
    setYeniBaslik('');
    setYeniOzet('');
    setYeniTutar('');
    setYeniKalip('bilgi_duyuru');
  }, [kullanici?.id]);

  useEffect(() => {
    if (acikMi) {
      setFormHatasi('');
    }
  }, [acikMi]);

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

    const sayisalTutar =
      yeniKalip === 'tahsilat_odeme' && yeniTutar.trim()
        ? Number(yeniTutar.replace(',', '.'))
        : null;

    try {
      await onKaydet({
        panelId: seciliYeniPanelId,
        hedefKullaniciId: hedefKullaniciId || kullanici.id,
        kalip: yeniKalip,
        baslik: yeniBaslik.trim(),
        aciklama: yeniOzet.trim() || null,
        tutar: Number.isFinite(sayisalTutar) ? sayisalTutar : null,
      });
      setYeniBaslik('');
      setYeniOzet('');
      setYeniTutar('');
      setFormHatasi('');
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
      klavyeKorumali
    >
      <View style={styles.modalUst}>
        <Text style={styles.modalBaslik}>Yeni Aksiyon Kartı</Text>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.alanEtiketi}>1. Kart Kalıbı Seç</Text>
        <View style={styles.filtreSatir}>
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
        </View>

        <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
          2. Panel Seç
        </Text>
        <View style={styles.filtreSatir}>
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
        </View>

        <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
          Hedef Kişi Seç
        </Text>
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
              const seciliMi =
                (hedefKullaniciId || kullanici?.id) === uye.kullanici_id;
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
                  onPress={() => setHedefKullaniciId(uye.kullanici_id)}
                >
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
            <Text style={styles.alanEtiketi}>Tutar (TRY - İsteğe Bağlı)</Text>
            <TextInput
              style={styles.girdi}
              value={yeniTutar}
              onChangeText={setYeniTutar}
              placeholder="Örn: 1500"
              placeholderTextColor={tema.placeholder}
              keyboardType="numeric"
            />
          </>
        )}

        <Text style={styles.alanEtiketi}>
          4. Kısa Açıklama (İsteğe Bağlı)
        </Text>
        <TextInput
          style={[styles.girdi, { minHeight: 74, textAlignVertical: 'top' }]}
          value={yeniOzet}
          onChangeText={setYeniOzet}
          placeholder="Sohbet açmadan net aksiyon detayını yaz..."
          placeholderTextColor={tema.placeholder}
          multiline
        />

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
            {yukleniyor ? 'Gönderiliyor...' : 'Kartı Yayınla'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </BottomSheetKapsayici>
  );
}
