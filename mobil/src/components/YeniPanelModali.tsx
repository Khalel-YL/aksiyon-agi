import { Ionicons } from '@expo/vector-icons';
import React, { ComponentRef, RefObject, useEffect, useState } from 'react';
import {
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  ArketipTipi,
  BagTipi,
  CATI_ARKETIP_SECENEKLERI,
  GorunumModu,
  PanelTipi,
  SapkaKodu,
  UYE_KIMLIK_BASLIGI_SECENEKLERI,
} from '../types';
import { kullaniciDostuHataMesaji } from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

export interface YeniPanelGirdisi {
  ad: string;
  sapka: SapkaKodu;
  sapkaEtiketi?: string;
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

const INSAN_DILI_PANEL_TUR_ETIKETLERI: Record<
  GorunumModu,
  Record<ArketipTipi, string>
> = {
  bireysel: {
    surec_gorev: 'Görev',
    zaman_kaynak: 'Buluşma / Plan',
    varlik_dongu: 'Hatırlatma',
    transfer_deger: 'Hesap / Paylaşım',
  },
  kurumsal: {
    surec_gorev: 'İş / Görev',
    zaman_kaynak: 'Randevu / Plan',
    varlik_dongu: 'Bakım / Takip',
    transfer_deger: 'Tahsilat / Ödeme',
  },
};

const BIREYSEL_ARKETIP_ACIKLAMALARI: Record<ArketipTipi, string> = {
  surec_gorev: 'Ev, aile ve bireysel görev takibi',
  zaman_kaynak: 'Randevu, buluşma ve günlük planlar',
  varlik_dongu: 'Araç, ev, fatura ve periyodik hatırlatma',
  transfer_deger: 'Bireysel ödeme, alacak ve ortak paylaşım',
};

const VARSAYILAN_EK_BILGI = 'Sadece Ad Soyad';
const KURUMSAL_VARSAYILAN_ARKETIPLER: ArketipTipi[] = [
  'surec_gorev',
  'zaman_kaynak',
  'varlik_dongu',
  'transfer_deger',
];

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
  const bireyselMi = gorunumModu === 'bireysel';
  const [yeniPanelAdi, setYeniPanelAdi] = useState('');
  const [seciliArketipler, setSeciliArketipler] = useState<ArketipTipi[]>(
    bireyselMi ? ['surec_gorev'] : KURUMSAL_VARSAYILAN_ARKETIPLER
  );
  const [finansAcik, setFinansAcik] = useState(!bireyselMi);
  const [finansKullaniciDokundu, setFinansKullaniciDokundu] = useState(false);
  const [yeniPanelBagTipi, setYeniPanelBagTipi] = useState<BagTipi>(
    bireyselMi ? 'ortak_havuz' : 'yildiz_panel'
  );
  const [etiketBasligi, setEtiketBasligi] = useState(VARSAYILAN_EK_BILGI);
  const [ozelEkBilgi, setOzelEkBilgi] = useState('');
  const [gelismisAcik, setGelismisAcik] = useState(false);
  const [panelFormHatasi, setPanelFormHatasi] = useState('');

  const seciliCerceveRengi = tema.koyuMu ? '#FFFFFF' : '#3E6AE1';

  useEffect(() => {
    setYeniPanelAdi('');
    setSeciliArketipler(
      bireyselMi ? ['surec_gorev'] : KURUMSAL_VARSAYILAN_ARKETIPLER
    );
    setFinansAcik(!bireyselMi);
    setFinansKullaniciDokundu(false);
    setYeniPanelBagTipi(bireyselMi ? 'ortak_havuz' : 'yildiz_panel');
    setEtiketBasligi(VARSAYILAN_EK_BILGI);
    setOzelEkBilgi('');
    setGelismisAcik(false);
    setPanelFormHatasi('');
  }, [kullaniciId, bireyselMi]);

  useEffect(() => {
    if (acikMi) {
      setPanelFormHatasi('');
      setGelismisAcik(false);
      setFinansKullaniciDokundu(false);
      setSeciliArketipler(
        bireyselMi ? ['surec_gorev'] : KURUMSAL_VARSAYILAN_ARKETIPLER
      );
      setFinansAcik(!bireyselMi);
      setYeniPanelBagTipi(bireyselMi ? 'ortak_havuz' : 'yildiz_panel');
      setEtiketBasligi(VARSAYILAN_EK_BILGI);
      setOzelEkBilgi('');
    }
  }, [acikMi, bireyselMi]);

  const arketipDegistir = (kod: ArketipTipi) => {
    setPanelFormHatasi('');
    setSeciliArketipler((onceki) => {
      const varMi = onceki.includes(kod);
      let sonraki: ArketipTipi[];
      if (varMi) {
        if (onceki.length <= 1) return onceki; // En az 1 arketip seçili kalır
        sonraki = onceki.filter((x) => x !== kod);
      } else {
        sonraki = [...onceki, kod];
      }

      const transferSecili = sonraki.includes('transfer_deger');
      if (bireyselMi) {
        setFinansAcik(transferSecili);
      } else if (!finansKullaniciDokundu) {
        setFinansAcik(transferSecili);
      }

      return sonraki;
    });
  };

  const formuGonder = async () => {
    if (!kullaniciId) return;
    if (!yeniPanelAdi.trim()) {
      setPanelFormHatasi(
        bireyselMi ? 'Alan adı boş bırakılamaz.' : 'Panel adı boş bırakılamaz.'
      );
      return;
    }

    const aktifArketipler: ArketipTipi[] =
      seciliArketipler.length > 0 ? seciliArketipler : ['surec_gorev'];
    const etkinFinans = bireyselMi
      ? aktifArketipler.includes('transfer_deger')
      : finansAcik;

    if (!bireyselMi && etiketBasligi === 'Özel Bilgi' && !ozelEkBilgi.trim()) {
      setPanelFormHatasi('Özel bilgi başlığını yazın veya başka bir seçenek seçin.');
      return;
    }

    const seciliEkBilgi =
      etiketBasligi === 'Özel Bilgi' ? ozelEkBilgi.trim() : etiketBasligi.trim();
    const temizBaslik =
      !bireyselMi &&
      seciliEkBilgi &&
      seciliEkBilgi !== VARSAYILAN_EK_BILGI &&
      seciliEkBilgi.toLowerCase() !== 'isteğe bağlı'
        ? seciliEkBilgi
        : null;

    try {
      await onOlustur({
        ad: yeniPanelAdi.trim(),
        sapka: bireyselMi ? 'ev_aile' : 'is_mesai',
        sapkaEtiketi: bireyselMi ? 'ev_aile' : 'is_mesai',
        bagTipi: bireyselMi ? 'ortak_havuz' : yeniPanelBagTipi,
        etiketBasligi: temizBaslik,
        tip: bireyselMi ? 'kisisel' : 'bagimsiz_birim',
        finansKatmaniAktif: etkinFinans,
        aktifArketipler,
        pasifOnaySaat: 48,
      });
      setYeniPanelAdi('');
      setPanelFormHatasi('');
    } catch (e: any) {
      setPanelFormHatasi(
        kullaniciDostuHataMesaji(e, 'Panel oluşturulamadı.')
      );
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
        <Text style={styles.modalBaslik}>
          {bireyselMi ? 'Yeni Bireysel Alan' : 'Yeni Kurumsal Panel'}
        </Text>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ overflow: 'hidden' }}
        contentContainerStyle={{ paddingTop: 6, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.alanEtiketi}>
          {bireyselMi ? '1. Alan Adı' : '1. Panel Adı'}
        </Text>
        <TextInput
          style={styles.girdi}
          value={yeniPanelAdi}
          onChangeText={(m) => {
            setYeniPanelAdi(m);
            if (panelFormHatasi) setPanelFormHatasi('');
          }}
          placeholder={
            bireyselMi
              ? 'Örn: Araç & Ev Takip, Aile Planı'
              : 'Örn: Çamlık Sitesi veya Teknik Servis'
          }
          placeholderTextColor={tema.placeholder}
        />

        <Text style={styles.alanEtiketi}>Bu alanda neler takip edilecek?</Text>
        <View style={{ gap: 8, marginBottom: 12 }}>
          {CATI_ARKETIP_SECENEKLERI.map((ark) => {
            const aktifMi = seciliArketipler.includes(ark.deger);
            return (
              <TouchableOpacity
                key={ark.deger}
                onPress={() => arketipDegistir(ark.deger)}
                activeOpacity={0.85}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 13,
                  paddingVertical: 10,
                  borderRadius: 14,
                  borderWidth: aktifMi ? 1.5 : tema.koyuMu ? 1 : 1.2,
                  borderColor: !tema.koyuMu
                    ? aktifMi
                      ? tema.monokromButonZemin
                      : '#CBD5E1'
                    : aktifMi
                    ? seciliCerceveRengi
                    : tema.sinir,
                  backgroundColor: !tema.koyuMu
                    ? aktifMi
                      ? tema.monokromButonZemin
                      : '#F1F5F9'
                    : aktifMi
                    ? tema.kart
                    : tema.ikincilYuzey,
                  gap: 10,
                }}
              >
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: !tema.koyuMu
                      ? aktifMi
                        ? 'rgba(255, 255, 255, 0.16)'
                        : '#FFFFFF'
                      : aktifMi
                      ? tema.ikincilYuzey
                      : tema.kart,
                  }}
                >
                  <Ionicons
                    name={ark.ikon}
                    size={17}
                    color={
                      !tema.koyuMu
                        ? aktifMi
                          ? '#FFFFFF'
                          : '#1E293B'
                        : aktifMi
                        ? seciliCerceveRengi
                        : tema.solukMetin
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '700',
                      color: !tema.koyuMu
                        ? aktifMi
                          ? '#FFFFFF'
                          : '#1E293B'
                        : tema.metin,
                    }}
                  >
                    {INSAN_DILI_PANEL_TUR_ETIKETLERI[gorunumModu][ark.deger]}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11.5,
                      color:
                        !tema.koyuMu && aktifMi
                          ? 'rgba(255, 255, 255, 0.78)'
                          : tema.ikincilMetin,
                      marginTop: 1,
                    }}
                  >
                    {bireyselMi
                      ? BIREYSEL_ARKETIP_ACIKLAMALARI[ark.deger]
                      : ark.aciklama}
                  </Text>
                </View>
                <Ionicons
                  name={aktifMi ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={
                    !tema.koyuMu
                      ? aktifMi
                        ? '#FFFFFF'
                        : '#475569'
                      : aktifMi
                      ? seciliCerceveRengi
                      : tema.solukMetin
                  }
                />
              </TouchableOpacity>
            );
          })}
        </View>

        {!bireyselMi ? (
          <>
            <View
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
                marginBottom: 10,
                gap: 10,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '700',
                    color: tema.metin,
                  }}
                >
                  Finans / Tahsilat Katmanı
                </Text>
                <Text style={{ fontSize: 11, color: tema.ikincilMetin }}>
                  {finansAcik ? 'Açık (Tutar ve IBAN alanları görünür)' : 'Kapalı'}
                </Text>
              </View>
              <Switch
                value={finansAcik}
                onValueChange={(val) => {
                  setFinansKullaniciDokundu(true);
                  setFinansAcik(val);
                }}
                trackColor={{ false: tema.sinir, true: seciliCerceveRengi }}
                thumbColor="#FFFFFF"
              />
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
                  {(
                    [
                      [
                        'yildiz_panel',
                        'Üyeler Birbirini Görmesin (Müşteri / Sakin)',
                      ],
                      [
                        'ortak_havuz',
                        'Herkes Birbirini Görsün (Ekip / Çalışma Grubu)',
                      ],
                    ] as const
                  ).map(([deger, etiket]) => {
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
                          color={
                            aktifMi ? tema.monokromButonYazi : tema.solukMetin
                          }
                        />
                        <Text
                          style={[
                            styles.filtreYazi,
                            aktifMi && styles.aktifFiltreYazi,
                          ]}
                        >
                          {etiket}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
                  Katılımcıdan İstenecek Ek Bilgi
                </Text>
                <View style={styles.filtreSatir}>
                  {UYE_KIMLIK_BASLIGI_SECENEKLERI.map((cip) => {
                    const aktifMi = etiketBasligi === cip;
                    return (
                      <TouchableOpacity
                        key={cip}
                        style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                        onPress={() => setEtiketBasligi(cip)}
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

                {etiketBasligi === 'Özel Bilgi' ? (
                  <TextInput
                    style={[styles.girdi, { marginTop: 8, marginBottom: 0 }]}
                    value={ozelEkBilgi}
                    onChangeText={setOzelEkBilgi}
                    placeholder="Örn: Oda No / Sicil No / Plaka"
                    placeholderTextColor={tema.solukMetin}
                  />
                ) : null}
              </View>
            ) : null}
          </>
        ) : null}

        {panelFormHatasi ? (
          <Text style={styles.hataYazi}>{panelFormHatasi}</Text>
        ) : null}
      </ScrollView>

      <View
        style={{
          borderTopWidth: 1,
          borderTopColor: tema.sinir,
          paddingTop: 12,
          paddingBottom: 24,
        }}
      >
        <TouchableOpacity
          style={[styles.anaButon, { marginTop: 0 }, yukleniyor && { opacity: 0.7 }]}
          onPress={formuGonder}
          disabled={yukleniyor}
        >
          <Ionicons
            name="checkmark-circle-outline"
            size={19}
            color={tema.monokromButonYazi}
          />
          <Text style={styles.anaButonYazi}>
            {yukleniyor
              ? 'Oluşturuluyor...'
              : bireyselMi
              ? 'Bireysel Alanı Oluştur'
              : 'Paneli Oluştur ve Kod Üret'}
          </Text>
        </TouchableOpacity>
      </View>
    </BottomSheetKapsayici>
  );
}
