import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import React, {
  ComponentRef,
  RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../styles';
import { KALIP_GORSELLERI, Tema } from '../theme';
import {
  AKSIYON_ETIKETLERI,
  HareketKaydi,
  KART_DURUM_ETIKETLERI,
  KartKaydi,
  KullaniciKaydi,
  PanelGorunumu,
} from '../types';
import {
  ibanBicimle,
  ibanTemizle,
  kalipBilgisi,
  karsiTarafOnayiBekleniyorMu,
  kisiAdiBul,
  kisiAdiVeEtiketiBul,
  panelAdiBul,
  tarihKisaBicimle,
  tarihSaatBicimle,
  tutarBicimle,
  vadeDurumuHesapla,
} from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface KartDetayModaliProps {
  kart: KartKaydi | null;
  kullanici: KullaniciKaydi | null;
  paneller: PanelGorunumu[];
  hareketler: HareketKaydi[];
  kullaniciAdlari: Record<string, string>;
  panelEtiketleri: Record<string, string>;
  islemdekiKartId: string | null;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
  onKartIslemYap: (kart: KartKaydi) => void;
  onDuzeltmeKaydiAc: (kart: KartKaydi) => void;
}

export function KartDetayModali({
  kart,
  kullanici,
  paneller,
  hareketler,
  kullaniciAdlari,
  panelEtiketleri,
  islemdekiKartId,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onKartIslemYap,
  onDuzeltmeKaydiAc,
}: KartDetayModaliProps) {
  const [kopyalananAlan, setKopyalananAlan] = useState<
    'iban' | 'alici' | 'aciklama' | null
  >(null);
  const kopyaZamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setKopyalananAlan(null);
    return () => {
      if (kopyaZamanlayiciRef.current) {
        clearTimeout(kopyaZamanlayiciRef.current);
      }
    };
  }, [kart?.id]);

  const kartHareketleri = useMemo(() => {
    if (!kart) return [];
    return hareketler.filter((h) => h.kart_id === kart.id);
  }, [kart, hareketler]);

  if (!kart || !kullanici) return null;

  const panoyaKopyala = async (
    alan: 'iban' | 'alici' | 'aciklama',
    metin: string
  ) => {
    if (!metin.trim()) return;
    await Clipboard.setStringAsync(metin.trim());
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setKopyalananAlan(alan);
    if (kopyaZamanlayiciRef.current) {
      clearTimeout(kopyaZamanlayiciRef.current);
    }
    kopyaZamanlayiciRef.current = setTimeout(() => {
      setKopyalananAlan(null);
    }, 2000);
  };

  const odemeBilgisiVarMi =
    kart.kalip === 'tahsilat_odeme' &&
    Boolean(
      kart.iban?.trim() ||
        kart.alici_adi?.trim() ||
        kart.banka_adi?.trim() ||
        kart.odeme_aciklamasi?.trim()
    );
  const vadeBilgisi =
    kart.kalip === 'tahsilat_odeme' && kart.vade_tarihi
      ? vadeDurumuHesapla(kart.vade_tarihi)
      : null;

  const bilgi = kalipBilgisi(kart.kalip);
  const gorsel = KALIP_GORSELLERI[kart.kalip];
  const kalipRenk = tema.koyuMu ? gorsel.renkKoyu : gorsel.renkAcik;
  const tamamlandi = kart.durum === 'tamamlandi';
  const teyitBekliyor = kart.durum === 'teyit_bekliyor';
  const karsiOnayKilidi = karsiTarafOnayiBekleniyorMu(
    kart,
    kullanici.id,
    hareketler
  );
  const mesgul = islemdekiKartId === kart.id;

  const durumArkaPlan = tamamlandi
    ? tema.basariYumusak
    : teyitBekliyor
    ? tema.uyariYumusak
    : tema.ikincilYuzey;
  const durumYaziRenk = tamamlandi
    ? tema.basari
    : teyitBekliyor
    ? tema.uyari
    : tema.solukMetin;

  return (
    <BottomSheetKapsayici
      acikMi={Boolean(kart)}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
    >
      <View style={styles.modalUst}>
        <View style={styles.kategoriSatir}>
          <Ionicons name={gorsel.ikon} size={17} color={kalipRenk} />
          <Text style={[styles.kalipRozet, { color: kalipRenk }]}>
            {bilgi.etiket}
          </Text>
          <View style={[styles.durumRozet, { backgroundColor: durumArkaPlan }]}>
            <Text style={[styles.durumRozetYazi, { color: durumYaziRenk }]}>
              {KART_DURUM_ETIKETLERI[kart.durum] ?? kart.durum}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={[styles.ekranBaslik, { fontSize: 21, marginBottom: 4 }]}>
          {kart.baslik}
        </Text>

        {kart.tutar !== null && kart.tutar !== undefined ? (
          <Text
            style={[
              styles.tutarVurgu,
              { fontSize: 22, color: kalipRenk, marginBottom: 8 },
            ]}
          >
            {tutarBicimle(kart.tutar, kart.para_birimi)}
          </Text>
        ) : null}

        {kart.aciklama ? (
          <Text style={[styles.kartOzet, { marginBottom: 6 }]}>
            {kart.aciklama}
          </Text>
        ) : (
          <Text style={[styles.panelEtiket, { marginBottom: 6 }]}>
            Ek açıklama notu bulunmuyor.
          </Text>
        )}

        {odemeBilgisiVarMi ? (
          <View
            style={{
              backgroundColor: tema.ikincilYuzey,
              borderWidth: 1,
              borderColor: tema.sinir,
              borderRadius: 18,
              padding: 14,
              marginBottom: 14,
              gap: 10,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <Ionicons
                  name="wallet-outline"
                  size={16}
                  color={tema.metin}
                />
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '700',
                    color: tema.metin,
                  }}
                >
                  Ödeme Bilgileri
                </Text>
              </View>
              {kart.banka_adi ? (
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: tema.solukMetin,
                  }}
                >
                  {kart.banka_adi}
                </Text>
              ) : null}
            </View>

            {kart.iban ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  paddingTop: 8,
                  borderTopWidth: 1,
                  borderTopColor: tema.sinir,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.detayEtiket}>IBAN</Text>
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '700',
                      color: tema.metin,
                      marginTop: 2,
                    }}
                  >
                    {ibanBicimle(kart.iban)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor:
                      kopyalananAlan === 'iban'
                        ? tema.basariYumusak
                        : tema.kart,
                    borderWidth: 1,
                    borderColor:
                      kopyalananAlan === 'iban' ? tema.basari : tema.sinir,
                  }}
                  onPress={() =>
                    panoyaKopyala('iban', ibanTemizle(kart.iban))
                  }
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '700',
                      color:
                        kopyalananAlan === 'iban'
                          ? tema.basari
                          : tema.metin,
                    }}
                  >
                    {kopyalananAlan === 'iban' ? 'Kopyalandı ✓' : 'Kopyala'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {kart.alici_adi ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  paddingTop: 8,
                  borderTopWidth: 1,
                  borderTopColor: tema.sinir,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.detayEtiket}>Alıcı Adı</Text>
                  <Text style={[styles.detayDeger, { marginTop: 2 }]}>
                    {kart.alici_adi}
                  </Text>
                </View>
                <TouchableOpacity
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor:
                      kopyalananAlan === 'alici'
                        ? tema.basariYumusak
                        : tema.kart,
                    borderWidth: 1,
                    borderColor:
                      kopyalananAlan === 'alici' ? tema.basari : tema.sinir,
                  }}
                  onPress={() => panoyaKopyala('alici', kart.alici_adi ?? '')}
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '700',
                      color:
                        kopyalananAlan === 'alici'
                          ? tema.basari
                          : tema.metin,
                    }}
                  >
                    {kopyalananAlan === 'alici' ? 'Kopyalandı ✓' : 'Kopyala'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                paddingTop: 8,
                borderTopWidth: 1,
                borderTopColor: tema.sinir,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.detayEtiket}>Ödeme Açıklaması</Text>
                <Text style={[styles.detayDeger, { marginTop: 2 }]}>
                  {kart.odeme_aciklamasi?.trim() || kart.baslik}
                </Text>
              </View>
              <TouchableOpacity
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor:
                    kopyalananAlan === 'aciklama'
                      ? tema.basariYumusak
                      : tema.kart,
                  borderWidth: 1,
                  borderColor:
                    kopyalananAlan === 'aciklama' ? tema.basari : tema.sinir,
                }}
                onPress={() =>
                  panoyaKopyala(
                    'aciklama',
                    kart.odeme_aciklamasi?.trim() || kart.baslik
                  )
                }
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '700',
                    color:
                      kopyalananAlan === 'aciklama'
                        ? tema.basari
                        : tema.metin,
                  }}
                >
                  {kopyalananAlan === 'aciklama' ? 'Kopyalandı ✓' : 'Kopyala'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        <View style={styles.detayBilgiKutu}>
          <View style={styles.detayBilgiSatir}>
            <Text style={styles.detayEtiket}>Panel</Text>
            <Text style={styles.detayDeger}>
              {panelAdiBul(kart.panel_id, paneller)}
            </Text>
          </View>
          <View style={styles.detayBilgiSatir}>
            <Text style={styles.detayEtiket}>Gönderen</Text>
            <Text style={styles.detayDeger}>
              {kisiAdiVeEtiketiBul(
                kart.panel_id,
                kart.gonderen_kullanici_id,
                kullaniciAdlari,
                panelEtiketleri,
                kullanici
              )}
            </Text>
          </View>
          <View style={styles.detayBilgiSatir}>
            <Text style={styles.detayEtiket}>Muhatap</Text>
            <Text style={styles.detayDeger}>
              {kisiAdiVeEtiketiBul(
                kart.panel_id,
                kart.hedef_kullanici_id,
                kullaniciAdlari,
                panelEtiketleri,
                kullanici
              )}
            </Text>
          </View>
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

        <View style={{ marginBottom: 16 }}>
          {!tamamlandi ? (
            karsiOnayKilidi ? (
              <View style={styles.karsiOnayBekliyorKutu}>
                <Ionicons name="time-outline" size={16} color={tema.uyari} />
                <Text style={styles.karsiOnayBekliyorYazi}>
                  Karşı tarafın onayı bekleniyor
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[
                  styles.monokromHapButon,
                  { width: '100%', paddingVertical: 13 },
                  teyitBekliyor && styles.teyitHapButon,
                  mesgul && { opacity: 0.6 },
                ]}
                onPress={() => onKartIslemYap(kart)}
                disabled={mesgul}
              >
                <Ionicons
                  name={
                    teyitBekliyor
                      ? 'shield-checkmark-outline'
                      : 'checkmark-circle-outline'
                  }
                  size={18}
                  color={teyitBekliyor ? '#FFFFFF' : tema.monokromButonYazi}
                />
                <Text
                  style={[
                    styles.monokromHapButonYazi,
                    teyitBekliyor && styles.teyitHapButonYazi,
                  ]}
                >
                  {mesgul
                    ? 'Kaydediliyor...'
                    : kart.kalip === 'tahsilat_odeme'
                    ? teyitBekliyor
                      ? 'Ödemeyi Onayla'
                      : 'Ödemeyi Yaptım · Teyit İste'
                    : bilgi.kritikMi && !teyitBekliyor
                    ? 'Teyit Adımına Al'
                    : teyitBekliyor
                    ? 'Onayı Tamamla'
                    : 'Tek Dokunuşla Tamamla'}
                </Text>
              </TouchableOpacity>
            )
          ) : (
            <View style={styles.tamamSatir}>
              <View style={styles.kategoriSatir}>
                <Ionicons
                  name="checkmark-done-circle"
                  size={18}
                  color={tema.basari}
                />
                <Text style={[styles.detayDeger, { color: tema.basari }]}>
                  Tamamlandı (Kayıtlı)
                </Text>
              </View>
              <TouchableOpacity
                style={styles.duzeltmeButon}
                onPress={() => onDuzeltmeKaydiAc(kart)}
                disabled={mesgul}
              >
                <Text style={styles.duzeltmeYazi}>
                  {mesgul ? 'İşleniyor...' : 'Düzeltme Kaydı Aç'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <Text style={[styles.bolumBaslik, { marginBottom: 6 }]}>
          Kart Hareket Geçmişi ({kartHareketleri.length})
        </Text>

        {kartHareketleri.length === 0 ? (
          <Text style={styles.panelEtiket}>
            Bu karta ait hareket kaydı henüz görünmüyor.
          </Text>
        ) : (
          kartHareketleri.map((h) => {
            const ikon: keyof typeof Ionicons.glyphMap =
              h.aksiyon_etiketi === 'tamamlandi'
                ? 'checkmark-circle'
                : h.aksiyon_etiketi === 'teyit_istendi'
                ? 'hourglass-outline'
                : h.aksiyon_etiketi === 'duzeltme_kaydi'
                ? 'refresh-circle-outline'
                : 'document-text-outline';

            return (
              <View key={h.id} style={styles.hareketSatir}>
                <View style={styles.hareketIkonDaire}>
                  <Ionicons name={ikon} size={15} color={tema.vurgu} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.kartUst}>
                    <Text style={[styles.detayDeger, { textAlign: 'left' }]}>
                      {AKSIYON_ETIKETLERI[h.aksiyon_etiketi] ??
                        h.aksiyon_etiketi}
                    </Text>
                    <Text style={styles.panelEtiket}>
                      {tarihSaatBicimle(h.olusturulma_tarihi)}
                    </Text>
                  </View>
                  {h.aciklama_notu ? (
                    <Text style={styles.kisiSatiri}>{h.aciklama_notu}</Text>
                  ) : null}
                  <Text style={styles.panelEtiket}>
                    İşlemi yapan:{' '}
                    {kisiAdiBul(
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
      </ScrollView>
    </BottomSheetKapsayici>
  );
}
