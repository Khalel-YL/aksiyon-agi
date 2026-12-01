import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { panelKodOnizleRpc } from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import { BAG_TIPI_ETIKETLERI, PanelKodOnizleme } from '../types';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

export interface PaneleKatilGirdisi {
  kod: string;
  sapkaEtiketi: string;
}

interface KodaGoreKatilModaliProps {
  acikMi: boolean;
  kullaniciId: string | undefined;
  yukleniyor: boolean;
  tema: Tema;
  styles: UygulamaStilleri;
  onKapat: () => void;
  onKatil: (girdi: PaneleKatilGirdisi) => Promise<void>;
}

export function KodaGoreKatilModali({
  acikMi,
  kullaniciId,
  yukleniyor,
  tema,
  styles,
  onKapat,
  onKatil,
}: KodaGoreKatilModaliProps) {
  const [katilKodu, setKatilKodu] = useState('');
  const [sapkaEtiketi, setSapkaEtiketi] = useState('');
  const [onizleme, setOnizleme] = useState<PanelKodOnizleme | null>(null);
  const [onizlemeYukleniyor, setOnizlemeYukleniyor] = useState(false);
  const [onizlemeMesaji, setOnizlemeMesaji] = useState('');
  const [katilHatasi, setKatilHatasi] = useState('');

  useEffect(() => {
    setKatilKodu('');
    setSapkaEtiketi('');
    setOnizleme(null);
    setOnizlemeMesaji('');
    setKatilHatasi('');
  }, [kullaniciId]);

  useEffect(() => {
    if (acikMi) {
      setKatilHatasi('');
    }
  }, [acikMi]);

  const koduKontrolEt = useCallback(async (hamKod: string) => {
    const temizKod = hamKod.trim().toUpperCase();
    if (!temizKod) {
      setOnizleme(null);
      setOnizlemeMesaji('Kontrol etmek için davet kodunu yaz.');
      return;
    }

    setOnizlemeYukleniyor(true);
    setOnizlemeMesaji('');
    try {
      const sonuc = await panelKodOnizleRpc(temizKod);
      if (sonuc) {
        setOnizleme(sonuc);
        setOnizlemeMesaji('');
      } else {
        setOnizleme(null);
        setOnizlemeMesaji('Bu koda ait aktif bir panel bulunamadı.');
      }
    } catch (e: any) {
      setOnizleme(null);
      setOnizlemeMesaji('Kod önizlenemedi: ' + (e?.message ?? String(e)));
    } finally {
      setOnizlemeYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    if (!acikMi) return;
    const temizKod = katilKodu.trim().toUpperCase();
    if (temizKod.length < 6) {
      setOnizleme(null);
      setOnizlemeMesaji('');
      return;
    }

    const zamanlayici = setTimeout(() => {
      koduKontrolEt(temizKod);
    }, 350);

    return () => clearTimeout(zamanlayici);
  }, [acikMi, katilKodu, koduKontrolEt]);

  const zorunluEtiketBasligi =
    onizleme?.etiket_basligi &&
    onizleme.etiket_basligi.trim() &&
    onizleme.etiket_basligi.trim().toLowerCase() !== 'isteğe bağlı'
      ? onizleme.etiket_basligi.trim()
      : null;

  const formuGonder = async () => {
    if (!kullaniciId) return;
    const temizKod = katilKodu.trim().toUpperCase();
    if (!temizKod) {
      setKatilHatasi('Lütfen panel kodunu gir (örnek: EV-4821).');
      return;
    }

    if (zorunluEtiketBasligi && !sapkaEtiketi.trim()) {
      setKatilHatasi(`Lütfen "${zorunluEtiketBasligi}" bilgisini gir.`);
      return;
    }

    try {
      await onKatil({
        kod: temizKod,
        sapkaEtiketi: sapkaEtiketi.trim(),
      });
      setKatilKodu('');
      setSapkaEtiketi('');
      setOnizleme(null);
      setOnizlemeMesaji('');
      setKatilHatasi('');
    } catch (e: any) {
      setKatilHatasi(e?.message ?? 'Panele katılınamadı.');
    }
  };

  const yildizPanelMi = onizleme?.bag_tipi === 'yildiz_panel';

  return (
    <BottomSheetKapsayici
      acikMi={acikMi}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      klavyeKorumali
    >
      <View style={styles.modalUst}>
        <Text style={styles.modalBaslik}>Kod ile Panele Katıl</Text>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.alanEtiketi}>1. Panel Davet Kodu</Text>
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

        {onizleme ? (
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
  );
}
