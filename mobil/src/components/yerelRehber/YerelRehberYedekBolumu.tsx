import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import {
  Share,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  yerelRehberYedekOlustur,
  yerelRehberYedektenGeriYukle,
} from '../../services/yerelRehberServisi';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';

interface YerelRehberYedekBolumuProps {
  panelId: string;
  tema: Tema;
  styles: UygulamaStilleri;
  onGeriYuklendi: () => Promise<void>;
  onBilgiNotu?: (mesaj: string) => void;
}

export function YerelRehberYedekBolumu({
  panelId,
  tema,
  styles,
  onGeriYuklendi,
  onBilgiNotu,
}: YerelRehberYedekBolumuProps) {
  const [yedekParola, setYedekParola] = useState('');
  const [geriYukleMetni, setGeriYukleMetni] = useState('');
  const [geriYukleParola, setGeriYukleParola] = useState('');
  const [islemde, setIslemde] = useState(false);
  const [mesaj, setMesaj] = useState<{ tip: 'basari' | 'hata'; metin: string } | null>(
    null
  );

  const yedekPaylasVeKopyala = async () => {
    if (islemde) return;
    setMesaj(null);
    if (yedekParola.trim().length < 6) {
      setMesaj({
        tip: 'hata',
        metin: 'Lütfen yedekleme için en az 6 karakterlik bir parola belirleyin.',
      });
      return;
    }
    setIslemde(true);
    try {
      const sonuc = await yerelRehberYedekOlustur(panelId, yedekParola);
      await Clipboard.setStringAsync(sonuc.sifreliMetin);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      const bilgi = `${sonuc.kisiSayisi} kişi ve ${sonuc.eslesmeSayisi} kart eşleşmesi şifrelenip panoya kopyalandı.`;
      setMesaj({ tip: 'basari', metin: bilgi });
      onBilgiNotu?.(bilgi);
      try {
        await Share.share({
          message: sonuc.sifreliMetin,
          title: 'Aksiyon Ağı — Şifreli Rehber Yedeği',
        });
      } catch {
        // Paylaşım penceresi kapatılsa bile pano kopyası hazır
      }
    } catch (e: any) {
      setMesaj({
        tip: 'hata',
        metin: e?.message ?? 'Yedek oluşturulamadı.',
      });
    } finally {
      setIslemde(false);
    }
  };

  const yedektenGeriYukle = async () => {
    if (islemde) return;
    setMesaj(null);
    if (!geriYukleMetni.trim()) {
      setMesaj({ tip: 'hata', metin: 'Lütfen şifreli yedek metnini yapıştırın.' });
      return;
    }
    if (geriYukleParola.trim().length < 6) {
      setMesaj({ tip: 'hata', metin: 'Lütfen yedek parolanızı girin.' });
      return;
    }
    setIslemde(true);
    try {
      const sonuc = await yerelRehberYedektenGeriYukle(
        panelId,
        geriYukleMetni,
        geriYukleParola
      );
      await onGeriYuklendi();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      const bilgi = `Geri yükleme tamamlandı: ${sonuc.eklenenKisi} yeni kişi, ${sonuc.eklenenEslesme} yeni kart eşleşmesi eklendi.`;
      setMesaj({ tip: 'basari', metin: bilgi });
      setGeriYukleMetni('');
      setGeriYukleParola('');
      onBilgiNotu?.(bilgi);
    } catch (e: any) {
      setMesaj({
        tip: 'hata',
        metin: e?.message ?? 'Parola hatalı veya yedek metni bozulmuş.',
      });
    } finally {
      setIslemde(false);
    }
  };

  return (
    <View style={{ gap: 12, paddingBottom: 16 }}>
      <View
        style={{
          padding: 12,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: tema.sinir,
          backgroundColor: tema.ikincilYuzey,
          gap: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="lock-closed-outline" size={16} color={tema.vurgu} />
          <Text style={{ fontSize: 13.5, fontWeight: '800', color: tema.metin }}>
            Şifreli Yedek Oluştur
          </Text>
        </View>
        <Text style={{ fontSize: 12, color: tema.ikincilMetin, lineHeight: 17 }}>
          Yeni telefona geçerken bu metni ve parolanızı saklayın. Yedek yalnızca cihazınızda parolanızla şifrelenir.
        </Text>
        <TextInput
          style={styles.girdi}
          value={yedekParola}
          onChangeText={setYedekParola}
          placeholder="Yedekleme parolası (en az 6 karakter)"
          placeholderTextColor={tema.placeholder}
          secureTextEntry
          autoCapitalize="none"
        />
        <TouchableOpacity
          testID="yedek-paylas-buton"
          disabled={islemde}
          onPress={() => void yedekPaylasVeKopyala()}
          style={[styles.monokromHapButon, { paddingVertical: 11 }]}
        >
          <Text style={styles.monokromHapButonYazi}>
            Şifreli Yedeği Paylaş / Kopyala
          </Text>
        </TouchableOpacity>
      </View>

      <View
        style={{
          padding: 12,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: tema.sinir,
          backgroundColor: tema.ikincilYuzey,
          gap: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="cloud-download-outline" size={16} color={tema.vurgu} />
          <Text style={{ fontSize: 13.5, fontWeight: '800', color: tema.metin }}>
            Şifreli Yedekten Geri Yükle
          </Text>
        </View>
        <Text style={{ fontSize: 12, color: tema.ikincilMetin, lineHeight: 17 }}>
          Mevcut kayıtlarınız silinmez; yedekteki eksik kişiler ve eşleşmeler güvenle birleştirilir.
        </Text>
        <TextInput
          style={[styles.girdi, { minHeight: 74, textAlignVertical: 'top' }]}
          value={geriYukleMetni}
          onChangeText={setGeriYukleMetni}
          placeholder="AKSIYON-YEDEK-V1.... metnini yapıştırın"
          placeholderTextColor={tema.placeholder}
          multiline
          autoCapitalize="none"
        />
        <TextInput
          style={styles.girdi}
          value={geriYukleParola}
          onChangeText={setGeriYukleParola}
          placeholder="Yedek parolası"
          placeholderTextColor={tema.placeholder}
          secureTextEntry
          autoCapitalize="none"
        />
        <TouchableOpacity
          testID="yedek-geri-yukle-buton"
          disabled={islemde}
          onPress={() => void yedektenGeriYukle()}
          style={[styles.ikincilButon, { paddingVertical: 11 }]}
        >
          <Text style={styles.ikincilButonYazi}>Geri Yükle</Text>
        </TouchableOpacity>
      </View>

      {mesaj ? (
        <View
          style={{
            padding: 11,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: mesaj.tip === 'hata' ? tema.hata : tema.basari,
            backgroundColor:
              mesaj.tip === 'hata' ? tema.hataYumusak : tema.basariYumusak,
          }}
        >
          <Text
            style={{
              fontSize: 12.5,
              fontWeight: '700',
              color: mesaj.tip === 'hata' ? tema.hata : tema.basari,
            }}
          >
            {mesaj.metin}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
