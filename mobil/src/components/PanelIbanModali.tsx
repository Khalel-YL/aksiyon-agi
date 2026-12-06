import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  panelTahsilatBilgisiGuncelleRpc,
  panelTahsilatOzetiGetirRpc,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import { PanelGorunumu, TopluTahsilatOzeti } from '../types';
import {
  ibanBicimle,
  ibanTemizle,
  kullaniciDostuHataMesaji,
  tarihKisaBicimle,
  trIbanGecerliMi,
  tutarBicimle,
  vadeDurumuHesapla,
} from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface PanelIbanModaliProps {
  panel: PanelGorunumu | null;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: React.RefObject<any>;
  onKapat: () => void;
  onGuncellendi: (mesaj: string) => Promise<void>;
}

export function PanelIbanModali({
  panel,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onGuncellendi,
}: PanelIbanModaliProps) {
  const [bankaAdi, setBankaAdi] = useState('');
  const [aliciAdi, setAliciAdi] = useState('');
  const [iban, setIban] = useState('');
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState('');

  const [ozetler, setOzetler] = useState<TopluTahsilatOzeti[]>([]);
  const [ozetYukleniyor, setOzetYukleniyor] = useState(false);
  const [ozetHata, setOzetHata] = useState('');

  useEffect(() => {
    if (!panel) {
      setHata('');
      setOzetler([]);
      setOzetHata('');
      return;
    }
    setBankaAdi(panel.varsayilan_banka_adi ?? '');
    setAliciAdi(panel.varsayilan_alici_adi ?? '');
    setIban(ibanBicimle(panel.varsayilan_iban ?? ''));
    setHata('');

    let iptal = false;
    setOzetYukleniyor(true);
    setOzetHata('');

    panelTahsilatOzetiGetirRpc(panel.id)
      .then((liste) => {
        if (!iptal) setOzetler(liste);
      })
      .catch((e: unknown) => {
        if (!iptal) {
          setOzetler([]);
          setOzetHata(
            kullaniciDostuHataMesaji(e, 'Tahsilat özeti alınamadı.')
          );
        }
      })
      .finally(() => {
        if (!iptal) setOzetYukleniyor(false);
      });

    return () => {
      iptal = true;
    };
  }, [panel]);

  const ibanDegisti = (metin: string) => {
    const temiz = ibanTemizle(metin).slice(0, 26);
    setIban(ibanBicimle(temiz));
  };

  const kaydet = async () => {
    if (!panel || kaydediliyor) return;
    const temizIban = ibanTemizle(iban);

    if (temizIban && !trIbanGecerliMi(temizIban)) {
      setHata('TR IBAN 26 karakter olmalıdır (TR + 24 rakam).');
      return;
    }
    if (temizIban && !aliciAdi.trim()) {
      setHata('IBAN tanımlarken alıcı adını da giriniz.');
      return;
    }

    setHata('');
    setKaydediliyor(true);
    try {
      await panelTahsilatBilgisiGuncelleRpc(
        panel.id,
        temizIban,
        aliciAdi,
        bankaAdi
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await onGuncellendi(
        temizIban
          ? `"${panel.ad}" için tahsilat IBAN bilgisi kaydedildi.`
          : `"${panel.ad}" için IBAN bilgisi temizlendi.`
      );
      onKapat();
    } catch (e: unknown) {
      setHata(kullaniciDostuHataMesaji(e, 'IBAN bilgisi kaydedilemedi.'));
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
      <View style={styles.modalUst}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.modalBaslik} numberOfLines={1}>
            {panel?.ad ?? 'Panel'} — Tahsilat & IBAN
          </Text>
          <Text style={styles.panelEtiket}>
            Varsayılan ödeme hesabı ve toplu tahsilat takibi
          </Text>
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: 480 }}
      >
        {ozetYukleniyor ? (
          <View style={styles.uyeYuklemeSatir}>
            <ActivityIndicator size="small" color={tema.vurgu} />
            <Text style={styles.panelEtiket}>Tahsilat özeti yükleniyor...</Text>
          </View>
        ) : ozetHata ? null : ozetler.length > 0 ? (
          <View style={{ marginBottom: 18 }}>
            <Text style={styles.alanEtiketi}>Tahsilat Takip Özeti</Text>
            {ozetler.map((ozet) => {
              const oran =
                ozet.toplam_kisi > 0
                  ? Math.min(100, Math.round((ozet.tamamlanan_kisi / ozet.toplam_kisi) * 100))
                  : 0;
              const vadeBilgi = vadeDurumuHesapla(ozet.vade_tarihi);

              return (
                <View
                  key={ozet.toplu_dagitim_id}
                  style={{
                    backgroundColor: tema.ikincilYuzey,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                    borderRadius: 16,
                    padding: 13,
                    marginBottom: 10,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <Text
                      style={{
                        flex: 1,
                        fontSize: 14,
                        fontWeight: '700',
                        color: tema.metin,
                      }}
                      numberOfLines={1}
                    >
                      {ozet.baslik}
                    </Text>
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: tema.basari,
                      }}
                    >
                      {tutarBicimle(ozet.tahsil_edilen_tutar, ozet.para_birimi)} /{' '}
                      {tutarBicimle(ozet.toplam_tutar, ozet.para_birimi)}
                    </Text>
                  </View>

                  <View
                    style={{
                      height: 6,
                      borderRadius: 999,
                      backgroundColor: tema.sinir,
                      overflow: 'hidden',
                      marginTop: 10,
                      marginBottom: 8,
                    }}
                  >
                    <View
                      style={{
                        width: `${oran}%`,
                        height: '100%',
                        borderRadius: 999,
                        backgroundColor: tema.basari,
                      }}
                    />
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 6,
                    }}
                  >
                    <Text style={{ fontSize: 12, color: tema.ikincilMetin }}>
                      {ozet.tamamlanan_kisi}/{ozet.toplam_kisi} kişi ödedi
                      {ozet.teyit_bekleyen_kisi > 0
                        ? ` • ${ozet.teyit_bekleyen_kisi} teyit bekliyor`
                        : ''}
                    </Text>
                    {ozet.vade_tarihi ? (
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '600',
                          color: vadeBilgi?.geciktiMi
                            ? tema.hata
                            : tema.solukMetin,
                        }}
                      >
                        Vade: {tarihKisaBicimle(ozet.vade_tarihi)}
                        {vadeBilgi ? ` (${vadeBilgi.etiket})` : ''}
                      </Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        <Text style={styles.alanEtiketi}>Banka Adı</Text>
        <TextInput
          style={styles.girdi}
          placeholder="Örn: Ziraat Bankası, Garanti BBVA"
          placeholderTextColor={tema.placeholder}
          value={bankaAdi}
          onChangeText={setBankaAdi}
        />

        <Text style={styles.alanEtiketi}>Alıcı Adı / Ünvanı</Text>
        <TextInput
          style={styles.girdi}
          placeholder="Örn: Güneş Sitesi Yönetimi"
          placeholderTextColor={tema.placeholder}
          value={aliciAdi}
          onChangeText={setAliciAdi}
        />

        <Text style={styles.alanEtiketi}>Varsayılan TR IBAN</Text>
        <TextInput
          style={styles.girdi}
          placeholder="TR00 0000 0000 0000 0000 0000 00"
          placeholderTextColor={tema.placeholder}
          autoCapitalize="characters"
          value={iban}
          onChangeText={ibanDegisti}
        />

        {hata ? <Text style={styles.hataYazi}>{hata}</Text> : null}

        <TouchableOpacity
          style={styles.anaButon}
          onPress={kaydet}
          disabled={kaydediliyor}
        >
          {kaydediliyor ? (
            <ActivityIndicator size="small" color={tema.monokromButonYazi} />
          ) : (
            <Text style={styles.anaButonYazi}>IBAN Bilgilerini Kaydet</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </BottomSheetKapsayici>
  );
}
