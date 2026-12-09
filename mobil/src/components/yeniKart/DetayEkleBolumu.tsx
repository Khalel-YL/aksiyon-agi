import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { DetaySemasi } from '../../config/kartAltTipSemalari';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import { DisBaglanti, GorunumModu, HazirKartEki } from '../../types';
import { ibanBicimle, ibanTemizle } from '../../utils/helpers';
import { BumerangTakipSecici } from './BumerangTakipSecici';
import { YeniKartEkVeAltMaddeler } from './YeniKartEkVeAltMaddeler';

type OncelikSeviyesi = 'Normal' | 'Yüksek' | 'Acil';

const BIREYSEL_SABLON_TIPLERI = new Set([
  'alisveris_liste',
  'evrak_bakim',
  'duzenli_odeme',
]);

const SABLON_ORNEK_ADLARI: Record<string, string> = {
  alisveris_liste: 'Örn: Haftalık market',
  evrak_bakim: 'Örn: Yıllık araç muayenesi',
  duzenli_odeme: 'Örn: Aylık kira ödemesi',
  alacak_tahsilat: 'Örn: Standart fatura tahsilatı',
  odeme_gider: 'Örn: Aylık tedarik ödemesi',
  vardiya_nobet: 'Örn: Hafta sonu nöbeti',
  bakim_dongusu: 'Örn: Periyodik araç bakımı',
  teslim_kontrol: 'Örn: Depo mal kabul kontrolü',
  sozlesme: 'Örn: Yıllık hizmet sözleşmesi',
  gorev_atama: 'Örn: Haftalık saha kontrolü',
};

interface DetayEkleBolumuProps {
  gorunumModu: GorunumModu;
  altTipKodu: string;
  altTipEtiketi: string;
  detaySemasi: DetaySemasi;
  ozelAlanDegerleri: Record<string, any>;
  onAlanDegistir: (anahtar: string, deger: any) => void;
  varlikEtiketi: string;
  setVarlikEtiketi: (v: string) => void;
  yeniOzet: string;
  setYeniOzet: (v: string) => void;
  oncelik: OncelikSeviyesi;
  setOncelik: (v: OncelikSeviyesi) => void;
  tahsilatMi: boolean;
  iban: string;
  setIban: (v: string) => void;
  aliciAdi: string;
  setAliciAdi: (v: string) => void;
  bankaAdi: string;
  setBankaAdi: (v: string) => void;
  disBaglantilar: DisBaglanti[];
  topluMod: boolean;
  seciliDisBaglantiId: string;
  setSeciliDisBaglantiId: (v: string) => void;
  altMaddeGirdisi: string;
  setAltMaddeGirdisi: (v: string) => void;
  altMaddeler: string[];
  setAltMaddeler: React.Dispatch<React.SetStateAction<string[]>>;
  hazirEkler: HazirKartEki[];
  setHazirEkler: React.Dispatch<React.SetStateAction<HazirKartEki[]>>;
  gorselSeciliyor: boolean;
  onGorselSec: (kaynak: 'kamera' | 'galeri') => void;
  bumerangGun: number | null;
  bumerangOzelTarih: string;
  bumerangNotu: string;
  onBumerangSec: (gun: number | null, ozelTarih?: string) => void;
  onBumerangNotDegis: (v: string) => void;
  sablonKaydediliyor: boolean;
  onSablonKaydet: (ad: string) => Promise<void>;
  tema: Tema;
  styles: UygulamaStilleri;
}

export function DetayEkleBolumu({
  gorunumModu,
  altTipKodu,
  altTipEtiketi,
  detaySemasi,
  ozelAlanDegerleri,
  onAlanDegistir,
  varlikEtiketi,
  setVarlikEtiketi,
  yeniOzet,
  setYeniOzet,
  oncelik,
  setOncelik,
  tahsilatMi,
  iban,
  setIban,
  aliciAdi,
  setAliciAdi,
  bankaAdi,
  setBankaAdi,
  disBaglantilar,
  topluMod,
  seciliDisBaglantiId,
  setSeciliDisBaglantiId,
  altMaddeGirdisi,
  setAltMaddeGirdisi,
  altMaddeler,
  setAltMaddeler,
  hazirEkler,
  setHazirEkler,
  gorselSeciliyor,
  onGorselSec,
  bumerangGun,
  bumerangOzelTarih,
  bumerangNotu,
  onBumerangSec,
  onBumerangNotDegis,
  sablonKaydediliyor,
  onSablonKaydet,
  tema,
  styles,
}: DetayEkleBolumuProps) {
  const [ibanAlaniAcik, setIbanAlaniAcik] = useState(false);
  const [sablonFormAcik, setSablonFormAcik] = useState(false);
  const [sablonAdi, setSablonAdi] = useState('');

  useEffect(() => {
    setSablonFormAcik(false);
    setSablonAdi('');
    setIbanAlaniAcik(false);
  }, [altTipKodu, gorunumModu]);

  const sablonKaydetGoster =
    gorunumModu === 'kurumsal' || BIREYSEL_SABLON_TIPLERI.has(altTipKodu);
  const sablonPlaceholder =
    SABLON_ORNEK_ADLARI[altTipKodu] ??
    (altTipEtiketi
      ? `Örn: Standart ${altTipEtiketi.toLocaleLowerCase('tr-TR')}`
      : 'Örn: Hızlı şablon adı');

  return (
    <View
      style={{
        borderRadius: 14,
        borderWidth: 1,
        borderColor: tema.sinir,
        backgroundColor: tema.ikincilYuzey,
        padding: 12,
        marginBottom: 12,
        gap: 12,
      }}
    >
      {/* Alt Başlığa Özgü Opsiyonel Detay Alanları */}
      {detaySemasi.detayAlanlari.map((alan) => {
        const deger = ozelAlanDegerleri[alan.anahtar];
        if (alan.tip === 'secim' && alan.secenekler) {
          return (
            <View key={alan.anahtar} style={{ gap: 6 }}>
              <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>{alan.etiket}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {alan.secenekler.map((sec) => {
                  const aktif = deger === sec;
                  return (
                    <TouchableOpacity
                      key={sec}
                      onPress={() => {
                        onAlanDegistir(alan.anahtar, aktif ? '' : sec);
                        Haptics.selectionAsync().catch(() => {});
                      }}
                      style={[
                        styles.filtreHap,
                        { paddingVertical: 6, paddingHorizontal: 10 },
                        aktif && styles.aktifFiltreHap,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filtreYazi,
                          { fontSize: 12 },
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
          <View key={alan.anahtar}>
            <Text style={styles.alanEtiketi}>{alan.etiket}</Text>
            <TextInput
              style={[styles.girdi, { marginBottom: 0, backgroundColor: tema.kart }]}
              value={String(deger ?? '')}
              onChangeText={(v) => onAlanDegistir(alan.anahtar, v)}
              placeholder={alan.placeholder}
              placeholderTextColor={tema.placeholder}
              keyboardType={alan.tip === 'para' || alan.tip === 'sayi' ? 'decimal-pad' : 'default'}
            />
          </View>
        );
      })}

      {/* Varlık / Plaka / Cihaz Etiketi — YALNIZCA izinli 5 alt başlıkta */}
      {detaySemasi.varlikEtiketiGoster ? (
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
              Plaka / Cihaz / Daire (İsteğe Bağlı)
            </Text>
            {varlikEtiketi.trim() ? (
              <TouchableOpacity onPress={() => setVarlikEtiketi('')}>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: tema.vurgu }}>Temizle</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          <TextInput
            style={[styles.girdi, { marginBottom: 0, backgroundColor: tema.kart }]}
            value={varlikEtiketi}
            onChangeText={setVarlikEtiketi}
            placeholder="Örn: 27 ABC 123, B Blok Daire 4, Mutfak Kombisi"
            placeholderTextColor={tema.placeholder}
            maxLength={60}
          />
        </View>
      ) : null}

      {/* Kısa Not */}
      <View>
        <Text style={styles.alanEtiketi}>Kısa Not</Text>
        <TextInput
          style={[
            styles.girdi,
            { minHeight: 68, textAlignVertical: 'top', marginBottom: 0, backgroundColor: tema.kart },
          ]}
          value={yeniOzet}
          onChangeText={setYeniOzet}
          placeholder={detaySemasi.notPlaceholder}
          placeholderTextColor={tema.placeholder}
          multiline
        />
      </View>

      {/* Öncelik (Yalnızca detaySemasi.oncelikGoster === true iken) */}
      {detaySemasi.oncelikGoster ? (
        <View>
          <Text style={styles.alanEtiketi}>Öncelik</Text>
          <View style={[styles.filtreSatir, { marginBottom: 0 }]}>
            {(['Normal', 'Yüksek', 'Acil'] as OncelikSeviyesi[]).map((sev) => {
              const aktifMi = oncelik === sev;
              return (
                <TouchableOpacity
                  key={sev}
                  style={[
                    styles.filtreHap,
                    aktifMi && styles.aktifFiltreHap,
                    aktifMi &&
                      sev === 'Acil' && {
                        backgroundColor: '#FF385C',
                        borderColor: '#FF385C',
                      },
                  ]}
                  onPress={() => {
                    setOncelik(sev);
                    Haptics.selectionAsync().catch(() => {});
                  }}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                      aktifMi &&
                        sev === 'Acil' && {
                          color: '#FFFFFF',
                          fontWeight: '700',
                        },
                    ]}
                  >
                    {sev}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* IBAN / Alıcı (Yalnızca Tahsilat Modunda) */}
      {tahsilatMi ? (
        <View>
          <TouchableOpacity
            onPress={() => setIbanAlaniAcik((o) => !o)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: tema.sinir,
              backgroundColor: tema.kart,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Ionicons name="wallet-outline" size={16} color={tema.metin} />
              <Text style={{ fontSize: 12.5, fontWeight: '600', color: tema.metin }} numberOfLines={1}>
                {iban.trim() ? `IBAN: ${iban.slice(0, 14)}...` : 'IBAN / Alıcı Bilgisi'}
              </Text>
            </View>
            <Ionicons
              name={ibanAlaniAcik ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={tema.ikincilMetin}
            />
          </TouchableOpacity>

          {ibanAlaniAcik ? (
            <View style={{ marginTop: 10 }}>
              <Text style={styles.alanEtiketi}>IBAN</Text>
              <TextInput
                style={styles.girdi}
                value={iban}
                onChangeText={(metin) =>
                  setIban(ibanBicimle(ibanTemizle(metin).slice(0, 26)))
                }
                placeholder="TR00 0000 0000 0000 0000 0000 00"
                placeholderTextColor={tema.placeholder}
                autoCapitalize="characters"
              />
              <Text style={styles.alanEtiketi}>Alıcı Adı</Text>
              <TextInput
                style={styles.girdi}
                value={aliciAdi}
                onChangeText={setAliciAdi}
                placeholder="Örn: Güneş Sitesi Yönetimi"
                placeholderTextColor={tema.placeholder}
              />
              <Text style={styles.alanEtiketi}>Banka Adı</Text>
              <TextInput
                style={[styles.girdi, { marginBottom: 0 }]}
                value={bankaAdi}
                onChangeText={setBankaAdi}
                placeholder="Örn: Ziraat Bankası"
                placeholderTextColor={tema.placeholder}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Dış Bağlantı (Varsa) */}
      {disBaglantilar.length > 0 && !topluMod ? (
        <View>
          <Text style={styles.alanEtiketi}>Dış Bağlantı</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            overScrollMode="never"
            contentContainerStyle={{ gap: 8 }}
          >
            <TouchableOpacity
              style={[styles.filtreHap, !seciliDisBaglantiId && styles.aktifFiltreHap]}
              onPress={() => setSeciliDisBaglantiId('')}
            >
              <Text style={[styles.filtreYazi, !seciliDisBaglantiId && styles.aktifFiltreYazi]}>
                Panel Üyesi
              </Text>
            </TouchableOpacity>
            {disBaglantilar.map((db) => {
              const aktifMi = seciliDisBaglantiId === db.id;
              return (
                <TouchableOpacity
                  key={db.id}
                  style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                  onPress={() => setSeciliDisBaglantiId(db.id)}
                >
                  <Text style={[styles.filtreYazi, aktifMi && styles.aktifFiltreYazi]}>
                    {db.ad_soyad}
                    {db.etiket ? ` · ${db.etiket}` : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Adımlar & Görsel Ekleme (adimlarGoster sıfır tekrar garantisiyle) */}
      <YeniKartEkVeAltMaddeler
        altMaddelerGoster={detaySemasi.adimlarGoster}
        altMaddeBaslik={detaySemasi.adimlarBaslik ?? 'Adımlar'}
        altMaddePlaceholder={detaySemasi.adimlarPlaceholder ?? 'Örn: Adım ekle'}
        altMaddeGirdisi={altMaddeGirdisi}
        setAltMaddeGirdisi={setAltMaddeGirdisi}
        altMaddeler={altMaddeler}
        setAltMaddeler={setAltMaddeler}
        topluMod={topluMod}
        tahsilatMi={tahsilatMi}
        hazirEkler={hazirEkler}
        setHazirEkler={setHazirEkler}
        gorselSeciliyor={gorselSeciliyor}
        onGorselSec={onGorselSec}
        tema={tema}
        styles={styles}
      />

      {/* Sonraki Kontrol Tarihi — YALNIZCA izinli 5 alt başlıkta */}
      {detaySemasi.sonrakiKontrolGoster ? (
        <BumerangTakipSecici
          takipGun={bumerangGun}
          ozelTarih={bumerangOzelTarih}
          takipNotu={bumerangNotu}
          onSec={onBumerangSec}
          onNotDegis={onBumerangNotDegis}
          tema={tema}
          styles={styles}
          baslik={altTipKodu === 'sozlesme' ? 'Yenileme / Kontrol Tarihi' : 'Sonraki Kontrol Tarihi'}
        />
      ) : null}

      {/* Bağlama Uygun Sade Şablon Kaydı */}
      {sablonKaydetGoster ? (
        <View style={{ gap: 8 }}>
          <TouchableOpacity
            onPress={() => setSablonFormAcik((o) => !o)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              alignSelf: 'flex-start',
              paddingVertical: 2,
            }}
          >
            <Ionicons
              name={sablonFormAcik ? 'bookmark' : 'bookmark-outline'}
              size={14}
              color={tema.vurgu}
            />
            <Text style={{ fontSize: 12, fontWeight: '700', color: tema.vurgu }}>
              Bu formu şablon olarak sakla
            </Text>
          </TouchableOpacity>

          {sablonFormAcik ? (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TextInput
                style={[
                  styles.girdi,
                  { flex: 1, marginBottom: 0, paddingVertical: 8, backgroundColor: tema.kart },
                ]}
                value={sablonAdi}
                onChangeText={setSablonAdi}
                placeholder={sablonPlaceholder}
                placeholderTextColor={tema.placeholder}
                maxLength={50}
              />
              <TouchableOpacity
                disabled={!sablonAdi.trim() || sablonKaydediliyor}
                onPress={async () => {
                  const temiz = sablonAdi.trim();
                  if (!temiz) return;
                  await onSablonKaydet(temiz);
                  setSablonAdi('');
                  setSablonFormAcik(false);
                }}
                style={[
                  styles.monokromHapButon,
                  { paddingHorizontal: 12, paddingVertical: 9 },
                  (!sablonAdi.trim() || sablonKaydediliyor) && { opacity: 0.45 },
                ]}
              >
                <Text style={styles.monokromHapButonYazi}>
                  {sablonKaydediliyor ? '...' : 'Sakla'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
