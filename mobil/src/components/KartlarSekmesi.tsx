import React, { useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { styles } from '../styles';
import {
  HareketKaydi,
  KartKaydi,
  KartYonFiltresi,
  KullaniciKaydi,
  PanelGorunumu,
} from '../types';
import {
  kalipBilgisi,
  karsiTarafOnayiBekleniyorMu,
  kisiAdiVeEtiketiBul,
  panelAdiBul,
} from '../utils/helpers';

interface KartlarSekmesiProps {
  kullanici: KullaniciKaydi;
  kartlar: KartKaydi[];
  paneller: PanelGorunumu[];
  hareketler: HareketKaydi[];
  kullaniciAdlari: Record<string, string>;
  panelEtiketleri: Record<string, string>;
  kartYonFiltresi: KartYonFiltresi;
  setKartYonFiltresi: (filtre: KartYonFiltresi) => void;
  seciliPanelFiltresi: string | null;
  setSeciliPanelFiltresi: (panelId: string | null) => void;
  islemdekiKartId: string | null;
  onKartIslemYap: (kart: KartKaydi) => void;
  onDuzeltmeKaydiAc: (kart: KartKaydi) => void;
}

export function KartlarSekmesi({
  kullanici,
  kartlar,
  paneller,
  hareketler,
  kullaniciAdlari,
  panelEtiketleri,
  kartYonFiltresi,
  setKartYonFiltresi,
  seciliPanelFiltresi,
  setSeciliPanelFiltresi,
  islemdekiKartId,
  onKartIslemYap,
  onDuzeltmeKaydiAc,
}: KartlarSekmesiProps) {
  const filtrelenmisKartlar = useMemo(() => {
    let liste = kartlar;
    if (seciliPanelFiltresi) {
      liste = liste.filter((k) => k.panel_id === seciliPanelFiltresi);
    }
    if (kartYonFiltresi === 'bana_gelenler') {
      return liste.filter((k) => k.hedef_kullanici_id === kullanici.id);
    }
    if (kartYonFiltresi === 'gonderdiklerim') {
      return liste.filter(
        (k) =>
          k.gonderen_kullanici_id === kullanici.id &&
          k.hedef_kullanici_id !== kullanici.id
      );
    }
    return liste;
  }, [kartlar, seciliPanelFiltresi, kartYonFiltresi, kullanici.id]);

  return (
    <>
      <Text style={styles.bolumBaslik}>
        Canlı Aksiyon Kartları (
        {filtrelenmisKartlar.filter((k) => k.durum !== 'tamamlandi').length} açık)
      </Text>

      {seciliPanelFiltresi ? (
        <View style={styles.filtreSatir}>
          <TouchableOpacity
            style={styles.panelFiltreEtiketHap}
            onPress={() => setSeciliPanelFiltresi(null)}
          >
            <Text style={styles.panelFiltreEtiketYazi}>
              Panel: {panelAdiBul(seciliPanelFiltresi, paneller)} ✕
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.filtreSatir}>
        {(
          [
            ['tumu', 'Tümü'],
            ['bana_gelenler', 'Bana Gelenler'],
            ['gonderdiklerim', 'Gönderdiklerim'],
          ] as const
        ).map(([deger, etiket]) => (
          <TouchableOpacity
            key={deger}
            style={[
              styles.filtreHap,
              kartYonFiltresi === deger && styles.aktifFiltreHap,
            ]}
            onPress={() => setKartYonFiltresi(deger)}
          >
            <Text style={styles.filtreYazi}>{etiket}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {filtrelenmisKartlar.length === 0 ? (
        <View style={styles.bilgiSeridi}>
          <Text style={styles.bilgiSeridiYazi}>
            Bu filtrede görüntülenecek aksiyon kartı bulunmuyor.
          </Text>
        </View>
      ) : null}

      {filtrelenmisKartlar.map((kart) => {
        const bilgi = kalipBilgisi(kart.kalip);
        const tamamlandi = kart.durum === 'tamamlandi';
        const teyitBekliyor = kart.durum === 'teyit_bekliyor';
        const karsiOnayKilidi = karsiTarafOnayiBekleniyorMu(
          kart,
          kullanici.id,
          hareketler
        );
        const mesgul = islemdekiKartId === kart.id;
        const banaGelenMi = kart.hedef_kullanici_id === kullanici.id;
        const gonderdigimMi =
          kart.gonderen_kullanici_id === kullanici.id &&
          kart.hedef_kullanici_id !== kullanici.id;

        return (
          <View key={kart.id} style={styles.kart}>
            <View style={styles.kartUst}>
              <Text style={styles.kalipRozet}>{bilgi.etiket}</Text>
              <View style={styles.kartUstSag}>
                {(banaGelenMi || gonderdigimMi) && (
                  <View
                    style={[
                      styles.yonRozet,
                      banaGelenMi
                        ? styles.banaGelenRozet
                        : styles.gonderdigimRozet,
                    ]}
                  >
                    <Text
                      style={[
                        styles.yonRozetYazi,
                        banaGelenMi
                          ? styles.banaGelenRozetYazi
                          : styles.gonderdigimRozetYazi,
                      ]}
                    >
                      {banaGelenMi ? 'Bana Gelen' : 'Gönderdiğim'}
                    </Text>
                  </View>
                )}
                <Text style={styles.panelEtiket}>
                  {panelAdiBul(kart.panel_id, paneller)}
                </Text>
              </View>
            </View>

            <Text style={styles.kartBaslik}>
              {kart.baslik}
              {kart.tutar ? ` — ${kart.tutar} ${kart.para_birimi}` : ''}
            </Text>

            <Text style={styles.kisiSatiri}>
              Gönderen:{' '}
              {kisiAdiVeEtiketiBul(
                kart.panel_id,
                kart.gonderen_kullanici_id,
                kullaniciAdlari,
                panelEtiketleri,
                kullanici
              )}{' '}
              • Hedef:{' '}
              {kisiAdiVeEtiketiBul(
                kart.panel_id,
                kart.hedef_kullanici_id,
                kullaniciAdlari,
                panelEtiketleri,
                kullanici
              )}
            </Text>

            {kart.aciklama ? (
              <Text style={styles.kartOzet}>{kart.aciklama}</Text>
            ) : null}

            <View style={styles.aksiyonSatir}>
              {!tamamlandi ? (
                karsiOnayKilidi ? (
                  <View style={styles.karsiOnayBekliyorKutu}>
                    <Text style={styles.karsiOnayBekliyorYazi}>
                      Karşı tarafın onayı bekleniyor
                    </Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[
                      styles.aksiyonButon,
                      teyitBekliyor && styles.teyitButon,
                      mesgul && { opacity: 0.6 },
                    ]}
                    onPress={() => onKartIslemYap(kart)}
                    disabled={mesgul}
                  >
                    <Text style={styles.aksiyonButonYazi}>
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
                  <Text style={styles.tamamYazi}>Tamamlandı (DB Kayıtlı)</Text>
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
          </View>
        );
      })}
    </>
  );
}
