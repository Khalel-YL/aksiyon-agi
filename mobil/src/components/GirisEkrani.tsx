import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';

interface GirisEkraniProps {
  girisModu: 'giris' | 'kayit';
  setGirisModu: (mod: 'giris' | 'kayit') => void;
  adSoyad: string;
  setAdSoyad: (deger: string) => void;
  telefon: string;
  setTelefon: (deger: string) => void;
  girisKodu: string;
  setGirisKodu: (deger: string) => void;
  yukleniyor: boolean;
  durumNotu: string;
  tema: Tema;
  styles: UygulamaStilleri;
  onGirisYap: () => void;
}

export function GirisEkrani({
  girisModu,
  setGirisModu,
  adSoyad,
  setAdSoyad,
  telefon,
  setTelefon,
  girisKodu,
  setGirisKodu,
  yukleniyor,
  durumNotu,
  tema,
  styles,
  onGirisYap,
}: GirisEkraniProps) {
  return (
    <ScrollView
      contentContainerStyle={styles.girisKutu}
      keyboardShouldPersistTaps="handled"
      overScrollMode="never"
    >
      <View style={styles.girisHeroKart}>
        <View style={styles.girisIkonKutu}>
          <Ionicons
            name="shield-checkmark-outline"
            size={26}
            color={tema.vurgu}
          />
        </View>

        <Text style={styles.girisBaslik}>Tek Telefon = Tek Kimlik</Text>
        <Text style={styles.girisAciklama}>
          Sohbetsiz, net aksiyon kartlarıyla hem bireysel ortak havuzlarını hem
          de kurumsal yıldız panellerini tek kimlikten yönet.
        </Text>

        {/* Monokrom 2'li mod seçici: Giriş Yap (varsayılan) | Hesap Oluştur */}
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: tema.ikincilYuzey,
            borderRadius: 14,
            padding: 3,
            borderWidth: 1,
            borderColor: tema.sinir,
            marginBottom: 14,
            gap: 4,
          }}
        >
          {(
            [
              ['giris', 'Giriş Yap'],
              ['kayit', 'Hesap Oluştur'],
            ] as const
          ).map(([kod, etiket]) => {
            const aktifMi = girisModu === kod;
            return (
              <TouchableOpacity
                key={kod}
                activeOpacity={0.82}
                disabled={yukleniyor}
                onPress={() => setGirisModu(kod)}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: 11,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: aktifMi
                    ? tema.monokromButonZemin
                    : 'transparent',
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '700',
                    color: aktifMi
                      ? tema.monokromButonYazi
                      : tema.ikincilMetin,
                  }}
                >
                  {etiket}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {girisModu === 'kayit' ? (
          <>
            <Text style={styles.alanEtiketi}>Ad Soyad</Text>
            <TextInput
              style={styles.girdi}
              value={adSoyad}
              onChangeText={setAdSoyad}
              placeholder="Adınız Soyadınız"
              placeholderTextColor={tema.placeholder}
            />
          </>
        ) : null}

        <Text style={styles.alanEtiketi}>Telefon Numarası</Text>
        <TextInput
          style={styles.girdi}
          value={telefon}
          onChangeText={setTelefon}
          placeholder="+905000000000"
          placeholderTextColor={tema.placeholder}
          keyboardType="phone-pad"
        />

        <Text style={styles.alanEtiketi}>Geliştirme Giriş Kodu (6 hane)</Text>
        <TextInput
          style={styles.girdi}
          value={girisKodu}
          onChangeText={setGirisKodu}
          placeholder="123456"
          placeholderTextColor={tema.placeholder}
          keyboardType="number-pad"
        />

        <TouchableOpacity
          style={[styles.anaButon, yukleniyor && { opacity: 0.7 }]}
          onPress={onGirisYap}
          disabled={yukleniyor}
        >
          {yukleniyor ? (
            <ActivityIndicator color={tema.monokromButonYazi} />
          ) : (
            <>
              <Ionicons
                name="arrow-forward-circle-outline"
                size={20}
                color={tema.monokromButonYazi}
              />
              <Text style={styles.anaButonYazi}>
                {girisModu === 'giris' ? 'Giriş Yap' : 'Hesap Oluştur'}
              </Text>
            </>
          )}
        </TouchableOpacity>

        {durumNotu ? (
          <View style={styles.notKutusu}>
            <Ionicons
              name="information-circle-outline"
              size={18}
              color={tema.vurgu}
            />
            <Text style={styles.notYazi}>{durumNotu}</Text>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}
