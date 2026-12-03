import { Ionicons } from '@expo/vector-icons';
import React, { ComponentRef, RefObject, useEffect, useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  ArketipTipi,
  BAG_TIPI_ACIKLAMALARI,
  BagTipi,
  ETIKET_BASLIGI_CIPLERI,
  GorunumModu,
  PANEL_BASLANGIC_PAKETLERI,
  PanelBaslangicPaketiKodu,
  PanelTipi,
  SAPKA_SECENEKLERI,
  SapkaKodu,
} from '../types';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

export interface YeniPanelGirdisi {
  ad: string;
  sapka: SapkaKodu;
  bagTipi: BagTipi;
  etiketBasligi: string | null;
  tip?: PanelTipi;
  finansKatmaniAktif?: boolean;
  aktifArketipler?: ArketipTipi[];
  pasifOnaySaat?: number;
}

interface YeniPanelModaliProps {
  acikMi: boolean;
  kullaniciId: string | undefined;
  gorunumModu: GorunumModu;
  yukleniyor: boolean;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
  onOlustur: (girdi: YeniPanelGirdisi) => Promise<void>;
}

export function YeniPanelModali({
  acikMi,
  kullaniciId,
  gorunumModu,
  yukleniyor,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onOlustur,
}: YeniPanelModaliProps) {
  const varsayilanBagTipi: BagTipi =
    gorunumModu === 'bireysel' ? 'ortak_havuz' : 'yildiz_panel';

  const [yeniPanelAdi, setYeniPanelAdi] = useState('');
  const [seciliPaketKodu, setSeciliPaketKodu] =
    useState<PanelBaslangicPaketiKodu>('ekip_nobet');
  const [yeniPanelBagTipi, setYeniPanelBagTipi] =
    useState<BagTipi>(varsayilanBagTipi);
  const [etiketBasligi, setEtiketBasligi] = useState('');
  const [yeniPanelSapka, setYeniPanelSapka] = useState<SapkaKodu>('ev_aile');
  const [gelismisAcik, setGelismisAcik] = useState(false);
  const [panelFormHatasi, setPanelFormHatasi] = useState('');

  const seciliPaket =
    PANEL_BASLANGIC_PAKETLERI.find((p) => p.kod === seciliPaketKodu) ??
    PANEL_BASLANGIC_PAKETLERI[0];
  const seciliCervereRengi = tema.koyuMu ? '#FFFFFF' : '#3E6AE1';

  useEffect(() => {
    setYeniPanelAdi('');
    setSeciliPaketKodu('ekip_nobet');
    setYeniPanelBagTipi(varsayilanBagTipi);
    setEtiketBasligi('');
    setYeniPanelSapka('ev_aile');
    setGelismisAcik(false);
    setPanelFormHatasi('');
  }, [kullaniciId]);

  useEffect(() => {
    if (acikMi) {
      setPanelFormHatasi('');
      setGelismisAcik(false);
      const varsayilanPaket =
        gorunumModu === 'bireysel' ? 'bakim_hatirlatma' : 'site_topluluk';
      setSeciliPaketKodu(varsayilanPaket);
      const paketObj = PANEL_BASLANGIC_PAKETLERI.find(
        (p) => p.kod === varsayilanPaket
      );
      setYeniPanelBagTipi(
        paketObj?.bagTipi ??
          (gorunumModu === 'bireysel' ? 'ortak_havuz' : 'yildiz_panel')
      );
      if (gorunumModu === 'kurumsal') {
        setYeniPanelSapka('is_mesai');
      } else if (gorunumModu === 'bireysel') {
        setYeniPanelSapka('ev_aile');
      } else {
        setYeniPanelSapka(varsayilanPaket === 'bakim_hatirlatma' ? 'ev_aile' : 'is_mesai');
      }
    }
  }, [acikMi, gorunumModu]);

  const paketSec = (kod: PanelBaslangicPaketiKodu) => {
    setSeciliPaketKodu(kod);
    const paket = PANEL_BASLANGIC_PAKETLERI.find((p) => p.kod === kod);
    if (paket) {
      setYeniPanelBagTipi(paket.bagTipi);
      setYeniPanelSapka(
        kod === 'bakim_hatirlatma' ? 'ev_aile' : 'is_mesai'
      );
    }
  };

  const formuGonder = async () => {
    if (!kullaniciId) return;
    if (!yeniPanelAdi.trim()) {
      setPanelFormHatasi('Panel adı boş bırakılamaz.');
      return;
    }

    const temizBaslik =
      etiketBasligi.trim() &&
      etiketBasligi.trim().toLowerCase() !== 'isteğe bağlı'
        ? etiketBasligi.trim()
        : null;

    try {
      await onOlustur({
        ad: yeniPanelAdi.trim(),
        sapka: yeniPanelSapka,
        bagTipi: yeniPanelBagTipi,
        etiketBasligi: temizBaslik,
        tip: seciliPaket.tip,
        finansKatmaniAktif: seciliPaket.finansKatmaniAktif,
        aktifArketipler: seciliPaket.aktifArketipler,
        pasifOnaySaat: seciliPaket.pasifOnaySaat,
      });
      setYeniPanelAdi('');
      setEtiketBasligi('');
      setPanelFormHatasi('');
    } catch (e: any) {
      setPanelFormHatasi('Panel hatası: ' + (e?.message ?? String(e)));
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
        <Text style={styles.modalBaslik}>Yeni Panel Oluştur</Text>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ overflow: 'hidden' }}
        contentContainerStyle={{ paddingTop: 6, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.alanEtiketi}>1. Panel Adı</Text>
        <TextInput
          style={styles.girdi}
          value={yeniPanelAdi}
          onChangeText={(m) => {
            setYeniPanelAdi(m);
            if (panelFormHatasi) setPanelFormHatasi('');
          }}
          placeholder="Örn: Çamlık Apartmanı veya Aile Havuzu"
          placeholderTextColor={tema.placeholder}
        />

        <Text style={styles.alanEtiketi}>2. Başlangıç Paketi</Text>
        <View style={{ gap: 8, marginBottom: 12 }}>
          {PANEL_BASLANGIC_PAKETLERI.map((paket) => {
            const aktifMi = seciliPaketKodu === paket.kod;
            return (
              <TouchableOpacity
                key={paket.kod}
                onPress={() => paketSec(paket.kod)}
                activeOpacity={0.85}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: 13,
                  paddingVertical: 10,
                  borderRadius: 14,
                  borderWidth: aktifMi ? 1.5 : 1,
                  borderColor: aktifMi ? seciliCervereRengi : tema.sinir,
                  backgroundColor: aktifMi ? tema.kart : tema.ikincilYuzey,
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '700',
                      color: tema.metin,
                    }}
                  >
                    {paket.ad}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11.5,
                      color: tema.ikincilMetin,
                      marginTop: 2,
                    }}
                  >
                    {paket.altBaslik}
                  </Text>
                </View>
                <View
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor: paket.finansKatmaniAktif
                      ? tema.basariYumusak
                      : tema.ikincilYuzey,
                    borderWidth: 1,
                    borderColor: paket.finansKatmaniAktif
                      ? tema.basari
                      : tema.sinir,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: '700',
                      color: paket.finansKatmaniAktif
                        ? tema.basari
                        : tema.solukMetin,
                    }}
                  >
                    {paket.finansKatmaniAktif ? 'Finans Açık' : 'Finans Kapalı'}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          onPress={() => setGelismisAcik((o) => !o)}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 13,
            paddingVertical: 10,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: tema.sinir,
            backgroundColor: tema.ikincilYuzey,
            marginBottom: 12,
          }}
        >
          <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>
            Gelişmiş Ayarlar (İsteğe Bağlı)
          </Text>
          <Ionicons
            name={gelismisAcik ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={tema.ikincilMetin}
          />
        </TouchableOpacity>

        {gelismisAcik ? (
          <View style={{ marginBottom: 10 }}>
            <Text style={styles.alanEtiketi}>Panel Bağ Tipi</Text>
            <View style={styles.filtreSatir}>
              {(['yildiz_panel', 'ortak_havuz'] as const).map((deger) => {
                const aktifMi = yeniPanelBagTipi === deger;
                return (
                  <TouchableOpacity
                    key={deger}
                    style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                    onPress={() => setYeniPanelBagTipi(deger)}
                  >
                    <Ionicons
                      name={
                        deger === 'yildiz_panel'
                          ? 'shield-checkmark-outline'
                          : 'people-outline'
                      }
                      size={14}
                      color={aktifMi ? tema.monokromButonYazi : tema.solukMetin}
                    />
                    <Text
                      style={[
                        styles.filtreYazi,
                        aktifMi && styles.aktifFiltreYazi,
                      ]}
                    >
                      {BAG_TIPI_ACIKLAMALARI[deger]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
              Üyeden İstenecek Bilgi Başlığı
            </Text>
            <TextInput
              style={[styles.girdi, { marginBottom: 8 }]}
              value={etiketBasligi}
              onChangeText={setEtiketBasligi}
              placeholder="Örn: Daire No, Firma Adı, Öğrenci Adı"
              placeholderTextColor={tema.placeholder}
            />
            <View style={styles.filtreSatir}>
              {ETIKET_BASLIGI_CIPLERI.map((cip) => {
                const istegeBagliMi = cip === 'İsteğe Bağlı';
                const aktifMi = istegeBagliMi
                  ? etiketBasligi.trim() === ''
                  : etiketBasligi.trim() === cip;
                return (
                  <TouchableOpacity
                    key={cip}
                    style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                    onPress={() => setEtiketBasligi(istegeBagliMi ? '' : cip)}
                  >
                    <Text
                      style={[
                        styles.filtreYazi,
                        aktifMi && styles.aktifFiltreYazi,
                      ]}
                    >
                      {cip}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
              Hangi Şapkada Görünsün?
            </Text>
            <View style={styles.filtreSatir}>
              {SAPKA_SECENEKLERI.map((s) => {
                const aktifMi = yeniPanelSapka === s.deger;
                return (
                  <TouchableOpacity
                    key={s.deger}
                    style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                    onPress={() => setYeniPanelSapka(s.deger)}
                  >
                    <Text
                      style={[
                        styles.filtreYazi,
                        aktifMi && styles.aktifFiltreYazi,
                      ]}
                    >
                      {s.etiket}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}

        {panelFormHatasi ? (
          <Text style={styles.hataYazi}>{panelFormHatasi}</Text>
        ) : null}

        <TouchableOpacity
          style={[styles.anaButon, yukleniyor && { opacity: 0.7 }]}
          onPress={formuGonder}
          disabled={yukleniyor}
        >
          <Ionicons
            name="checkmark-circle-outline"
            size={19}
            color={tema.monokromButonYazi}
          />
          <Text style={styles.anaButonYazi}>
            {yukleniyor ? 'Panel Açılıyor...' : 'Paneli Oluştur ve Kod Üret'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </BottomSheetKapsayici>
  );
}
