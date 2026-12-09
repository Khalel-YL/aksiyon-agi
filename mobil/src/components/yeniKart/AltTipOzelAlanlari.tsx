import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { KartAltTipSemasi } from '../../config/kartAltTipSemalari';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';

export interface TeklifKalemi {
  ad: string;
  adet: number;
  birimFiyat: number;
}

interface AltTipOzelAlanlariProps {
  sema: KartAltTipSemasi;
  ozelAlanDegerleri: Record<string, any>;
  onAlanDegistir: (anahtar: string, deger: any) => void;
  tutarMetni: string;
  onTutarDegis: (v: string) => void;
  seciliKisiSayisi: number;
  altMaddeler: string[];
  setAltMaddeler: React.Dispatch<React.SetStateAction<string[]>>;
  teklifKalemleri: TeklifKalemi[];
  setTeklifKalemleri: React.Dispatch<React.SetStateAction<TeklifKalemi[]>>;
  tema: Tema;
  styles: UygulamaStilleri;
}

function tl(n: number): string {
  return `${(Number(n) || 0).toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ₺`;
}

export function AltTipOzelAlanlari({
  sema,
  ozelAlanDegerleri,
  onAlanDegistir,
  tutarMetni,
  onTutarDegis,
  seciliKisiSayisi,
  altMaddeler,
  setAltMaddeler,
  teklifKalemleri,
  setTeklifKalemleri,
  tema,
  styles,
}: AltTipOzelAlanlariProps) {
  const [maddeGirdi, setMaddeGirdi] = useState('');
  const [adetGirdi, setAdetGirdi] = useState('');
  const [kalemAd, setKalemAd] = useState('');
  const [kalemAdet, setKalemAdet] = useState('1');
  const [kalemFiyat, setKalemFiyat] = useState('');

  const maddeEkle = () => {
    const temiz = maddeGirdi.trim();
    if (!temiz) return;
    const ek =
      sema.checklistModu === 'alisveris' && adetGirdi.trim()
        ? `${temiz} (${adetGirdi.trim()})`
        : temiz;
    setAltMaddeler((o) => [...o, ek]);
    setMaddeGirdi('');
    setAdetGirdi('');
    void Haptics.selectionAsync();
  };

  const kalemEkle = () => {
    const ad = kalemAd.trim();
    const adet = Number(kalemAdet.replace(',', '.')) || 1;
    const fiyat = Number(kalemFiyat.replace(',', '.')) || 0;
    if (!ad || fiyat <= 0) return;
    setTeklifKalemleri((o) => [...o, { ad, adet, birimFiyat: fiyat }]);
    setKalemAd('');
    setKalemAdet('1');
    setKalemFiyat('');
    void Haptics.selectionAsync();
  };

  const araToplam = teklifKalemleri.reduce(
    (t, k) => t + k.adet * k.birimFiyat,
    0
  );
  const kdvMetni = String(ozelAlanDegerleri.kdv_orani ?? '%20');
  const kdvOran = Number(kdvMetni.replace('%', '')) || 0;
  const kdvTutar = (araToplam * kdvOran) / 100;
  const genelToplam = araToplam + kdvTutar;

  const sayisalTutar = Number((tutarMetni || '').replace(',', '.')) || 0;
  const kisiSayisiOrtak = Math.max(
    1,
    Number(ozelAlanDegerleri.kisi_sayisi ?? seciliKisiSayisi) || 2
  );
  const aidatModu = String(
    ozelAlanDegerleri.dagitim_modu ?? 'Kişi Başı Tutar'
  );

  return (
    <View style={{ gap: 10, marginBottom: 10 }}>
      {sema.ozelAlanlar.map((alan) => {
        if (alan.anahtar === 'tutar') {
          return (
            <View key={alan.anahtar} style={{ gap: 4 }}>
              <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
                {alan.etiket}
              </Text>
              <TextInput
                style={[styles.girdi, { marginBottom: 0 }]}
                value={tutarMetni}
                onChangeText={onTutarDegis}
                placeholder={alan.placeholder ?? '0.00'}
                placeholderTextColor={tema.placeholder}
                keyboardType="decimal-pad"
              />
            </View>
          );
        }

        const mevcut = ozelAlanDegerleri[alan.anahtar] ?? alan.varsayilan;

        if (alan.tip === 'anahtar') {
          const acik = Boolean(mevcut);
          return (
            <TouchableOpacity
              key={alan.anahtar}
              activeOpacity={0.82}
              onPress={() => {
                void Haptics.selectionAsync();
                onAlanDegistir(alan.anahtar, !acik);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 12,
                paddingVertical: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: acik ? tema.vurgu : tema.sinir,
                backgroundColor: acik ? tema.vurguYumusak : tema.ikincilYuzey,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: tema.metin }}>
                {alan.etiket}
              </Text>
              <View
                style={{
                  width: 42,
                  height: 22,
                  borderRadius: 999,
                  padding: 2,
                  backgroundColor: acik ? tema.vurgu : tema.sinir,
                  justifyContent: 'center',
                  alignItems: acik ? 'flex-end' : 'flex-start',
                }}
              >
                <View
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 9,
                    backgroundColor: '#FFFFFF',
                  }}
                />
              </View>
            </TouchableOpacity>
          );
        }

        if (alan.tip === 'secim' && alan.secenekler) {
          return (
            <View key={alan.anahtar} style={{ gap: 6 }}>
              <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
                {alan.etiket}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {alan.secenekler.map((sec) => {
                  const aktif = String(mevcut ?? '') === sec;
                  return (
                    <TouchableOpacity
                      key={sec}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        onAlanDegistir(alan.anahtar, sec);
                      }}
                      style={[styles.filtreHap, aktif && styles.aktifFiltreHap]}
                    >
                      <Text
                        style={[
                          styles.filtreYazi,
                          aktif && styles.aktifFiltreYazi,
                        ]}
                      >
                        {sec}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          );
        }

        return (
          <View key={alan.anahtar} style={{ gap: 4 }}>
            <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
              {alan.etiket}
            </Text>
            <TextInput
              style={[styles.girdi, { marginBottom: 0 }]}
              value={String(ozelAlanDegerleri[alan.anahtar] ?? '')}
              onChangeText={(v) => onAlanDegistir(alan.anahtar, v)}
              placeholder={alan.placeholder ?? ''}
              placeholderTextColor={tema.placeholder}
              keyboardType={alan.tip === 'sayi' ? 'decimal-pad' : 'default'}
            />
          </View>
        );
      })}

      {/* Ortak Masraf Anlık Kişi Başı Pay Önizleme */}
      {sema.kod === 'ortak_masraf' && sayisalTutar > 0 ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 12,
            paddingVertical: 10,
            borderRadius: 12,
            backgroundColor: tema.vurguYumusak,
            borderWidth: 1,
            borderColor: tema.vurgu,
          }}
        >
          <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>
            Kişi Başı Pay ({kisiSayisiOrtak} kişi)
          </Text>
          <Text
            style={{
              fontSize: 14,
              fontWeight: '800',
              color: tema.vurgu,
              fontVariant: ['tabular-nums'],
            }}
          >
            {tl(sayisalTutar / kisiSayisiOrtak)}
          </Text>
        </View>
      ) : null}

      {/* Aidat / Toplu Dağıtım Anlık Hesaplama Önizlemesi */}
      {sema.kod === 'aidat_toplu' && sayisalTutar > 0 ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 12,
            paddingVertical: 10,
            borderRadius: 12,
            backgroundColor: tema.vurguYumusak,
            borderWidth: 1,
            borderColor: tema.vurgu,
          }}
        >
          <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>
            {aidatModu === 'Kişi Başı Tutar'
              ? `Genel Toplam (${seciliKisiSayisi} kişi)`
              : `Kişi Başı (${seciliKisiSayisi} kişi)`}
          </Text>
          <Text
            style={{
              fontSize: 14,
              fontWeight: '800',
              color: tema.vurgu,
              fontVariant: ['tabular-nums'],
            }}
          >
            {aidatModu === 'Kişi Başı Tutar'
              ? tl(sayisalTutar * Math.max(1, seciliKisiSayisi))
              : tl(sayisalTutar / Math.max(1, seciliKisiSayisi))}
          </Text>
        </View>
      ) : null}

      {/* Teklif / Hakediş Dinamik Kalem Listesi */}
      {sema.checklistModu === 'kalemler' ? (
        <View
          style={{
            backgroundColor: tema.ikincilYuzey,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: tema.sinir,
            padding: 12,
            gap: 8,
          }}
        >
          <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
            {sema.checklistBaslik ?? 'Kalemler'}
          </Text>
          <TextInput
            style={[styles.girdi, { marginBottom: 0, paddingVertical: 8 }]}
            value={kalemAd}
            onChangeText={setKalemAd}
            placeholder={sema.checklistPlaceholder ?? 'Kalem adı'}
            placeholderTextColor={tema.placeholder}
          />
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput
              style={[styles.girdi, { width: 70, marginBottom: 0, paddingVertical: 8 }]}
              value={kalemAdet}
              onChangeText={setKalemAdet}
              placeholder="Adet"
              placeholderTextColor={tema.placeholder}
              keyboardType="decimal-pad"
            />
            <TextInput
              style={[styles.girdi, { flex: 1, marginBottom: 0, paddingVertical: 8 }]}
              value={kalemFiyat}
              onChangeText={setKalemFiyat}
              placeholder="Birim Fiyat (₺)"
              placeholderTextColor={tema.placeholder}
              keyboardType="decimal-pad"
              returnKeyType="done"
              onSubmitEditing={kalemEkle}
            />
            <TouchableOpacity
              onPress={kalemEkle}
              style={[styles.monokromHapButon, { paddingHorizontal: 12, paddingVertical: 9 }]}
            >
              <Text style={styles.monokromHapButonYazi}>+ Ekle</Text>
            </TouchableOpacity>
          </View>

          {teklifKalemleri.map((k, idx) => (
            <View
              key={`${k.ad}-${idx}`}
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
              <Text style={{ flex: 1, fontSize: 12.5, color: tema.metin }}>
                {k.ad} ({k.adet} × {tl(k.birimFiyat)})
              </Text>
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '700',
                  color: tema.metin,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {tl(k.adet * k.birimFiyat)}
              </Text>
              <TouchableOpacity
                onPress={() =>
                  setTeklifKalemleri((o) => o.filter((_, i) => i !== idx))
                }
              >
                <Ionicons name="close-circle" size={17} color={tema.solukMetin} />
              </TouchableOpacity>
            </View>
          ))}

          {teklifKalemleri.length > 0 ? (
            <View
              style={{
                paddingTop: 6,
                borderTopWidth: 1,
                borderTopColor: tema.sinir,
                gap: 3,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.panelEtiket}>Ara Toplam</Text>
                <Text style={[styles.panelEtiket, { fontVariant: ['tabular-nums'] }]}>
                  {tl(araToplam)}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.panelEtiket}>KDV ({kdvMetni})</Text>
                <Text style={[styles.panelEtiket, { fontVariant: ['tabular-nums'] }]}>
                  {tl(kdvTutar)}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13.5, fontWeight: '800', color: tema.metin }}>
                  Genel Toplam
                </Text>
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: '800',
                    color: tema.vurgu,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {tl(genelToplam)}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Alışveriş / Seçenekler / Adımlar Listesi */}
      {sema.checklistModu &&
      sema.checklistModu !== 'yok' &&
      sema.checklistModu !== 'kalemler' ? (
        <View style={{ gap: 8 }}>
          <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
            {sema.checklistBaslik ?? 'Maddeler'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput
              style={[styles.girdi, { flex: 1, marginBottom: 0, paddingVertical: 8 }]}
              value={maddeGirdi}
              onChangeText={setMaddeGirdi}
              placeholder={sema.checklistPlaceholder ?? 'Madde yaz...'}
              placeholderTextColor={tema.placeholder}
              returnKeyType="done"
              onSubmitEditing={maddeEkle}
            />
            {sema.checklistModu === 'alisveris' ? (
              <TextInput
                style={[styles.girdi, { width: 78, marginBottom: 0, paddingVertical: 8 }]}
                value={adetGirdi}
                onChangeText={setAdetGirdi}
                placeholder="Adet"
                placeholderTextColor={tema.placeholder}
                returnKeyType="done"
                onSubmitEditing={maddeEkle}
              />
            ) : null}
            <TouchableOpacity
              onPress={maddeEkle}
              disabled={!maddeGirdi.trim()}
              style={[
                styles.monokromHapButon,
                { paddingHorizontal: 12, paddingVertical: 9 },
                !maddeGirdi.trim() && { opacity: 0.45 },
              ]}
            >
              <Text style={styles.monokromHapButonYazi}>+</Text>
            </TouchableOpacity>
          </View>

          {altMaddeler.map((m, idx) => (
            <View
              key={`${m}-${idx}`}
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
              <Text style={{ flex: 1, fontSize: 12.5, color: tema.metin }}>
                {idx + 1}. {m}
              </Text>
              <TouchableOpacity
                onPress={() =>
                  setAltMaddeler((o) => o.filter((_, i) => i !== idx))
                }
              >
                <Ionicons name="close-circle" size={17} color={tema.solukMetin} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
