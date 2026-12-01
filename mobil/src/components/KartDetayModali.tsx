import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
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
  kalipBilgisi,
  karsiTarafOnayiBekleniyorMu,
  kisiAdiBul,
  kisiAdiVeEtiketiBul,
  panelAdiBul,
  tarihSaatBicimle,
  tutarBicimle,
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
  onKapat,
  onKartIslemYap,
  onDuzeltmeKaydiAc,
}: KartDetayModaliProps) {
  const kartHareketleri = useMemo(() => {
    if (!kart) return [];
    return hareketler.filter((h) => h.kart_id === kart.id);
  }, [kart, hareketler]);

  if (!kart || !kullanici) return null;

  const bilgi = kalipBilgisi(kart.kalip);
  const gorsel = KALIP_GORSELLERI[kart.kalip];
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
    : tema.vurguYumusak;
  const durumYaziRenk = tamamlandi
    ? tema.basari
    : teyitBekliyor
    ? tema.uyari
    : tema.vurgu;

  const ikonKapsulArkaPlan = tema.koyuMu
    ? gorsel.yumusakKoyu
    : gorsel.yumusakAcik;

  return (
    <BottomSheetKapsayici
      acikMi={Boolean(kart)}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
    >
      <View style={styles.modalUst}>
        <View style={styles.kategoriSatir}>
          <View
            style={[
              styles.ikonKapsul,
              { backgroundColor: ikonKapsulArkaPlan },
            ]}
          >
            <Ionicons name={gorsel.ikon} size={16} color={gorsel.renk} />
          </View>
          <Text style={[styles.kalipRozet, { color: gorsel.renk }]}>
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
        <Text style={[styles.ekranBaslik, { fontSize: 20, marginBottom: 4 }]}>
          {kart.baslik}
        </Text>

        {kart.tutar !== null && kart.tutar !== undefined ? (
          <Text
            style={[
              styles.tutarVurgu,
              { fontSize: 22, color: gorsel.renk, marginBottom: 8 },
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
