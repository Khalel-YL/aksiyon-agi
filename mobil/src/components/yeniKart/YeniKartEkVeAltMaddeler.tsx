import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import { HazirKartEki } from '../../types';

interface YeniKartEkVeAltMaddelerProps {
  altMaddelerGoster: boolean;
  altMaddeBaslik: string;
  altMaddePlaceholder: string;
  altMaddeGirdisi: string;
  setAltMaddeGirdisi: (v: string) => void;
  altMaddeler: string[];
  setAltMaddeler: React.Dispatch<React.SetStateAction<string[]>>;
  topluMod: boolean;
  tahsilatMi: boolean;
  hazirEkler: HazirKartEki[];
  setHazirEkler: React.Dispatch<React.SetStateAction<HazirKartEki[]>>;
  gorselSeciliyor: boolean;
  onGorselSec: (kaynak: 'kamera' | 'galeri') => void;
  tema: Tema;
  styles: UygulamaStilleri;
}

export function YeniKartEkVeAltMaddeler({
  altMaddelerGoster,
  altMaddeBaslik,
  altMaddePlaceholder,
  altMaddeGirdisi,
  setAltMaddeGirdisi,
  altMaddeler,
  setAltMaddeler,
  topluMod,
  tahsilatMi,
  hazirEkler,
  setHazirEkler,
  gorselSeciliyor,
  onGorselSec,
  tema,
  styles,
}: YeniKartEkVeAltMaddelerProps) {
  return (
    <>
      {/* Alt Maddeler / Kontrol Listesi */}
      {altMaddelerGoster ? (
        <View style={{ gap: 8 }}>
        <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
          {altMaddeBaslik} (İsteğe Bağlı)
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput
            style={[
              styles.girdi,
              { flex: 1, marginBottom: 0, paddingVertical: 8 },
            ]}
            value={altMaddeGirdisi}
            onChangeText={setAltMaddeGirdisi}
            placeholder={altMaddePlaceholder}
            placeholderTextColor={tema.placeholder}
            maxLength={140}
            returnKeyType="done"
            onSubmitEditing={() => {
              const temiz = altMaddeGirdisi.trim();
              if (!temiz) return;
              setAltMaddeler((onceki) => [...onceki, temiz]);
              setAltMaddeGirdisi('');
            }}
          />
          <TouchableOpacity
            onPress={() => {
              const temiz = altMaddeGirdisi.trim();
              if (!temiz) return;
              setAltMaddeler((onceki) => [...onceki, temiz]);
              setAltMaddeGirdisi('');
              Haptics.selectionAsync().catch(() => {});
            }}
            disabled={!altMaddeGirdisi.trim()}
            style={[
              styles.monokromHapButon,
              { paddingHorizontal: 12, paddingVertical: 9 },
              !altMaddeGirdisi.trim() && { opacity: 0.45 },
            ]}
          >
            <Text style={styles.monokromHapButonYazi}>+ Ekle</Text>
          </TouchableOpacity>
        </View>

        {altMaddeler.length > 0 ? (
          <View style={{ gap: 6 }}>
            {altMaddeler.map((madde, idx) => (
              <View
                key={`${madde}-${idx}`}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  borderRadius: 10,
                  backgroundColor: tema.kart,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  gap: 8,
                }}
              >
                <Text
                  style={{ flex: 1, fontSize: 12.5, color: tema.metin }}
                  numberOfLines={2}
                >
                  {idx + 1}. {madde}
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    setAltMaddeler((onceki) =>
                      onceki.filter((_, i) => i !== idx)
                    )
                  }
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name="close-circle"
                    size={18}
                    color={tema.solukMetin}
                  />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : null}
        </View>
      ) : null}

      {/* Fotoğraf / Dekont Ekle (KVKK) */}
      {!topluMod ? (
        <View style={{ gap: 8 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
              {tahsilatMi ? 'Görsel / Dekont Ekle' : 'Görsel Ekle'}
            </Text>
            {hazirEkler.length > 0 ? (
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '600',
                  color: tema.basari,
                }}
              >
                {hazirEkler.length} ek hazır
              </Text>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              onPress={() => onGorselSec('kamera')}
              disabled={gorselSeciliyor}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 9,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: tema.sinir,
                backgroundColor: tema.kart,
              }}
            >
              <Ionicons name="camera-outline" size={16} color={tema.metin} />
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '600',
                  color: tema.metin,
                }}
              >
                Kamera
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => onGorselSec('galeri')}
              disabled={gorselSeciliyor}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 9,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: tema.sinir,
                backgroundColor: tema.kart,
              }}
            >
              <Ionicons name="images-outline" size={16} color={tema.metin} />
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '600',
                  color: tema.metin,
                }}
              >
                Galeri
              </Text>
            </TouchableOpacity>
          </View>

          {gorselSeciliyor ? (
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              <ActivityIndicator size="small" color={tema.metin} />
              <Text style={{ fontSize: 12, color: tema.ikincilMetin }}>
                Görsel hazırlanıyor ve EXIF temizleniyor...
              </Text>
            </View>
          ) : null}

          {hazirEkler.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {hazirEkler.map((ek, idx) => (
                <View
                  key={`hazir-ek-${idx}`}
                  style={{
                    width: 84,
                    borderRadius: 10,
                    overflow: 'hidden',
                    borderWidth: 1,
                    borderColor: tema.sinir,
                    backgroundColor: tema.kart,
                  }}
                >
                  <Image
                    source={{
                      uri: `data:image/jpeg;base64,${ek.onizlemeBase64}`,
                    }}
                    style={{ width: 84, height: 64 }}
                    resizeMode="cover"
                  />
                  <TouchableOpacity
                    onPress={() =>
                      setHazirEkler((o) => o.filter((_, i) => i !== idx))
                    }
                    style={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                      backgroundColor: 'rgba(0,0,0,0.65)',
                      borderRadius: 999,
                    }}
                  >
                    <Ionicons name="close-circle" size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          ) : null}
        </View>
      ) : null}
    </>
  );
}
