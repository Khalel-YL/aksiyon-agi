import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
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
  const [sifreGorunur, setSifreGorunur] = useState(false);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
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

        <Text style={styles.alanEtiketi}>Şifre</Text>
        <View
          style={[
            styles.girdi,
            {
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 0,
              paddingRight: 8,
            },
          ]}
        >
          <TextInput
            style={{
              flex: 1,
              color: tema.metin,
              fontSize: 15,
              paddingVertical: 12,
            }}
            value={girisKodu}
            onChangeText={setGirisKodu}
            placeholder="En az 6 karakter şifreniz"
            placeholderTextColor={tema.placeholder}
            secureTextEntry={!sifreGorunur}
            keyboardType="default"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TouchableOpacity
            testID="sifre-gorunurluk-buton"
            accessibilityLabel={sifreGorunur ? 'Şifreyi gizle' : 'Şifreyi göster'}
            onPress={() => setSifreGorunur((onceki) => !onceki)}
            style={{ padding: 6 }}
          >
            <Ionicons
              name={sifreGorunur ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={tema.ikincilMetin}
            />
          </TouchableOpacity>
        </View>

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
    </KeyboardAvoidingView>
  );
}

interface OturumDurumGorunumuProps {
  oturumYukleniyor: boolean;
  oturumHatasi: string | null;
  yukleniyor: boolean;
  tema: Tema;
  styles: UygulamaStilleri;
  onYenidenDene: () => void;
  onCikisYap: () => void;
}

export function OturumDurumGorunumu({
  oturumYukleniyor,
  oturumHatasi,
  yukleniyor,
  tema,
  styles,
  onYenidenDene,
  onCikisYap,
}: OturumDurumGorunumuProps) {
  if (oturumYukleniyor) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 28,
          gap: 14,
        }}
      >
        <View style={styles.girisIkonKutu}>
          <Ionicons name="shield-checkmark-outline" size={26} color={tema.vurgu} />
        </View>
        <ActivityIndicator size="small" color={tema.vurgu} />
        <Text style={styles.panelEtiket}>Oturum yükleniyor...</Text>
      </View>
    );
  }

  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 24,
      }}
    >
      <View style={[styles.bosModKart, { width: '100%' }]}>
        <View style={styles.bosModIkonDaire}>
          <Ionicons name="cloud-offline-outline" size={24} color={tema.uyari} />
        </View>
        <Text style={styles.bosModBaslik}>Oturum Hazırlanamadı</Text>
        <Text style={styles.bosModAciklama}>
          {oturumHatasi ||
            'Geçici bağlantı sorunu nedeniyle profiliniz yüklenemedi. Oturumunuz korunuyor.'}
        </Text>
        <TouchableOpacity
          style={[styles.anaButon, yukleniyor && { opacity: 0.7 }]}
          disabled={yukleniyor}
          onPress={onYenidenDene}
        >
          {yukleniyor ? (
            <ActivityIndicator color={tema.monokromButonYazi} />
          ) : (
            <>
              <Ionicons name="refresh-outline" size={18} color={tema.monokromButonYazi} />
              <Text style={styles.anaButonYazi}>Yeniden Dene</Text>
            </>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.ikincilButon, { marginTop: 10, width: '100%' }]}
          disabled={yukleniyor}
          onPress={onCikisYap}
        >
          <Text style={[styles.ikincilButonYazi, { color: tema.hata }]}>Oturumu Kapat</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
