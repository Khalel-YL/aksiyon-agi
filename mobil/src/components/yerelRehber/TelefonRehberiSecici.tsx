import { Ionicons } from '@expo/vector-icons';
import * as Contacts from 'expo-contacts/legacy';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Modal,
  Platform,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  YerelKisi,
  telefonGosterimBicimi,
  telefonNormalizeEtTr,
} from '../../services/yerelRehberServisi';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';

interface TelefonRehberiSeciciProps {
  acikMi: boolean;
  tekliMod: boolean;
  baslangicSecili?: YerelKisi[];
  tema: Tema;
  styles: UygulamaStilleri;
  onKapat: () => void;
  onSecimUygula: (kisiler: YerelKisi[]) => void;
}

interface RehberSatiri {
  id: string;
  adSoyad: string;
  telefon: string;
  etiket?: string;
}

export function TelefonRehberiSecici({
  acikMi,
  tekliMod,
  baslangicSecili = [],
  tema,
  styles,
  onKapat,
  onSecimUygula,
}: TelefonRehberiSeciciProps) {
  const ustSafePad =
    Platform.OS === 'android'
      ? Math.max(StatusBar.currentHeight ?? 24, 16) + 8
      : 16;
  const [yukleniyor, setYukleniyor] = useState(false);
  const [izinReddedildi, setIzinReddedildi] = useState(false);
  const [hataMesaji, setHataMesaji] = useState('');
  const [teknikHata, setTeknikHata] = useState('');
  const [kisiler, setKisiler] = useState<RehberSatiri[]>([]);
  const [arama, setArama] = useState('');
  const [seciliHarita, setSeciliHarita] = useState<Record<string, YerelKisi>>(
    {}
  );
  const baslangicSeciliRef = useRef(baslangicSecili);
  baslangicSeciliRef.current = baslangicSecili;

  const rehberiYukle = useCallback(async () => {
    setYukleniyor(true);
    setIzinReddedildi(false);
    setHataMesaji('');
    setTeknikHata('');
    try {
      let izin = await Contacts.getPermissionsAsync();
      if (izin.status !== 'granted') {
        izin = await Contacts.requestPermissionsAsync();
      }
      if (izin.status !== 'granted') {
        setIzinReddedildi(true);
        setKisiler([]);
        return;
      }

      const tumKisiler: Contacts.ExistingContact[] = [];
      let pageOffset = 0;
      const pageSize = 300;
      let devam = true;
      while (devam) {
        const sonuc = await Contacts.getContactsAsync({
          fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
          pageSize,
          pageOffset,
        });
        const parca = Array.isArray(sonuc?.data) ? sonuc.data : [];
        tumKisiler.push(...parca);
        if (!sonuc?.hasNextPage || parca.length === 0) {
          devam = false;
        } else {
          pageOffset += parca.length;
        }
      }

      const tekilHarita = new Map<string, RehberSatiri>();
      for (const c of tumKisiler) {
        if (!c) continue;
        const birlesikAd = [c.firstName, c.lastName]
          .filter((parca): parca is string => typeof parca === 'string' && parca.trim().length > 0)
          .join(' ')
          .trim();
        const ad = ((typeof c.name === 'string' ? c.name : '') || birlesikAd).trim();
        const numaralar = Array.isArray(c.phoneNumbers) ? c.phoneNumbers : [];
        for (const p of numaralar) {
          if (!p) continue;
          const ham = typeof p.number === 'string' ? p.number.trim() : '';
          if (!ham) continue;
          const normTel = telefonNormalizeEtTr(ham);
          const temizTel = normTel ?? ham.replace(/\s+/g, '');
          if (!temizTel) continue;
          const anahtar = normTel ?? temizTel;
          if (tekilHarita.has(anahtar)) continue;
          tekilHarita.set(anahtar, {
            id: `${c.id ?? anahtar}-${anahtar}`,
            adSoyad: ad || telefonGosterimBicimi(temizTel, false),
            telefon: temizTel,
          });
        }
      }

      const sirali = Array.from(tekilHarita.values()).sort((a, b) =>
        a.adSoyad.localeCompare(b.adSoyad, 'tr')
      );
      setKisiler(sirali);
    } catch (err) {
      console.warn('[TelefonRehberiSecici] Rehber okunamadı:', err);
      const sebep = err instanceof Error ? err.message : String(err || '');
      setHataMesaji('Telefon rehberi okunurken bir sorun oluştu.');
      setTeknikHata(sebep);
    } finally {
      setYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    if (!acikMi) return;
    setArama('');
    const baslangic: Record<string, YerelKisi> = {};
    for (const k of baslangicSeciliRef.current) {
      baslangic[k.telefon] = k;
    }
    setSeciliHarita(baslangic);
    void rehberiYukle();
  }, [acikMi, rehberiYukle]);

  const filtrelenmis = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR');
    if (!q) return kisiler;
    const rakamQ = arama.replace(/\D/g, '');
    return kisiler.filter((k) => {
      if (k.adSoyad.toLocaleLowerCase('tr-TR').includes(q)) return true;
      if (k.telefon.includes(q)) return true;
      if (rakamQ && k.telefon.replace(/\D/g, '').includes(rakamQ)) return true;
      return false;
    });
  }, [kisiler, arama]);

  const seciliListe = useMemo(() => Object.values(seciliHarita), [seciliHarita]);

  const satiraDokun = (satir: RehberSatiri) => {
    Haptics.selectionAsync().catch(() => {});
    const kisi: YerelKisi = {
      id: satir.id,
      adSoyad: satir.adSoyad,
      telefon: satir.telefon,
    };
    if (tekliMod) {
      onSecimUygula([kisi]);
      onKapat();
      return;
    }
    setSeciliHarita((onceki) => {
      const kopya = { ...onceki };
      if (kopya[satir.telefon]) {
        delete kopya[satir.telefon];
      } else {
        kopya[satir.telefon] = kisi;
      }
      return kopya;
    });
  };

  const renderItem = useCallback(
    ({ item }: { item: RehberSatiri }) => {
      const secili = Boolean(seciliHarita[item.telefon]);
      return (
        <TouchableOpacity
          testID={`rehber-satir-${item.telefon}`}
          onPress={() => satiraDokun(item)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingHorizontal: 14,
            paddingVertical: 11,
            borderBottomWidth: 1,
            borderBottomColor: tema.sinir,
            backgroundColor: secili ? tema.vurguYumusak : tema.kart,
          }}
        >
          <Ionicons
            name={
              tekliMod
                ? 'person-circle-outline'
                : secili
                ? 'checkbox'
                : 'square-outline'
            }
            size={20}
            color={secili ? tema.vurgu : tema.ikincilMetin}
          />
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              style={{ fontSize: 14, fontWeight: '700', color: tema.metin }}
            >
              {item.adSoyad}
            </Text>
            <Text
              numberOfLines={1}
              style={{ fontSize: 12, color: tema.ikincilMetin, marginTop: 2 }}
            >
              {telefonGosterimBicimi(item.telefon, false)}
            </Text>
          </View>
        </TouchableOpacity>
      );
    },
    [seciliHarita, tema, tekliMod]
  );

  return (
    <Modal
      visible={acikMi}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
      onRequestClose={onKapat}
    >
      <View style={{ flex: 1, backgroundColor: tema.zemin }}>
        {/* Üst Başlık */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingTop: ustSafePad,
            paddingBottom: 12,
            borderBottomWidth: 1,
            borderBottomColor: tema.sinir,
            backgroundColor: tema.kart,
          }}
        >
          <Text style={[styles.modalBaslik, { marginBottom: 0 }]}>
            {tekliMod ? 'Rehberden Kişi Seç' : 'Rehberden Çoklu Seç'}
          </Text>
          <TouchableOpacity
            onPress={onKapat}
            style={{ padding: 6 }}
            accessibilityLabel="Kapat"
          >
            <Ionicons name="close" size={22} color={tema.metin} />
          </TouchableOpacity>
        </View>

        {/* Tek satır KVKK notu */}
        <View
          style={{
            paddingHorizontal: 16,
            paddingVertical: 8,
            backgroundColor: tema.basariYumusak,
            borderBottomWidth: 1,
            borderBottomColor: tema.sinir,
          }}
        >
          <Text
            style={{
              fontSize: 11.5,
              fontWeight: '600',
              color: tema.metin,
            }}
          >
            🔒 Rehberiniz yalnızca telefonunuzda kalır, sunucuya gönderilmez.
          </Text>
        </View>

        {/* Arama Kutusu */}
        <View
          style={{
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderBottomWidth: 1,
            borderBottomColor: tema.sinir,
            backgroundColor: tema.kart,
          }}
        >
          <TextInput
            style={styles.girdi}
            placeholder="Ad veya telefon ara..."
            placeholderTextColor={tema.placeholder}
            value={arama}
            onChangeText={setArama}
            autoCorrect={false}
          />
        </View>

        {/* İçerik */}
        {yukleniyor ? (
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <ActivityIndicator size="large" color={tema.vurgu} />
            <Text style={{ fontSize: 13, color: tema.ikincilMetin }}>
              Telefon rehberi okunuyor...
            </Text>
          </View>
        ) : izinReddedildi ? (
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 28,
              gap: 14,
            }}
          >
            <Ionicons
              name="lock-closed-outline"
              size={38}
              color={tema.ikincilMetin}
            />
            <Text
              style={{
                fontSize: 15,
                fontWeight: '700',
                color: tema.metin,
                textAlign: 'center',
              }}
            >
              Rehber İzni Gerekli
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: tema.ikincilMetin,
                textAlign: 'center',
                lineHeight: 19,
              }}
            >
              Telefon rehberinizden hızlıca kişi seçebilmek için cihaz ayarlarından
              Kişiler iznini açabilirsiniz. Rehberiniz sunucuya gönderilmez.
            </Text>
            <TouchableOpacity
              style={[styles.monokromHapButon, { paddingHorizontal: 20 }]}
              onPress={() => {
                void Linking.openSettings().catch(() => {});
              }}
            >
              <Text style={styles.monokromHapButonYazi}>Ayarları Aç</Text>
            </TouchableOpacity>
          </View>
        ) : hataMesaji ? (
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 24,
              gap: 12,
            }}
          >
            <Text style={{ fontSize: 13, color: tema.hata, textAlign: 'center' }}>
              {hataMesaji}
            </Text>
            {teknikHata ? (
              <Text
                style={{
                  fontSize: 11,
                  color: tema.solukMetin,
                  textAlign: 'center',
                }}
              >
                {teknikHata}
              </Text>
            ) : null}
            <TouchableOpacity
              style={styles.ikincilButon}
              onPress={() => void rehberiYukle()}
            >
              <Text style={styles.ikincilButonYazi}>Tekrar Dene</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={filtrelenmis}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            initialNumToRender={20}
            maxToRenderPerBatch={20}
            windowSize={7}
            removeClippedSubviews
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={{ padding: 28, alignItems: 'center' }}>
                <Text style={{ fontSize: 13, color: tema.ikincilMetin }}>
                  {arama.trim()
                    ? 'Aramanızla eşleşen kişi bulunamadı.'
                    : 'Telefon rehberinde numaralı kişi bulunamadı.'}
                </Text>
              </View>
            }
          />
        )}

        {/* Çoklu mod alt bar */}
        {!tekliMod ? (
          <View
            style={{
              paddingHorizontal: 16,
              paddingTop: 12,
              paddingBottom: Platform.OS === 'android' ? 18 : 12,
              borderTopWidth: 1,
              borderTopColor: tema.sinir,
              backgroundColor: tema.kart,
            }}
          >
            <TouchableOpacity
              testID="rehber-secimi-uygula-btn"
              disabled={seciliListe.length === 0}
              style={[
                styles.monokromHapButon,
                { paddingVertical: 12 },
                seciliListe.length === 0 && { opacity: 0.5 },
              ]}
              onPress={() => {
                onSecimUygula(seciliListe);
                onKapat();
              }}
            >
              <Text style={styles.monokromHapButonYazi}>
                Seçimi Uygula ({seciliListe.length} kişi)
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
