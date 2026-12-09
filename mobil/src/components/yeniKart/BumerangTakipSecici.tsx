import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';

interface BumerangTakipSeciciProps {
  takipGun: number | null;
  ozelTarih: string; // YYYY-MM-DD
  takipNotu: string;
  onSec: (gun: number | null, ozelTarih?: string) => void;
  onNotDegis: (not: string) => void;
  tema: Tema;
  styles: UygulamaStilleri;
  baslik?: string;
}

const HIZLI_SURELER = [
  { gun: 30, etiket: '1 Ay' },
  { gun: 90, etiket: '3 Ay' },
  { gun: 180, etiket: '6 Ay' },
  { gun: 365, etiket: '1 Yıl' },
] as const;

export function gunSonrasiTarihIso(gun: number): string {
  const d = new Date(Date.now() + gun * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

export function BumerangTakipSecici({
  takipGun,
  ozelTarih,
  takipNotu,
  onSec,
  onNotDegis,
  tema,
  styles,
  baslik = 'Sonraki Kontrol Tarihi',
}: BumerangTakipSeciciProps) {
  const [ozelMod, setOzelMod] = useState(Boolean(ozelTarih && !takipGun));

  useEffect(() => {
    if (!takipGun && !ozelTarih) {
      setOzelMod(false);
    } else if (ozelTarih && !takipGun) {
      setOzelMod(true);
    }
  }, [takipGun, ozelTarih]);

  const aktifMi = Boolean(takipGun || ozelTarih);

  return (
    <View
      style={{
        gap: 8,
        padding: 10,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: aktifMi ? tema.vurgu : tema.sinir,
        backgroundColor: aktifMi ? tema.vurguYumusak : tema.kart,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="repeat-outline" size={16} color={aktifMi ? tema.vurgu : tema.ikincilMetin} />
          <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>{baslik}</Text>
        </View>
        {aktifMi ? (
          <TouchableOpacity
            onPress={() => {
              setOzelMod(false);
              onSec(null, '');
              onNotDegis('');
              Haptics.selectionAsync().catch(() => {});
            }}
          >
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: tema.vurgu }}>Temizle</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {HIZLI_SURELER.map((s) => {
          const secili = !ozelMod && takipGun === s.gun;
          return (
            <TouchableOpacity
              key={s.gun}
              onPress={() => {
                setOzelMod(false);
                onSec(secili ? null : s.gun, '');
                Haptics.selectionAsync().catch(() => {});
              }}
              style={[
                styles.filtreHap,
                { paddingVertical: 6, paddingHorizontal: 10 },
                secili && styles.aktifFiltreHap,
              ]}
            >
              <Text style={[styles.filtreYazi, { fontSize: 11.5 }, secili && styles.aktifFiltreYazi]}>
                {s.etiket}
              </Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          onPress={() => {
            const yeni = !ozelMod;
            setOzelMod(yeni);
            if (yeni) {
              const varsayilan = ozelTarih || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
              onSec(null, varsayilan);
            } else {
              onSec(null, '');
            }
            Haptics.selectionAsync().catch(() => {});
          }}
          style={[
            styles.filtreHap,
            { paddingVertical: 6, paddingHorizontal: 10 },
            ozelMod && styles.aktifFiltreHap,
          ]}
        >
          <Text style={[styles.filtreYazi, { fontSize: 11.5 }, ozelMod && styles.aktifFiltreYazi]}>
            Özel
          </Text>
        </TouchableOpacity>
      </View>

      {ozelMod ? (
        <TextInput
          style={[styles.girdi, { marginBottom: 0, paddingVertical: 8, backgroundColor: tema.kart }]}
          value={ozelTarih}
          onChangeText={(v) => onSec(null, v)}
          placeholder="YYYY-AA-GG (örn: 2027-03-15)"
          placeholderTextColor={tema.placeholder}
          maxLength={10}
        />
      ) : null}

      {aktifMi ? (
        <TextInput
          style={[styles.girdi, { marginBottom: 0, paddingVertical: 8, backgroundColor: tema.kart }]}
          value={takipNotu}
          onChangeText={onNotDegis}
          placeholder="Kontrol notu (örn: Yenileme veya bakım kontrolü)"
          placeholderTextColor={tema.placeholder}
          maxLength={120}
        />
      ) : null}
    </View>
  );
}
