import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  kartAltMaddeleriniGetir,
  kartAltMaddesiSil,
  kartDuzeltVeTekrarOnayaSun,
} from '../../services/veriServisi';
import {
  numaraliWhatsappMesajiGonder,
  yerelMisafirEslesmesiBul,
} from '../../services/yerelRehberServisi';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import { KartKaydi, KullaniciKaydi } from '../../types';
import {
  kullaniciDostuHataMesaji,
  misafirKartMesajiUret,
  whatsappIleDavetPaylas,
} from '../../utils/helpers';

export function bakiyeKapatmaOnayiSor(
  kalanTutarMetni: string,
  onOnayla: () => void
) {
  Alert.alert(
    'Ödenmemiş Bakiye Var',
    `Kalan ${kalanTutarMetni} tahsilat henüz işlenmedi. Ödeme işlemeden kartı kapatmak istiyor musunuz?`,
    [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Ödeme İşlemeden Kapat',
        style: 'destructive',
        onPress: onOnayla,
      },
    ]
  );
}

export function maddeSilOnayla(params: {
  maddeId: string;
  maddeBaslik: string;
  kartId: string;
  onBaslat: () => void;
  onGuncelle: (maddeler: any[]) => void;
  onBitir: () => void;
}) {
  Alert.alert(
    'Maddeyi Sil',
    `"${params.maddeBaslik}" maddesini kaldırmak istiyor musunuz?`,
    [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          params.onBaslat();
          try {
            await kartAltMaddesiSil(params.maddeId);
            const guncel = await kartAltMaddeleriniGetir(params.kartId);
            params.onGuncelle(guncel);
          } catch (e: unknown) {
            Alert.alert(
              'Silinemedi',
              kullaniciDostuHataMesaji(e, 'Madde silinemedi.')
            );
          } finally {
            params.onBitir();
          }
        },
      },
    ]
  );
}

interface KartDetayDuzeltmeKutusuProps {
  kart: KartKaydi;
  kullanici: KullaniciKaydi;
  odenenKartTutari: number;
  acikMi: boolean;
  onAcKapa: (acik: boolean) => void;
  tema: Tema;
  styles: UygulamaStilleri;
  onKartYenile?: (mesaj?: string) => Promise<void> | void;
}

export function KartDetayDuzeltmeKutusu({
  kart,
  kullanici,
  odenenKartTutari,
  acikMi,
  onAcKapa,
  tema,
  styles,
  onKartYenile,
}: KartDetayDuzeltmeKutusuProps) {
  const [baslik, setBaslik] = useState(kart.baslik);
  const [aciklama, setAciklama] = useState(kart.aciklama ?? '');
  const [tutarMetni, setTutarMetni] = useState(
    kart.tutar !== null && kart.tutar !== undefined ? String(kart.tutar) : ''
  );
  const [vadeMetni, setVadeMetni] = useState(
    (kart.vade_tarihi ?? '').slice(0, 10)
  );
  const [duzeltmeNotu, setDuzeltmeNotu] = useState('');
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [guncellendiWhatsappGoster, setGuncellendiWhatsappGoster] =
    useState(false);

  useEffect(() => {
    setBaslik(kart.baslik);
    setAciklama(kart.aciklama ?? '');
    setTutarMetni(
      kart.tutar !== null && kart.tutar !== undefined ? String(kart.tutar) : ''
    );
    setVadeMetni((kart.vade_tarihi ?? '').slice(0, 10));
    setDuzeltmeNotu('');
  }, [kart.id, kart.baslik, kart.aciklama, kart.tutar, kart.vade_tarihi]);

  useEffect(() => {
    setGuncellendiWhatsappGoster(false);
  }, [kart.id]);

  const tutarKilitli = odenenKartTutari > 0;
  const itirazliMi = kart.misafir_durum === 'itiraz_edildi';

  const kaydet = async () => {
    const temizBaslik = baslik.trim();
    if (!temizBaslik) {
      Alert.alert('Eksik Bilgi', 'Kart başlığı boş olamaz.');
      return;
    }

    let yeniTutar: number | null = kart.tutar ?? null;
    if (!tutarKilitli) {
      const temizTutar = tutarMetni.trim().replace(',', '.');
      if (temizTutar === '') {
        yeniTutar = null;
      } else {
        const parsed = Number(temizTutar);
        if (!Number.isFinite(parsed) || parsed < 0) {
          Alert.alert('Geçersiz Tutar', 'Lütfen geçerli bir tutar giriniz.');
          return;
        }
        yeniTutar = parsed;
      }
    }

    const temizVade = vadeMetni.trim();
    if (temizVade && !/^\d{4}-\d{2}-\d{2}$/.test(temizVade)) {
      Alert.alert(
        'Geçersiz Tarih',
        'Tarihi YYYY-AA-GG formatında giriniz (örn. 2026-12-25).'
      );
      return;
    }

    setKaydediliyor(true);
    try {
      await kartDuzeltVeTekrarOnayaSun({
        kartId: kart.id,
        baslik: temizBaslik,
        aciklama: aciklama.trim() || null,
        tutar: yeniTutar,
        vadeTarihi: temizVade ? `${temizVade}T00:00:00Z` : null,
        duzeltmeNotu: duzeltmeNotu.trim() || null,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onAcKapa(false);
      if (kart.misafir_erisim_kodu) {
        setGuncellendiWhatsappGoster(true);
      }
      if (onKartYenile) {
        await onKartYenile(
          itirazliMi
            ? 'Kart düzeltildi ve tekrar onaya sunuldu.'
            : 'Kart değişiklikleri kaydedildi.'
        );
      }
    } catch (e: unknown) {
      Alert.alert(
        'Kaydedilemedi',
        kullaniciDostuHataMesaji(e, 'Kart güncellenemedi.')
      );
    } finally {
      setKaydediliyor(false);
    }
  };

  const whatsappGonder = async () => {
    if (!kart.misafir_erisim_kodu) return;
    const eslesme = await yerelMisafirEslesmesiBul(kart.id).catch(() => null);
    const mesaj = misafirKartMesajiUret({
      baslik: baslik.trim() || kart.baslik,
      erisimKodu: kart.misafir_erisim_kodu,
      aliciAdi: eslesme?.yerelAd || kart.misafir_alici_adi,
      gonderenAdi: kullanici.ad_soyad,
    });
    if (eslesme?.yerelTelefon) {
      await numaraliWhatsappMesajiGonder(eslesme.yerelTelefon, mesaj);
    } else {
      await whatsappIleDavetPaylas(mesaj);
    }
  };

  if (!acikMi && !guncellendiWhatsappGoster) return null;

  return (
    <View
      testID="kart-duzeltme-kutusu"
      style={{
        backgroundColor: tema.ikincilYuzey,
        borderWidth: 1,
        borderColor: itirazliMi ? 'rgba(245, 158, 11, 0.45)' : tema.sinir,
        borderRadius: 14,
        padding: 12,
        marginBottom: 12,
        gap: 8,
      }}
    >
      {guncellendiWhatsappGoster && !acikMi ? (
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.basari }}>
            ✓ Kart güncellendi ve tekrar onaya açıldı.
          </Text>
          <TouchableOpacity
            onPress={() => void whatsappGonder()}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              paddingVertical: 10,
              paddingHorizontal: 12,
              borderRadius: 12,
              backgroundColor: '#15803D',
            }}
          >
            <Ionicons name="logo-whatsapp" size={16} color="#FFFFFF" />
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF' }}>
              Güncel Fişi WhatsApp&apos;ta Gönder
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: '800', color: tema.metin }}>
              {itirazliMi ? 'Kartı Düzelt & Tekrar Onaya Sun' : 'Kartı Düzenle'}
            </Text>
            <TouchableOpacity onPress={() => onAcKapa(false)} style={{ padding: 4 }}>
              <Ionicons name="close" size={18} color={tema.ikincilMetin} />
            </TouchableOpacity>
          </View>

          <Text style={styles.alanEtiketi}>Başlık</Text>
          <TextInput
            testID="duzeltme-baslik-girdi"
            style={[styles.girdi, { marginBottom: 0 }]}
            value={baslik}
            onChangeText={setBaslik}
            placeholder="Kart başlığı"
            placeholderTextColor={tema.placeholder}
          />

          <Text style={styles.alanEtiketi}>Açıklama</Text>
          <TextInput
            testID="duzeltme-aciklama-girdi"
            style={[styles.girdi, { marginBottom: 0, minHeight: 56 }]}
            value={aciklama}
            onChangeText={setAciklama}
            multiline
            placeholder="Açıklama (isteğe bağlı)"
            placeholderTextColor={tema.placeholder}
          />

          <Text style={styles.alanEtiketi}>Tutar ({kart.para_birimi || 'TRY'})</Text>
          <TextInput
            testID="duzeltme-tutar-girdi"
            style={[
              styles.girdi,
              { marginBottom: 0 },
              tutarKilitli && { opacity: 0.55 },
            ]}
            value={tutarMetni}
            onChangeText={setTutarMetni}
            editable={!tutarKilitli}
            keyboardType="numeric"
            placeholder="Tutar (isteğe bağlı)"
            placeholderTextColor={tema.placeholder}
          />
          {tutarKilitli ? (
            <Text style={{ fontSize: 11, color: tema.uyari, fontWeight: '600' }}>
              Ödeme işlendiği için tutar değiştirilemez.
            </Text>
          ) : null}

          <Text style={styles.alanEtiketi}>Tarih / Vade (YYYY-AA-GG)</Text>
          <TextInput
            testID="duzeltme-vade-girdi"
            style={[styles.girdi, { marginBottom: 0 }]}
            value={vadeMetni}
            onChangeText={setVadeMetni}
            placeholder="2026-12-31"
            placeholderTextColor={tema.placeholder}
          />

          <Text style={styles.alanEtiketi}>Düzeltme Notu (İsteğe Bağlı)</Text>
          <TextInput
            testID="duzeltme-not-girdi"
            style={[styles.girdi, { marginBottom: 0 }]}
            value={duzeltmeNotu}
            onChangeText={setDuzeltmeNotu}
            placeholder="Örn: Tutar güncellendi"
            placeholderTextColor={tema.placeholder}
          />

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <TouchableOpacity
              onPress={() => onAcKapa(false)}
              disabled={kaydediliyor}
              style={[
                styles.ikincilButon,
                { flex: 1, alignItems: 'center', paddingVertical: 10 },
              ]}
            >
              <Text style={styles.ikincilButonYazi}>Vazgeç</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="duzeltme-kaydet-btn"
              onPress={() => void kaydet()}
              disabled={kaydediliyor}
              style={[
                styles.monokromHapButon,
                { flex: 2, paddingVertical: 10 },
                kaydediliyor && { opacity: 0.7 },
              ]}
            >
              {kaydediliyor ? (
                <ActivityIndicator size="small" color={tema.monokromButonYazi} />
              ) : (
                <Text style={styles.monokromHapButonYazi}>
                  {itirazliMi
                    ? 'Düzelt ve Tekrar Onaya Sun'
                    : 'Değişiklikleri Kaydet'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
}
