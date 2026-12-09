import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import {
  HareketKaydi,
  KartKaydi,
  KullaniciKaydi,
  PanelGorunumu,
} from '../../types';
import { panelAdiBul } from '../../utils/helpers';
import { TepkiliKart } from '../TepkiliKart';

function kisaSaatBicimle(iso: string): string {
  const tarih = new Date(iso);
  if (Number.isNaN(tarih.getTime())) return '';
  return tarih.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function aksiyonIkonuBul(
  etiket: string,
  tema: Tema
): { ad: keyof typeof Ionicons.glyphMap; renk: string } {
  if (etiket === 'tamamlandi') {
    return { ad: 'checkmark-circle-outline', renk: tema.basari };
  }
  if (
    etiket.includes('ihtilaf') ||
    etiket.includes('itiraz') ||
    etiket === 'gecersiz_kilindi'
  ) {
    return { ad: 'alert-circle-outline', renk: tema.hata };
  }
  if (etiket.includes('teyit') || etiket.includes('onay')) {
    return { ad: 'hourglass-outline', renk: tema.uyari };
  }
  if (etiket === 'kart_olusturuldu') {
    return { ad: 'add-circle-outline', renk: tema.vurgu };
  }
  return { ad: 'flash-outline', renk: tema.ikincilMetin };
}

interface KurumsalSonAksiyonlarKartiProps {
  sonAksiyonlar: HareketKaydi[];
  kartlar: KartKaydi[];
  paneller: PanelGorunumu[];
  kullanici: KullaniciKaydi | null;
  kullaniciAdlari: Record<string, string>;
  konsolideMod: boolean;
  onGecmisAc?: () => void;
  onKartDetayAc?: (kart: KartKaydi) => void;
  tema: Tema;
  styles: UygulamaStilleri;
}

export function KurumsalSonAksiyonlarKarti({
  sonAksiyonlar,
  kartlar,
  paneller,
  kullanici,
  kullaniciAdlari,
  konsolideMod,
  onGecmisAc,
  onKartDetayAc,
  tema,
  styles,
}: KurumsalSonAksiyonlarKartiProps) {
  return (
    <View style={[styles.kart, { gap: 10 }]}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text style={styles.kartBaslik}>Son Aksiyonlar</Text>
        {onGecmisAc ? (
          <TouchableOpacity onPress={onGecmisAc} activeOpacity={0.75}>
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: tema.vurgu,
              }}
            >
              Tüm Geçmiş
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {sonAksiyonlar.length === 0 ? (
        <Text style={styles.panelEtiket}>Henüz kurumsal aksiyon kaydı yok.</Text>
      ) : (
        sonAksiyonlar.map((aks, indeks) => {
          const ikon = aksiyonIkonuBul(aks.aksiyon_etiketi, tema);
          const ilgiliKart = kartlar.find((k) => k.id === aks.kart_id);
          const yapanAd = aks.yapan_kullanici_id
            ? kullaniciAdlari[aks.yapan_kullanici_id] ||
              (kullanici && kullanici.id === aks.yapan_kullanici_id
                ? kullanici.ad_soyad
                : '') ||
              'Sistem'
            : 'Sistem';
          const saat = kisaSaatBicimle(aks.olusturulma_tarihi);

          return (
            <TepkiliKart
              key={aks.id}
              disabled={!ilgiliKart}
              onPress={() => {
                if (ilgiliKart) onKartDetayAc?.(ilgiliKart);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingTop: indeks > 0 ? 10 : 2,
                borderTopWidth: indeks > 0 ? 1 : 0,
                borderTopColor: tema.sinir,
              }}
            >
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 9,
                  backgroundColor: tema.ikincilYuzey,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name={ikon.ad} size={15} color={ikon.renk} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '600',
                    color: tema.metin,
                  }}
                  numberOfLines={1}
                >
                  {aks.aciklama_notu || ilgiliKart?.baslik || aks.aksiyon_etiketi}
                </Text>
                <Text style={styles.panelEtiket} numberOfLines={1}>
                  {yapanAd}
                  {konsolideMod && ilgiliKart
                    ? ` • ${panelAdiBul(ilgiliKart.panel_id, paneller)}`
                    : ''}
                  {saat ? ` • ${saat}` : ''}
                </Text>
              </View>
              {ilgiliKart ? (
                <Ionicons
                  name="chevron-forward"
                  size={14}
                  color={tema.solukMetin}
                />
              ) : null}
            </TepkiliKart>
          );
        })
      )}
    </View>
  );
}
