import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  YerelMisafirEslesme,
  yerelEslesmeDegisimDinle,
  yerelMisafirEslesmesiBul,
} from '../../services/yerelRehberServisi';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import {
  AKSIYON_ETIKETLERI,
  HareketKaydi,
  KartEkiKaydi,
  KartKaydi,
  KullaniciKaydi,
  PanelGorunumu,
  PanelUnvanBilgisi,
} from '../../types';
import {
  kisiAdiBul,
  kisiAdiVeEtiketiBul,
  panelAdiBul,
  tarihKisaBicimle,
  tarihSaatBicimle,
  vadeDurumuHesapla,
} from '../../utils/helpers';
import { UnvanRozeti } from '../panelUyeleri/UnvanRozeti';

interface KartDetayZamanCizelgesiProps {
  kart: KartKaydi;
  kullanici: KullaniciKaydi;
  paneller: PanelGorunumu[];
  kopruPanelleri: PanelGorunumu[];
  kullaniciAdlari: Record<string, string>;
  panelEtiketleri: Record<string, string>;
  panelUnvanHaritasi?: Record<string, PanelUnvanBilgisi>;
  kartHareketleri: HareketKaydi[];
  ekler: KartEkiKaydi[];
  eklerYukleniyor: boolean;
  ekYukleniyor: boolean;
  ekHatasi: string;
  bireyselKartMi: boolean;
  gercekMaliKartMi: boolean;
  denetciMi: boolean;
  tamamlandi: boolean;
  kilitliMi: boolean;
  mesgul: boolean;
  onEkGorselSec: (kaynak: 'kamera' | 'galeri') => void;
  onOnizlemeEkiAc: (ek: KartEkiKaydi) => void;
  onGorselBolumuKonum: (y: number) => void;
  gecmisCekmeceAcik: boolean;
  setGecmisCekmeceAcik: React.Dispatch<React.SetStateAction<boolean>>;
  kopruSecimAcik: boolean;
  setKopruSecimAcik: React.Dispatch<React.SetStateAction<boolean>>;
  kopruAktariliyor: boolean;
  onKopruAktar: (hedefPanel: PanelGorunumu) => Promise<void>;
  onDuzeltmeKaydiAc: (kart: KartKaydi) => void;
  tema: Tema;
  styles: UygulamaStilleri;
}

export function KartDetayZamanCizelgesi({
  kart,
  kullanici,
  paneller,
  kopruPanelleri,
  kullaniciAdlari,
  panelEtiketleri,
  panelUnvanHaritasi = {},
  kartHareketleri,
  ekler,
  eklerYukleniyor,
  ekYukleniyor,
  ekHatasi,
  bireyselKartMi,
  gercekMaliKartMi,
  denetciMi,
  tamamlandi,
  kilitliMi,
  mesgul,
  onEkGorselSec,
  onOnizlemeEkiAc,
  onGorselBolumuKonum,
  gecmisCekmeceAcik,
  setGecmisCekmeceAcik,
  kopruSecimAcik,
  setKopruSecimAcik,
  kopruAktariliyor,
  onKopruAktar,
  onDuzeltmeKaydiAc,
  tema,
  styles,
}: KartDetayZamanCizelgesiProps) {
  const [yerelEslesme, setYerelEslesme] =
    useState<YerelMisafirEslesme | null>(null);

  useEffect(() => {
    if (!kart.misafir_erisim_kodu) {
      setYerelEslesme(null);
      return;
    }
    let iptal = false;
    const yukle = () => {
      yerelMisafirEslesmesiBul(kart.id)
        .then((eslesme) => {
          if (!iptal) setYerelEslesme(eslesme);
        })
        .catch(() => {});
    };
    yukle();
    const abonelikTemizle = yerelEslesmeDegisimDinle(yukle);
    return () => {
      iptal = true;
      abonelikTemizle();
    };
  }, [kart.id, kart.misafir_erisim_kodu]);

  const vadeBilgisi = kart.vade_tarihi
    ? vadeDurumuHesapla(kart.vade_tarihi)
    : null;

  const kronolojikHareketler = [...kartHareketleri].sort(
    (a, b) =>
      new Date(a.olusturulma_tarihi).getTime() -
      new Date(b.olusturulma_tarihi).getTime()
  );

  const gorselEklenebilirMi = !denetciMi && !kilitliMi;

  return (
    <>
      {/* KVKK Korumalı Dekont & Fotoğraf Kanıtları */}
      <View
        onLayout={(e) => onGorselBolumuKonum(e.nativeEvent.layout.y)}
        style={{ marginBottom: 16, gap: 10 }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[styles.bolumBaslik, { marginBottom: 0 }]}>
              {gercekMaliKartMi
                ? `Görsel & Dekontlar (${ekler.length})`
                : `Kanıt Görselleri (${ekler.length})`}
            </Text>
            {kart.gorsel_zorunlu ? (
              <View
                style={[
                  styles.durumRozet,
                  { backgroundColor: tema.uyariYumusak },
                ]}
              >
                <Text style={[styles.durumRozetYazi, { color: tema.uyari }]}>
                  Zorunlu
                </Text>
              </View>
            ) : null}
          </View>

          {gorselEklenebilirMi ? (
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity
                onPress={() => onEkGorselSec('kamera')}
                disabled={ekYukleniyor}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  backgroundColor: tema.ikincilYuzey,
                }}
              >
                <Ionicons name="camera-outline" size={14} color={tema.metin} />
                <Text
                  style={{ fontSize: 11.5, fontWeight: '600', color: tema.metin }}
                >
                  Kamera
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => onEkGorselSec('galeri')}
                disabled={ekYukleniyor}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  backgroundColor: tema.ikincilYuzey,
                }}
              >
                <Ionicons name="images-outline" size={14} color={tema.metin} />
                <Text
                  style={{ fontSize: 11.5, fontWeight: '600', color: tema.metin }}
                >
                  Galeri
                </Text>
              </TouchableOpacity>
            </View>
          ) : kilitliMi ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="lock-closed" size={12} color={tema.solukMetin} />
              <Text style={{ fontSize: 11, color: tema.solukMetin, fontWeight: '600' }}>
                Kilitli Kanıt
              </Text>
            </View>
          ) : null}
        </View>

        {ekYukleniyor ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ActivityIndicator size="small" color={tema.metin} />
            <Text style={styles.panelEtiket}>KVKK güvenli ek yükleniyor...</Text>
          </View>
        ) : null}

        {ekHatasi ? (
          <Text style={[styles.hataYazi, { marginTop: 0 }]}>{ekHatasi}</Text>
        ) : null}

        {eklerYukleniyor ? (
          <ActivityIndicator size="small" color={tema.ikincilMetin} />
        ) : ekler.length === 0 ? (
          <Text style={styles.panelEtiket}>
            {gercekMaliKartMi
              ? 'Henüz görsel veya dekont eklenmemiş.'
              : 'Henüz kanıt görseli eklenmemiş.'}
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10 }}
          >
            {ekler.map((ek) => (
              <TouchableOpacity
                key={ek.id}
                activeOpacity={0.85}
                onPress={() => onOnizlemeEkiAc(ek)}
                style={{
                  width: 146,
                  borderRadius: 12,
                  overflow: 'hidden',
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  backgroundColor: tema.ikincilYuzey,
                }}
              >
                {ek.imzaliUrl ? (
                  <Image
                    source={{ uri: ek.imzaliUrl }}
                    style={{ width: 146, height: 96, backgroundColor: '#0A0C10' }}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={{
                      width: 146,
                      height: 96,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: tema.kart,
                    }}
                  >
                    <Ionicons
                      name="image-outline"
                      size={24}
                      color={tema.ikincilMetin}
                    />
                  </View>
                )}
                <View style={{ padding: 8, gap: 4 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <Text
                      style={{ fontSize: 11.5, fontWeight: '700', color: tema.metin }}
                    >
                      {ek.ek_tipi === 'dekont'
                        ? 'Dekont'
                        : ek.ek_tipi === 'belge'
                        ? 'Belge'
                        : 'Fotoğraf'}
                      {(ek.revize_turu ?? 0) > 0 ? ` (Tur ${ek.revize_turu})` : ''}
                    </Text>
                    <Text
                      style={{ fontSize: 10, fontWeight: '600', color: tema.basari }}
                    >
                      {ek.sansur_uygulandi ? 'Sansürlü' : 'EXIF Temiz'}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 10, color: tema.ikincilMetin }} numberOfLines={1}>
                    {ek.yukleyen_ad_soyad || 'Üye'}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>

      {/* Kronolojik Zaman Çizelgesi (Timeline) */}
      <View
        style={{
          backgroundColor: tema.ikincilYuzey,
          borderWidth: 1,
          borderColor: tema.sinir,
          borderRadius: 14,
          padding: 12,
          marginBottom: 12,
          gap: 10,
        }}
      >
        <Text style={{ fontSize: 13.5, fontWeight: '700', color: tema.metin }}>
          Kart Zaman Çizelgesi ({kronolojikHareketler.length})
        </Text>

        {kronolojikHareketler.length === 0 ? (
          <Text style={styles.panelEtiket}>
            Henüz kronolojik hareket kaydı görünmüyor.
          </Text>
        ) : (
          kronolojikHareketler.map((h, idx) => {
            const sonMu = idx === kronolojikHareketler.length - 1;
            const revizeMi = h.aksiyon_etiketi === 'revize_istendi';
            const teslimMi = h.aksiyon_etiketi === 'teslim_edildi';
            const tamamMi =
              h.aksiyon_etiketi === 'tamamlandi' ||
              h.aksiyon_etiketi === 'kisi_onaylandi';
            const noktaRenk = tamamMi
              ? tema.basari
              : revizeMi
              ? tema.hata
              : teslimMi
              ? tema.uyari
              : tema.vurgu;

            return (
              <View key={h.id} style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ alignItems: 'center', width: 16 }}>
                  <View
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: noktaRenk,
                      marginTop: 4,
                    }}
                  />
                  {!sonMu ? (
                    <View
                      style={{
                        width: 2,
                        flex: 1,
                        backgroundColor: tema.sinir,
                        marginTop: 4,
                        minHeight: 18,
                      }}
                    />
                  ) : null}
                </View>
                <View style={{ flex: 1, paddingBottom: sonMu ? 2 : 10, gap: 2 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '700',
                        color: noktaRenk,
                      }}
                    >
                      {AKSIYON_ETIKETLERI[h.aksiyon_etiketi] ??
                        h.aksiyon_etiketi}
                    </Text>
                    <Text style={{ fontSize: 11, color: tema.solukMetin }}>
                      {tarihSaatBicimle(h.olusturulma_tarihi)}
                    </Text>
                  </View>
                  {h.aciklama_notu ? (
                    <Text style={{ fontSize: 12.5, color: tema.metin }}>
                      {h.aciklama_notu}
                    </Text>
                  ) : null}
                  <Text style={{ fontSize: 11, color: tema.ikincilMetin }}>
                    {h.aksiyon_etiketi === 'misafir_onayladi' &&
                    !h.yapan_kullanici_id
                      ? yerelEslesme?.yerelAd ||
                        (kart.misafir_alici_adi &&
                        !/^(kişi|alıcı)$/i.test(kart.misafir_alici_adi.trim()) &&
                        !/^alıcı\s*#\d+$/i.test(kart.misafir_alici_adi.trim())
                          ? kart.misafir_alici_adi.trim()
                          : 'Web Alıcısı')
                      : kisiAdiBul(
                          h.yapan_kullanici_id,
                          kullaniciAdlari,
                          kullanici
                        )}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Kayıt Detayı ve Bağlı Panel Çekmecesi */}
      <TouchableOpacity
        activeOpacity={0.78}
        onPress={() => {
          void Haptics.selectionAsync();
          setGecmisCekmeceAcik((v) => !v);
        }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: tema.ikincilYuzey,
          borderWidth: 1,
          borderColor: tema.sinir,
          borderRadius: 14,
          paddingHorizontal: 14,
          paddingVertical: 12,
          marginTop: 2,
          marginBottom: gecmisCekmeceAcik ? 10 : 6,
        }}
      >
        <Text
          style={{ fontSize: 13.5, fontWeight: '700', color: tema.metin }}
        >
          Kayıt Bilgileri ve Seçenekler
        </Text>
        <Ionicons
          name={gecmisCekmeceAcik ? 'chevron-up' : 'chevron-down'}
          size={17}
          color={tema.solukMetin}
        />
      </TouchableOpacity>

      {gecmisCekmeceAcik ? (
        <View style={{ gap: 10 }}>
          <View style={[styles.detayBilgiKutu, { opacity: 0.92 }]}>
            <View style={styles.detayBilgiSatir}>
              <Text style={styles.detayEtiket}>Panel</Text>
              <Text style={styles.detayDeger}>
                {panelAdiBul(kart.panel_id, paneller)}
              </Text>
            </View>
            <View style={styles.detayBilgiSatir}>
              <Text style={styles.detayEtiket}>Gönderen</Text>
              <View
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  flexWrap: 'wrap',
                  gap: 6,
                }}
              >
                {!bireyselKartMi ? (
                  <UnvanRozeti
                    kompakt
                    bilgi={
                      panelUnvanHaritasi?.[
                        `${kart.panel_id}:${kart.gonderen_kullanici_id}`
                      ]
                    }
                  />
                ) : null}
                <Text style={styles.detayDeger}>
                  {bireyselKartMi
                    ? kisiAdiBul(
                        kart.gonderen_kullanici_id,
                        kullaniciAdlari,
                        kullanici
                      )
                    : kisiAdiVeEtiketiBul(
                        kart.panel_id,
                        kart.gonderen_kullanici_id,
                        kullaniciAdlari,
                        panelEtiketleri,
                        kullanici
                      )}
                </Text>
              </View>
            </View>
            {kart.hedef_kullanici_id &&
            kart.hedef_kullanici_id !== kart.gonderen_kullanici_id ? (
              <View style={styles.detayBilgiSatir}>
                <Text style={styles.detayEtiket}>
                  {bireyselKartMi ? 'Katılımcı' : 'Muhatap'}
                </Text>
                <View
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    flexWrap: 'wrap',
                    gap: 6,
                  }}
                >
                  {!bireyselKartMi ? (
                    <UnvanRozeti
                      kompakt
                      bilgi={
                        panelUnvanHaritasi?.[
                          `${kart.panel_id}:${kart.hedef_kullanici_id}`
                        ]
                      }
                    />
                  ) : null}
                  <Text style={styles.detayDeger}>
                    {bireyselKartMi
                      ? kisiAdiBul(
                          kart.hedef_kullanici_id,
                          kullaniciAdlari,
                          kullanici
                        )
                      : kisiAdiVeEtiketiBul(
                          kart.panel_id,
                          kart.hedef_kullanici_id,
                          kullaniciAdlari,
                          panelEtiketleri,
                          kullanici
                        )}
                  </Text>
                </View>
              </View>
            ) : null}
            <View style={styles.detayBilgiSatir}>
              <Text style={styles.detayEtiket}>Oluşturulma</Text>
              <Text style={styles.detayDeger}>
                {tarihSaatBicimle(kart.olusturulma_tarihi)}
              </Text>
            </View>
            {kart.vade_tarihi ? (
              <View style={styles.detayBilgiSatir}>
                <Text style={styles.detayEtiket}>Son Ödeme</Text>
                <Text
                  style={[
                    styles.detayDeger,
                    vadeBilgisi?.geciktiMi && !tamamlandi
                      ? { color: tema.hata }
                      : vadeBilgisi?.bugunMu && !tamamlandi
                      ? { color: tema.uyari }
                      : undefined,
                  ]}
                >
                  {tarihKisaBicimle(kart.vade_tarihi)}
                  {vadeBilgisi && !tamamlandi ? ` (${vadeBilgisi.etiket})` : ''}
                </Text>
              </View>
            ) : null}
          </View>

          {!bireyselKartMi &&
          !denetciMi &&
          !kilitliMi &&
          kopruPanelleri.length > 0 ? (
            <View style={{ marginBottom: 6, gap: 8 }}>
              <TouchableOpacity
                onPress={() => setKopruSecimAcik((o) => !o)}
                disabled={kopruAktariliyor}
                style={[
                  styles.ikincilButon,
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  },
                ]}
              >
                <Ionicons
                  name="git-network-outline"
                  size={16}
                  color={tema.metin}
                />
                <Text style={styles.ikincilButonYazi}>
                  {kopruAktariliyor ? 'Aktarılıyor...' : 'Bağlı Panele Aktar'}
                </Text>
              </TouchableOpacity>

              {kopruSecimAcik ? (
                <View
                  style={{
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                    backgroundColor: tema.ikincilYuzey,
                    padding: 10,
                    gap: 6,
                  }}
                >
                  <Text style={styles.alanEtiketi}>Hedef Bağlı Panel</Text>
                  <View style={styles.filtreSatir}>
                    {kopruPanelleri.map((hedefPanel) => (
                      <TouchableOpacity
                        key={hedefPanel.id}
                        disabled={kopruAktariliyor}
                        onPress={() => void onKopruAktar(hedefPanel)}
                        style={styles.filtreHap}
                      >
                        <Text style={styles.filtreYazi}>{hedefPanel.ad}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}

          {tamamlandi ? (
            <View style={[styles.tamamSatir, { marginBottom: 6 }]}>
              <View style={styles.kategoriSatir}>
                <Ionicons name="lock-closed" size={16} color={tema.basari} />
                <Text style={[styles.detayDeger, { color: tema.basari }]}>
                  Kapanmış Kanıt (Salt-Okunur)
                </Text>
              </View>
              {!denetciMi && !kilitliMi ? (
                <TouchableOpacity
                  style={styles.duzeltmeButon}
                  onPress={() => onDuzeltmeKaydiAc(kart)}
                  disabled={mesgul}
                >
                  <Text style={styles.duzeltmeYazi}>
                    {mesgul ? 'İşleniyor...' : 'Düzeltme Kaydı Aç'}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </>
  );
}
