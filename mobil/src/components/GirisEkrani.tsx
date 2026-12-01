import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { styles } from '../styles';

interface GirisEkraniProps {
  adSoyad: string;
  setAdSoyad: (deger: string) => void;
  telefon: string;
  setTelefon: (deger: string) => void;
  girisKodu: string;
  setGirisKodu: (deger: string) => void;
  yukleniyor: boolean;
  durumNotu: string;
  onGirisYap: () => void;
}

export function GirisEkrani({
  adSoyad,
  setAdSoyad,
  telefon,
  setTelefon,
  girisKodu,
  setGirisKodu,
  yukleniyor,
  durumNotu,
  onGirisYap,
}: GirisEkraniProps) {
  return (
    <ScrollView contentContainerStyle={styles.girisKutu}>
      <Text style={styles.girisBaslik}>Tek Telefon = Tek Kimlik</Text>
      <Text style={styles.girisAciklama}>
        Gerçek Supabase oturumu ve RLS mahremiyet kalkanı ile bağlan. SMS servisi bağlanana kadar geliştirme kodu (123456) ile devam ediyoruz.
      </Text>

      <Text style={styles.alanEtiketi}>Ad Soyad</Text>
      <TextInput
        style={styles.girdi}
        value={adSoyad}
        onChangeText={setAdSoyad}
        placeholder="Adınız Soyadınız"
        placeholderTextColor="#64748B"
      />

      <Text style={styles.alanEtiketi}>Telefon Numarası</Text>
      <TextInput
        style={styles.girdi}
        value={telefon}
        onChangeText={setTelefon}
        placeholder="+905000000000"
        placeholderTextColor="#64748B"
        keyboardType="phone-pad"
      />

      <Text style={styles.alanEtiketi}>Geliştirme Giriş Kodu (en az 6 hane)</Text>
      <TextInput
        style={styles.girdi}
        value={girisKodu}
        onChangeText={setGirisKodu}
        placeholder="123456"
        placeholderTextColor="#64748B"
        keyboardType="number-pad"
      />

      <TouchableOpacity
        style={[styles.anaButon, yukleniyor && { opacity: 0.7 }]}
        onPress={onGirisYap}
        disabled={yukleniyor}
      >
        {yukleniyor ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.anaButonYazi}>Supabase ile Bağlan ve Başla</Text>
        )}
      </TouchableOpacity>

      <View style={styles.notKutusu}>
        <Text style={styles.notYazi}>{durumNotu}</Text>
      </View>
    </ScrollView>
  );
}
