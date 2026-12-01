import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, View } from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import { AKSIYON_ETIKETLERI, HareketKaydi } from '../types';
import { tarihSaatBicimle } from '../utils/helpers';

interface GecmisSekmesiProps {
  hareketler: HareketKaydi[];
  tema: Tema;
  styles: UygulamaStilleri;
}

export function GecmisSekmesi({
  hareketler,
  tema,
  styles,
}: GecmisSekmesiProps) {
  if (hareketler.length === 0) {
    return (
      <View style={styles.bosModKart}>
        <View style={styles.bosModIkonDaire}>
          <Ionicons name="time-outline" size={25} color={tema.vurgu} />
        </View>
        <Text style={styles.bosModBaslik}>Henüz Hareket Kaydı Yok</Text>
        <Text style={styles.bosModAciklama}>
          Oluşturulan kartlar, teyit adımları ve düzeltme kayıtları burada
          değiştirilemez biçimde listelenir.
        </Text>
      </View>
    );
  }

  return (
    <>
      {hareketler.map((h) => {
        const tamamMi = h.aksiyon_etiketi === 'tamamlandi';
        const teyitMi = h.aksiyon_etiketi === 'teyit_istendi';
        const duzeltmeMi = h.aksiyon_etiketi === 'duzeltme_kaydi';

        const vurguRenk = tamamMi
          ? tema.basari
          : teyitMi
          ? tema.uyari
          : duzeltmeMi
          ? tema.hata
          : tema.vurgu;

        const kapsulArkaPlan = tamamMi
          ? tema.basariYumusak
          : teyitMi
          ? tema.uyariYumusak
          : duzeltmeMi
          ? tema.hataYumusak
          : tema.vurguYumusak;

        const ikon: keyof typeof Ionicons.glyphMap = tamamMi
          ? 'checkmark-circle-outline'
          : teyitMi
          ? 'hourglass-outline'
          : duzeltmeMi
          ? 'refresh-circle-outline'
          : 'document-text-outline';

        return (
          <View key={h.id} style={styles.kart}>
            <View style={styles.kartUst}>
              <View style={styles.kategoriSatir}>
                <View
                  style={[
                    styles.ikonKapsul,
                    { backgroundColor: kapsulArkaPlan },
                  ]}
                >
                  <Ionicons name={ikon} size={15} color={vurguRenk} />
                </View>
                <Text style={[styles.kalipRozet, { color: vurguRenk }]}>
                  {AKSIYON_ETIKETLERI[h.aksiyon_etiketi] ?? h.aksiyon_etiketi}
                </Text>
              </View>
              <Text style={styles.panelEtiket}>
                {tarihSaatBicimle(h.olusturulma_tarihi)}
              </Text>
            </View>

            <Text style={styles.kartBaslik}>
              {h.aciklama_notu || h.aksiyon_etiketi}
            </Text>

            {h.karsi_onay_durumu && h.karsi_onay_durumu !== 'gerekmiyor' ? (
              <Text style={styles.kisiSatiri}>
                Karşı onay: {h.karsi_onay_durumu}
              </Text>
            ) : null}
          </View>
        );
      })}
    </>
  );
}
