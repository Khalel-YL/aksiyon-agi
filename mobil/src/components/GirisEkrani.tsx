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
import { sifreSifirlamaEpostasiGonder } from '../services/authServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';

interface GirisEkraniProps {
  girisModu: 'giris' | 'kayit';
  setGirisModu: (mod: 'giris' | 'kayit') => void;
  adSoyad: string;
  setAdSoyad: (deger: string) => void;
  eposta: string;
  setEposta: (deger: string) => void;
  telefon: string;
  setTelefon: (deger: string) => void;
  sifre: string;
  setSifre: (deger: string) => void;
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
  eposta,
  setEposta,
  telefon,
  setTelefon,
  sifre,
  setSifre,
  yukleniyor,
  durumNotu,
  tema,
  styles,
  onGirisYap,
}: GirisEkraniProps) {
  const [sifreGorunur, setSifreGorunur] = useState(false);
  const [sifirlamaAcik, setSifirlamaAcik] = useState(false);
  const [sifirlamaEposta, setSifirlamaEposta] = useState('');
  const [sifirlamaYukleniyor, setSifirlamaYukleniyor] = useState(false);
  const [sifirlamaMesaji, setSifirlamaMesaji] = useState<{
    basarili: boolean;
    metin: string;
  } | null>(null);

  const modDegistir = (kod: 'giris' | 'kayit') => {
    setGirisModu(kod);
    setSifirlamaAcik(false);
    setSifirlamaMesaji(null);
  };

  const sifreSifirlaGonder = async () => {
    const hedef = (sifirlamaEposta || eposta).trim();
    setSifirlamaYukleniyor(true);
    setSifirlamaMesaji(null);
    try {
      const onayMetni = await sifreSifirlamaEpostasiGonder(hedef);
      setSifirlamaMesaji({ basarili: true, metin: onayMetni });
    } catch (e: unknown) {
      const mesaj =
        e instanceof Error
          ? e.message
          : 'Şifre sıfırlama e-postası gönderilemedi.';
      setSifirlamaMesaji({ basarili: false, metin: mesaj });
    } finally {
      setSifirlamaYukleniyor(false);
    }
  };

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

          <Text style={styles.girisBaslik}>Tek Hesap = İki Dünya</Text>
          <Text style={styles.girisAciklama}>
            Sohbetsiz, net aksiyon kartlarıyla hem bireysel çemberini hem de
            kurumsal panellerini tek hesapla güvenle yönet.
          </Text>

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
                  onPress={() => modDegistir(kod)}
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
                autoCapitalize="words"
              />
            </>
          ) : null}

          <Text style={styles.alanEtiketi}>E-posta Adresi</Text>
          <TextInput
            style={styles.girdi}
            value={eposta}
            onChangeText={setEposta}
            placeholder="ornek@eposta.com"
            placeholderTextColor={tema.placeholder}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          {girisModu === 'kayit' ? (
            <>
              <Text style={styles.alanEtiketi}>
                Telefon Numarası (İsteğe Bağlı)
              </Text>
              <TextInput
                style={styles.girdi}
                value={telefon}
                onChangeText={setTelefon}
                placeholder="+905xxxxxxxxx"
                placeholderTextColor={tema.placeholder}
                keyboardType="phone-pad"
              />
            </>
          ) : null}

          <Text style={styles.alanEtiketi}>
            {girisModu === 'kayit' ? 'Şifre (en az 6 karakter)' : 'Şifre'}
          </Text>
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
              value={sifre}
              onChangeText={setSifre}
              placeholder="En az 6 karakter şifreniz"
              placeholderTextColor={tema.placeholder}
              secureTextEntry={!sifreGorunur}
              keyboardType="default"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity
              testID="sifre-gorunurluk-buton"
              accessibilityLabel={
                sifreGorunur ? 'Şifreyi gizle' : 'Şifreyi göster'
              }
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

          {girisModu === 'giris' ? (
            <TouchableOpacity
              testID="sifremi-unuttum-buton"
              onPress={() => {
                setSifirlamaAcik((o) => !o);
                setSifirlamaEposta((onceki) => onceki || eposta);
                setSifirlamaMesaji(null);
              }}
              style={{
                alignSelf: 'flex-end',
                paddingVertical: 4,
                marginTop: -4,
                marginBottom: 8,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '600',
                  color: tema.vurgu,
                }}
              >
                Şifremi Unuttum
              </Text>
            </TouchableOpacity>
          ) : null}

          {girisModu === 'giris' && sifirlamaAcik ? (
            <View
              style={{
                padding: 12,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: tema.sinir,
                backgroundColor: tema.ikincilYuzey,
                marginBottom: 12,
                gap: 8,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '700',
                  color: tema.metin,
                }}
              >
                Şifre Sıfırlama Bağlantısı Gönder
              </Text>
              <TextInput
                testID="sifre-sifirla-eposta-input"
                style={[styles.girdi, { marginBottom: 0 }]}
                value={sifirlamaEposta}
                onChangeText={(m) => {
                  setSifirlamaEposta(m);
                  if (sifirlamaMesaji) setSifirlamaMesaji(null);
                }}
                placeholder="Kayıtlı e-posta adresiniz"
                placeholderTextColor={tema.placeholder}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={[
                    styles.ikincilButon,
                    { flex: 1, paddingVertical: 9, marginTop: 0 },
                  ]}
                  disabled={sifirlamaYukleniyor}
                  onPress={() => {
                    setSifirlamaAcik(false);
                    setSifirlamaMesaji(null);
                  }}
                >
                  <Text style={styles.ikincilButonYazi}>Vazgeç</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  testID="sifre-sifirla-gonder-buton"
                  style={[
                    styles.monokromHapButon,
                    { flex: 1, paddingVertical: 9 },
                    sifirlamaYukleniyor && { opacity: 0.65 },
                  ]}
                  disabled={sifirlamaYukleniyor}
                  onPress={() => void sifreSifirlaGonder()}
                >
                  <Text style={styles.monokromHapButonYazi}>
                    {sifirlamaYukleniyor ? 'Gönderiliyor...' : 'Bağlantı Gönder'}
                  </Text>
                </TouchableOpacity>
              </View>
              {sifirlamaMesaji ? (
                <Text
                  style={{
                    fontSize: 12.5,
                    lineHeight: 18,
                    color: sifirlamaMesaji.basarili ? tema.basari : tema.hata,
                    fontWeight: '600',
                  }}
                >
                  {sifirlamaMesaji.metin}
                </Text>
              ) : null}
            </View>
          ) : null}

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
  const hazirlaniyorMu = oturumYukleniyor || yukleniyor || !oturumHatasi;
  if (hazirlaniyorMu) {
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
        <Text style={styles.panelEtiket}>Hazırlanıyor...</Text>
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
          style={[
            styles.anaButon,
            { width: '100%', minHeight: 48 },
            yukleniyor && { opacity: 0.7 },
          ]}
          disabled={yukleniyor}
          onPress={onYenidenDene}
        >
          {yukleniyor ? (
            <ActivityIndicator color={tema.monokromButonYazi} />
          ) : (
            <>
              <Ionicons name="refresh-outline" size={18} color={tema.monokromButonYazi} />
              <Text style={styles.anaButonYazi}>Tekrar Dene</Text>
            </>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.ikincilButon, { marginTop: 10, width: '100%', minHeight: 44 }]}
          disabled={yukleniyor}
          onPress={onCikisYap}
        >
          <Text style={[styles.ikincilButonYazi, { color: tema.hata }]}>Oturumu Kapat</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
