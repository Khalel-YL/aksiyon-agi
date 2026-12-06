import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useEffect, useState } from 'react';
import {
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { panelAyarlariGuncelleRpc } from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  ArketipTipi,
  CATI_ARKETIP_SECENEKLERI,
  PanelGorunumu,
  UYE_KIMLIK_BASLIGI_SECENEKLERI,
} from '../types';

const KURUMSAL_ARKETIP_ETIKETLERI: Record<ArketipTipi, string> = {
  surec_gorev: 'İş / Görev',
  zaman_kaynak: 'Randevu / Plan',
  varlik_dongu: 'Bakım / Takip',
  transfer_deger: 'Tahsilat / Ödeme',
};
import { kullaniciDostuHataMesaji, saatMetniFormatla } from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface PanelAyarlariModaliProps {
  panel: PanelGorunumu | null;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
  onKaydedildi: (bilgiMesaji?: string) => Promise<void> | void;
  onSessizSaatAc?: (panel: PanelGorunumu) => void;
}

const VARSAYILAN_EK_BILGI = 'Sadece Ad Soyad';

export function PanelAyarlariModali({
  panel,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onKaydedildi,
  onSessizSaatAc,
}: PanelAyarlariModaliProps) {
  const [ad, setAd] = useState('');
  const [seciliArketipler, setSeciliArketipler] = useState<ArketipTipi[]>([
    'surec_gorev',
  ]);
  const [finansAcik, setFinansAcik] = useState(true);
  const [etiketBasligi, setEtiketBasligi] = useState(VARSAYILAN_EK_BILGI);
  const [ozelEkBilgi, setOzelEkBilgi] = useState('');
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hataMesaji, setHataMesaji] = useState('');

  const seciliCerceveRengi = tema.koyuMu ? '#FFFFFF' : '#3E6AE1';

  useEffect(() => {
    if (!panel) {
      setHataMesaji('');
      return;
    }
    setAd(panel.ad ?? '');
    const mevcutArketipler =
      panel.aktif_arketipler && panel.aktif_arketipler.length > 0
        ? panel.aktif_arketipler
        : (['surec_gorev'] as ArketipTipi[]);
    setSeciliArketipler(mevcutArketipler);
    setFinansAcik(panel.finans_katmani_aktif !== false);

    const mevcutEtiket = panel.etiket_basligi?.trim() || '';
    if (!mevcutEtiket || mevcutEtiket === VARSAYILAN_EK_BILGI) {
      setEtiketBasligi(VARSAYILAN_EK_BILGI);
      setOzelEkBilgi('');
    } else if (
      UYE_KIMLIK_BASLIGI_SECENEKLERI.includes(mevcutEtiket) &&
      mevcutEtiket !== 'Özel Bilgi'
    ) {
      setEtiketBasligi(mevcutEtiket);
      setOzelEkBilgi('');
    } else {
      setEtiketBasligi('Özel Bilgi');
      setOzelEkBilgi(mevcutEtiket);
    }
    setHataMesaji('');
  }, [panel]);

  const arketipDegistir = (kod: ArketipTipi) => {
    setHataMesaji('');
    setSeciliArketipler((onceki) => {
      if (onceki.includes(kod)) {
        if (onceki.length <= 1) return onceki;
        return onceki.filter((x) => x !== kod);
      }
      return [...onceki, kod];
    });
  };

  const kaydet = async () => {
    if (!panel || kaydediliyor) return;
    if (!ad.trim()) {
      setHataMesaji('Panel adı boş bırakılamaz.');
      return;
    }
    if (etiketBasligi === 'Özel Bilgi' && !ozelEkBilgi.trim()) {
      setHataMesaji(
        'Özel bilgi başlığını yazın veya başka bir seçenek seçin.'
      );
      return;
    }

    const seciliEkBilgi =
      etiketBasligi === 'Özel Bilgi'
        ? ozelEkBilgi.trim()
        : etiketBasligi.trim();
    const temizBaslik =
      seciliEkBilgi && seciliEkBilgi !== VARSAYILAN_EK_BILGI
        ? seciliEkBilgi
        : null;

    setKaydediliyor(true);
    setHataMesaji('');
    try {
      await panelAyarlariGuncelleRpc({
        panelId: panel.id,
        ad: ad.trim(),
        finansKatmaniAktif: finansAcik,
        aktifArketipler: seciliArketipler,
        etiketBasligi: temizBaslik,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await onKaydedildi('Panel ayarları güncellendi.');
      onKapat();
    } catch (e: unknown) {
      setHataMesaji(
        kullaniciDostuHataMesaji(e, 'Panel ayarları güncellenemedi.')
      );
    } finally {
      setKaydediliyor(false);
    }
  };

  return (
    <BottomSheetKapsayici
      acikMi={Boolean(panel)}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 14,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.modalBaslik}>Panel Ayarları</Text>
          {panel ? (
            <Text style={styles.panelEtiket}>{panel.ad}</Text>
          ) : null}
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 16 }}
      >
        <Text style={styles.alanEtiketi}>Panel Adı</Text>
        <TextInput
          style={styles.girdi}
          value={ad}
          onChangeText={(m) => {
            setAd(m);
            if (hataMesaji) setHataMesaji('');
          }}
          placeholder="Panel adı"
          placeholderTextColor={tema.placeholder}
        />

        <Text style={styles.alanEtiketi}>Bu Panelde Neler Yapılacak?</Text>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 12,
          }}
        >
          {CATI_ARKETIP_SECENEKLERI.map((ark) => {
            const aktifMi = seciliArketipler.includes(ark.deger);
            return (
              <TouchableOpacity
                key={ark.deger}
                activeOpacity={0.85}
                onPress={() => arketipDegistir(ark.deger)}
                style={{
                  width: '48.5%',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  paddingHorizontal: 10,
                  paddingVertical: 10,
                  borderRadius: 13,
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
                    : tema.ikincilYuzey,
                }}
              >
                <Ionicons
                  name={ark.ikon}
                  size={16}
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
                <Text
                  numberOfLines={1}
                  style={{
                    flex: 1,
                    fontSize: 12.5,
                    fontWeight: '700',
                    color: !tema.koyuMu
                      ? aktifMi
                        ? '#FFFFFF'
                        : '#1E293B'
                      : tema.metin,
                  }}
                >
                  {KURUMSAL_ARKETIP_ETIKETLERI[ark.deger]}
                </Text>
                <Ionicons
                  name={aktifMi ? 'checkbox' : 'square-outline'}
                  size={17}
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
            marginBottom: 12,
            gap: 10,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: tema.metin }}>
              Finans / Tahsilat Katmanı
            </Text>
            <Text style={{ fontSize: 11, color: tema.ikincilMetin }}>
              {finansAcik ? 'Açık (Tutar ve IBAN alanları görünür)' : 'Kapalı'}
            </Text>
          </View>
          <Switch
            value={finansAcik}
            onValueChange={setFinansAcik}
            trackColor={{ false: tema.sinir, true: seciliCerceveRengi }}
            thumbColor="#FFFFFF"
          />
        </View>

        <Text style={styles.alanEtiketi}>Katılımcıdan İstenecek Ek Bilgi</Text>
        <View style={styles.filtreSatir}>
          {UYE_KIMLIK_BASLIGI_SECENEKLERI.map((cip) => {
            const aktifMi = etiketBasligi === cip;
            return (
              <TouchableOpacity
                key={cip}
                style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                onPress={() => {
                  setEtiketBasligi(cip);
                  if (
                    cip === 'Özel Bilgi' &&
                    ozelEkBilgi.trim() === VARSAYILAN_EK_BILGI
                  ) {
                    setOzelEkBilgi('');
                  }
                }}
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
            placeholder="Örn: Plaka, Öğrenci No, Müşteri Kodu"
            placeholderTextColor={tema.solukMetin}
          />
        ) : null}

        {panel && onSessizSaatAc ? (
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => onSessizSaatAc(panel)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 13,
              paddingVertical: 11,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: tema.sinir,
              backgroundColor: tema.ikincilYuzey,
              marginTop: 12,
              gap: 10,
            }}
          >
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 9,
                backgroundColor: panel.sessiz_saat_aktif
                  ? tema.uyariYumusak
                  : tema.kart,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name={panel.sessiz_saat_aktif ? 'moon' : 'moon-outline'}
                size={15}
                color={panel.sessiz_saat_aktif ? tema.uyari : tema.ikincilMetin}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: tema.metin }}>
                Panel Sessiz Saatleri
              </Text>
              <Text style={{ fontSize: 11, color: tema.ikincilMetin }}>
                {panel.sessiz_saat_aktif
                  ? `Aktif (${saatMetniFormatla(
                      panel.sessiz_baslangic
                    )}–${saatMetniFormatla(panel.sessiz_bitis)})`
                  : 'Kapalı · Dokunarak düzenle'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={tema.solukMetin} />
          </TouchableOpacity>
        ) : null}

        {hataMesaji ? <Text style={styles.hataYazi}>{hataMesaji}</Text> : null}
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
          style={[
            styles.anaButon,
            { marginTop: 0 },
            kaydediliyor && { opacity: 0.7 },
          ]}
          onPress={() => void kaydet()}
          disabled={kaydediliyor}
        >
          <Ionicons
            name="checkmark-circle-outline"
            size={19}
            color={tema.monokromButonYazi}
          />
          <Text style={styles.anaButonYazi}>
            {kaydediliyor ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
          </Text>
        </TouchableOpacity>
      </View>
    </BottomSheetKapsayici>
  );
}
