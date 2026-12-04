import { Ionicons } from '@expo/vector-icons';
import React, { ComponentRef, RefObject, useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  davetOnizlemeGetirRpc,
  panelKodOnizleRpc,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  BAG_TIPI_ETIKETLERI,
  DavetOnizleme,
  PanelKodOnizleme,
} from '../types';
import {
  davetKalanSureBicimle,
  davetKoduAyristir,
  kullaniciDostuHataMesaji,
  sureliDavetKoduMu,
} from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';
import { QrTarayiciModali } from './QrTarayiciModali';

export interface PaneleKatilGirdisi {
  kod: string;
  sapkaEtiketi: string;
}

interface KodaGoreKatilModaliProps {
  acikMi: boolean;
  kullaniciId: string | undefined;
  baslangicKodu?: string | null;
  yukleniyor: boolean;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
  onKatil: (girdi: PaneleKatilGirdisi) => Promise<void>;
  onSureliDavetKatil?: (
    davetKodu: string,
    sapkaEtiketi: string
  ) => Promise<void>;
}

export function KodaGoreKatilModali({
  acikMi,
  kullaniciId,
  baslangicKodu,
  yukleniyor,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onKatil,
  onSureliDavetKatil,
}: KodaGoreKatilModaliProps) {
  const [katilKodu, setKatilKodu] = useState('');
  const [sapkaEtiketi, setSapkaEtiketi] = useState('');
  const [onizleme, setOnizleme] = useState<PanelKodOnizleme | null>(null);
  const [davetOnizleme, setDavetOnizleme] = useState<DavetOnizleme | null>(
    null
  );
  const [onizlemeYukleniyor, setOnizlemeYukleniyor] = useState(false);
  const [onizlemeMesaji, setOnizlemeMesaji] = useState('');
  const [katilHatasi, setKatilHatasi] = useState('');
  const [qrTarayiciAcik, setQrTarayiciAcik] = useState(false);

  useEffect(() => {
    setKatilKodu('');
    setSapkaEtiketi('');
    setOnizleme(null);
    setDavetOnizleme(null);
    setOnizlemeMesaji('');
    setKatilHatasi('');
    setQrTarayiciAcik(false);
  }, [kullaniciId]);

  useEffect(() => {
    if (acikMi) {
      setKatilHatasi('');
      if (baslangicKodu && baslangicKodu.trim()) {
        setKatilKodu(davetKoduAyristir(baslangicKodu));
      }
    }
  }, [acikMi, baslangicKodu]);

  const koduKontrolEt = useCallback(async (hamKod: string) => {
    const temizKod = davetKoduAyristir(hamKod);
    if (!temizKod) {
      setOnizleme(null);
      setDavetOnizleme(null);
      setOnizlemeMesaji('Kontrol etmek için davet kodunu yaz.');
      return;
    }

    setOnizlemeYukleniyor(true);
    setOnizlemeMesaji('');
    try {
      if (sureliDavetKoduMu(temizKod)) {
        const sonuc = await davetOnizlemeGetirRpc(temizKod);
        setDavetOnizleme(sonuc);
        setOnizleme(null);
        setOnizlemeMesaji('');
      } else {
        const sonuc = await panelKodOnizleRpc(temizKod);
        setDavetOnizleme(null);
        if (sonuc) {
          setOnizleme(sonuc);
          setOnizlemeMesaji('');
        } else {
          setOnizleme(null);
          setOnizlemeMesaji('Bu koda ait aktif bir panel bulunamadı.');
        }
      }
    } catch (e: unknown) {
      setOnizleme(null);
      setDavetOnizleme(null);
      setOnizlemeMesaji(
        kullaniciDostuHataMesaji(e, 'Davet kodu kontrol edilemedi.')
      );
    } finally {
      setOnizlemeYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    if (!acikMi) return;
    const temizKod = davetKoduAyristir(katilKodu);
    if (temizKod.length < 6) {
      setOnizleme(null);
      setDavetOnizleme(null);
      setOnizlemeMesaji('');
      return;
    }

    const zamanlayici = setTimeout(() => {
      koduKontrolEt(temizKod);
    }, 350);

    return () => clearTimeout(zamanlayici);
  }, [acikMi, katilKodu, koduKontrolEt]);

  const zorunluEtiketBasligi = davetOnizleme
    ? davetOnizleme.sapka_etiketi_zorunlu
      ? davetOnizleme.sapka_etiketi_ornek?.trim() || 'Birim / Şapka Etiketi'
      : null
    : onizleme?.etiket_basligi &&
      onizleme.etiket_basligi.trim() &&
      onizleme.etiket_basligi.trim().toLowerCase() !== 'isteğe bağlı'
    ? onizleme.etiket_basligi.trim()
    : null;

  const formuGonder = async () => {
    if (!kullaniciId) return;
    const temizKod = davetKoduAyristir(katilKodu);
    if (!temizKod) {
      setKatilHatasi('Lütfen davet veya panel kodunu gir (örnek: EV-4821).');
      return;
    }

    if (
      zorunluEtiketBasligi &&
      !davetOnizleme?.zaten_uye &&
      !sapkaEtiketi.trim()
    ) {
      setKatilHatasi(`Lütfen "${zorunluEtiketBasligi}" bilgisini gir.`);
      return;
    }

    try {
      if (sureliDavetKoduMu(temizKod) && onSureliDavetKatil) {
        await onSureliDavetKatil(temizKod, sapkaEtiketi.trim());
      } else {
        await onKatil({
          kod: temizKod,
          sapkaEtiketi: sapkaEtiketi.trim(),
        });
      }
      setKatilKodu('');
      setSapkaEtiketi('');
      setOnizleme(null);
      setDavetOnizleme(null);
      setOnizlemeMesaji('');
      setKatilHatasi('');
    } catch (e: unknown) {
      setKatilHatasi(kullaniciDostuHataMesaji(e, 'Panele katılınamadı.'));
    }
  };

  const aktifTip = davetOnizleme?.panel_tipi ?? onizleme?.bag_tipi;
  const yildizPanelMi = aktifTip === 'yildiz_panel';

  return (
    <>
      <BottomSheetKapsayici
        acikMi={acikMi && !qrTarayiciAcik}
        onKapat={onKapat}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        klavyeKorumali
      >
      <View style={styles.modalUst}>
        <Text style={styles.modalBaslik}>Kod ile Panele Katıl</Text>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <TouchableOpacity
          style={[
            styles.ikincilButon,
            {
              width: '100%',
              marginBottom: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              borderColor: tema.sinir,
            },
          ]}
          onPress={() => setQrTarayiciAcik(true)}
        >
          <Ionicons name="qr-code-outline" size={18} color={tema.metin} />
          <Text style={[styles.ikincilButonYazi, { color: tema.metin }]}>
            Kamera ile QR Okut
          </Text>
        </TouchableOpacity>

        <Text style={styles.alanEtiketi}>1. Panel veya Davet Kodu</Text>
        <View style={styles.kodKontrolSatir}>
          <TextInput
            style={[styles.girdi, styles.kodKontrolGirdi]}
            value={katilKodu}
            onChangeText={(m) => {
              setKatilKodu(m.toUpperCase());
              if (katilHatasi) setKatilHatasi('');
            }}
            placeholder="Örn: EV-4821"
            placeholderTextColor={tema.placeholder}
            autoCapitalize="characters"
          />
          <TouchableOpacity
            style={styles.kodKontrolButon}
            onPress={() => koduKontrolEt(katilKodu)}
            disabled={onizlemeYukleniyor}
          >
            {onizlemeYukleniyor ? (
              <ActivityIndicator size="small" color={tema.vurgu} />
            ) : (
              <Text style={styles.kodKontrolButonYazi}>Kodu Kontrol Et</Text>
            )}
          </TouchableOpacity>
        </View>

        {davetOnizleme ? (
          <View style={styles.onizlemeKutu}>
            <View style={styles.kartUst}>
              <Text style={styles.onizlemeBaslik}>
                {davetOnizleme.panel_adi}
              </Text>
              <View
                style={[
                  styles.bagTipiRozet,
                  yildizPanelMi ? styles.yildizRozet : styles.ortakHavuzRozet,
                ]}
              >
                <Text
                  style={[
                    styles.bagTipiRozetYazi,
                    yildizPanelMi
                      ? styles.yildizRozetYazi
                      : styles.ortakHavuzRozetYazi,
                  ]}
                >
                  {BAG_TIPI_ETIKETLERI[davetOnizleme.panel_tipi] ??
                    davetOnizleme.panel_tipi}
                </Text>
              </View>
            </View>
            <Text style={styles.onizlemeMeta}>
              {yildizPanelMi
                ? 'Yıldız Panel: Diğer üyeler birbirini görmez, yalnızca yönetimle iletişim kurulur.'
                : 'Ortak Havuz: Paneldeki üyeler birbirini görebilir.'}
            </Text>
            <Text style={styles.onizlemeMeta}>
              Kalan Süre:{' '}
              <Text style={styles.kodVurgu}>
                {davetKalanSureBicimle(davetOnizleme.bitis_tarihi).etiket}
              </Text>
              {davetOnizleme.etiket ? ` • ${davetOnizleme.etiket}` : ''}
            </Text>
            {davetOnizleme.zaten_uye ? (
              <Text
                style={[
                  styles.onizlemeMeta,
                  { color: tema.basari, fontWeight: '700' },
                ]}
              >
                Bu panelin zaten aktif üyesisin.
              </Text>
            ) : (
              <Text style={styles.onizlemeMeta}>
                İstenen Bilgi:{' '}
                <Text style={styles.kodVurgu}>
                  {zorunluEtiketBasligi ?? 'İsteğe Bağlı'}
                </Text>
              </Text>
            )}
          </View>
        ) : onizleme ? (
          <View style={styles.onizlemeKutu}>
            <View style={styles.kartUst}>
              <Text style={styles.onizlemeBaslik}>{onizleme.ad}</Text>
              <View
                style={[
                  styles.bagTipiRozet,
                  yildizPanelMi ? styles.yildizRozet : styles.ortakHavuzRozet,
                ]}
              >
                <Text
                  style={[
                    styles.bagTipiRozetYazi,
                    yildizPanelMi
                      ? styles.yildizRozetYazi
                      : styles.ortakHavuzRozetYazi,
                  ]}
                >
                  {BAG_TIPI_ETIKETLERI[onizleme.bag_tipi] ?? onizleme.bag_tipi}
                </Text>
              </View>
            </View>
            <Text style={styles.onizlemeMeta}>
              {yildizPanelMi
                ? 'Yıldız Panel: Diğer üyeler birbirini görmez, yalnızca yönetimle iletişim kurulur.'
                : 'Ortak Havuz: Paneldeki üyeler birbirini görebilir.'}
            </Text>
            <Text style={styles.onizlemeMeta}>
              İstenen Bilgi:{' '}
              <Text style={styles.kodVurgu}>
                {zorunluEtiketBasligi ?? 'İsteğe Bağlı'}
              </Text>
            </Text>
          </View>
        ) : onizlemeMesaji ? (
          <View style={[styles.bilgiSeridi, { marginBottom: 14 }]}>
            <Ionicons
              name="information-circle-outline"
              size={17}
              color={tema.solukMetin}
            />
            <Text style={styles.bilgiSeridiYazi}>{onizlemeMesaji}</Text>
          </View>
        ) : null}

        <Text style={styles.alanEtiketi}>
          {zorunluEtiketBasligi
            ? `2. ${zorunluEtiketBasligi} *`
            : '2. Birim / Şapka Etiketi (İsteğe Bağlı)'}
        </Text>
        <TextInput
          style={styles.girdi}
          value={sapkaEtiketi}
          onChangeText={(m) => {
            setSapkaEtiketi(m);
            if (katilHatasi) setKatilHatasi('');
          }}
          placeholder={
            zorunluEtiketBasligi
              ? `Örn: ${zorunluEtiketBasligi} bilgisini yazın`
              : 'Örn: Daire 14, Firma Adı, Öğrenci Adı'
          }
          placeholderTextColor={tema.placeholder}
        />

        {katilHatasi ? (
          <Text style={styles.hataYazi}>{katilHatasi}</Text>
        ) : null}

        <TouchableOpacity
          style={[styles.anaButon, yukleniyor && { opacity: 0.7 }]}
          onPress={formuGonder}
          disabled={yukleniyor}
        >
          <Ionicons
            name="enter-outline"
            size={19}
            color={tema.monokromButonYazi}
          />
          <Text style={styles.anaButonYazi}>
            {yukleniyor ? 'Katılınıyor...' : 'Panele Katıl'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </BottomSheetKapsayici>

      <QrTarayiciModali
        acikMi={qrTarayiciAcik}
        tema={tema}
        onKapat={() => setQrTarayiciAcik(false)}
        onKodOkundu={(okunanKod) => {
          setQrTarayiciAcik(false);
          setKatilKodu(okunanKod);
          setKatilHatasi('');
          koduKontrolEt(okunanKod);
        }}
      />
    </>
  );
}
