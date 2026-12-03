import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  BAG_TIPI_ETIKETLERI,
  GorunumModu,
  KartKaydi,
  PanelGorunumu,
  SAPKA_ETIKETLERI,
  SAPKA_SECENEKLERI,
  SapkaFiltresi,
} from '../types';
import {
  panelYoneticiMi,
  rolEtiketiBul,
  saatMetniFormatla,
  sapkaVeyaBirimEtiketiGoster,
} from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface PanellerSekmesiProps {
  paneller: PanelGorunumu[];
  kartlar: KartKaydi[];
  gorunumModu: GorunumModu;
  sapkaFiltresi: SapkaFiltresi;
  setSapkaFiltresi: (filtre: SapkaFiltresi) => void;
  tema: Tema;
  styles: UygulamaStilleri;
  hata?: string | null;
  onTekrarDene?: () => void;
  onYeniPanelAc: () => void;
  onKodIleKatilAc: () => void;
  onPanelSec: (panelId: string) => void;
  onPanelUyeleriAc: (panel: PanelGorunumu) => void;
  onPanelIbanAc: (panel: PanelGorunumu) => void;
  onPanelSessizSaatAc: (panel: PanelGorunumu) => void;
  onPanelDavetAc: (panel: PanelGorunumu) => void;
  onPanelKoduPaylas: (panel: PanelGorunumu) => void;
  onModSifirla: () => void;
}

export function PanellerSekmesi({
  paneller,
  kartlar,
  gorunumModu,
  sapkaFiltresi,
  setSapkaFiltresi,
  tema,
  styles,
  hata = null,
  onTekrarDene,
  onYeniPanelAc,
  onKodIleKatilAc,
  onPanelSec,
  onPanelUyeleriAc,
  onPanelIbanAc,
  onPanelSessizSaatAc,
  onPanelDavetAc,
  onPanelKoduPaylas,
  onModSifirla,
}: PanellerSekmesiProps) {
  const [yonetilenPanel, setYonetilenPanel] = useState<PanelGorunumu | null>(
    null
  );

  const filtrelenmisPaneller = useMemo(() => {
    if (sapkaFiltresi === 'hepsi') return paneller;
    const seciliOnEk = SAPKA_SECENEKLERI.find(
      (s) => s.deger === sapkaFiltresi
    )?.onEk;
    return paneller.filter((p) => {
      if (p.sapka_etiketi === sapkaFiltresi) return true;
      if (
        seciliOnEk &&
        !SAPKA_ETIKETLERI[p.sapka_etiketi] &&
        p.panel_kodu.toUpperCase().startsWith(`${seciliOnEk}-`)
      ) {
        return true;
      }
      return false;
    });
  }, [paneller, sapkaFiltresi]);

  const panelAcikKartSayisi = (panelId: string) =>
    kartlar.filter(
      (k) =>
        k.panel_id === panelId &&
        k.durum !== 'tamamlandi' &&
        k.durum !== 'gecersiz_kilindi' &&
        k.durum !== 'arsivlendi'
    ).length;

  const yonetMenuAksiyonlari = useMemo(() => {
    if (!yonetilenPanel) return [];
    const yoneticiMi = panelYoneticiMi(yonetilenPanel.rol);
    const ibanKayitliMi = Boolean(yonetilenPanel.varsayilan_iban?.trim());
    const sessizAcikMi = Boolean(yonetilenPanel.sessiz_saat_aktif);

    const liste: {
      anahtar: string;
      etiket: string;
      altEtiket: string;
      ikon: keyof typeof Ionicons.glyphMap;
      ikonRenk?: string;
      onPress: () => void;
    }[] = [
      {
        anahtar: 'akis',
        etiket: 'Panel Kartlarını Gör',
        altEtiket: 'Ana akışı bu panele göre filtrele',
        ikon: 'layers-outline',
        onPress: () => onPanelSec(yonetilenPanel.id),
      },
    ];

    if (yoneticiMi) {
      liste.push(
        {
          anahtar: 'davet',
          etiket: 'QR / Süreli Davet Oluştur',
          altEtiket: 'Katılım bağlantısı ve QR kod yönet',
          ikon: 'qr-code-outline',
          onPress: () => onPanelDavetAc(yonetilenPanel),
        },
        {
          anahtar: 'iban',
          etiket: 'Tahsilat & IBAN Ayarları',
          altEtiket: ibanKayitliMi
            ? 'Varsayılan IBAN kayıtlı · Toplu özet'
            : 'Varsayılan IBAN ve alıcı tanımla',
          ikon: 'wallet-outline',
          ikonRenk: ibanKayitliMi ? tema.basari : undefined,
          onPress: () => onPanelIbanAc(yonetilenPanel),
        },
        {
          anahtar: 'sessiz',
          etiket: 'Panel Sessiz Saatleri',
          altEtiket: sessizAcikMi
            ? `Aktif (${saatMetniFormatla(
                yonetilenPanel.sessiz_baslangic
              )}–${saatMetniFormatla(yonetilenPanel.sessiz_bitis)})`
            : 'Panel geneli sessiz saat kuralı belirle',
          ikon: sessizAcikMi ? 'moon' : 'moon-outline',
          ikonRenk: sessizAcikMi ? tema.uyari : undefined,
          onPress: () => onPanelSessizSaatAc(yonetilenPanel),
        }
      );
    }

    liste.push({
      anahtar: 'uyeler',
      etiket: 'Panel Üyeleri',
      altEtiket:
        yonetilenPanel.bag_tipi === 'yildiz_panel'
          ? 'Yıldız Panel mahremiyeti korumalı'
          : 'Ortak havuz üyelerini görüntüle',
      ikon: 'people-outline',
      onPress: () => onPanelUyeleriAc(yonetilenPanel),
    });

    if (!yoneticiMi) {
      liste.push({
        anahtar: 'paylas',
        etiket: 'Panel Kodunu Paylaş',
        altEtiket: `Kod: ${yonetilenPanel.panel_kodu}`,
        ikon: 'share-social-outline',
        onPress: () => onPanelKoduPaylas(yonetilenPanel),
      });
    }

    return liste;
  }, [
    yonetilenPanel,
    tema.basari,
    tema.uyari,
    onPanelSec,
    onPanelDavetAc,
    onPanelIbanAc,
    onPanelSessizSaatAc,
    onPanelUyeleriAc,
    onPanelKoduPaylas,
  ]);

  if (paneller.length === 0) {
    return (
      <View style={styles.bosModKart}>
        <View style={styles.bosModIkonDaire}>
          <Ionicons
            name={
              gorunumModu === 'kurumsal'
                ? 'shield-checkmark-outline'
                : 'people-outline'
            }
            size={26}
            color={tema.vurgu}
          />
        </View>
        <Text style={styles.bosModBaslik}>
          {gorunumModu === 'kurumsal'
            ? 'Kurumsal Yıldız Panelin Henüz Yok'
            : gorunumModu === 'bireysel'
            ? 'Bireysel Ortak Havuzun Henüz Yok'
            : 'Henüz Bir Panelin Yok'}
        </Text>
        <Text style={styles.bosModAciklama}>
          {gorunumModu === 'kurumsal'
            ? 'Üyelerin birbirini görmediği, daire/müşteri etiketli Yıldız Paneli hemen kurabilir veya davet koduyla katılabilirsin.'
            : 'İlk panelini kurarak aksiyon kartları paylaşmaya başla ya da davet QR/koduyla mevcut bir panele katıl.'}
        </Text>
        <View style={styles.bosModButonSatir}>
          <TouchableOpacity style={styles.anaButon} onPress={onYeniPanelAc}>
            <Ionicons
              name="add-circle-outline"
              size={18}
              color={tema.monokromButonYazi}
            />
            <Text style={styles.anaButonYazi}>İlk Panelini Kur</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.ikincilButon} onPress={onKodIleKatilAc}>
            <Ionicons name="qr-code-outline" size={16} color={tema.metin} />
            <Text style={styles.ikincilButonYazi}>QR / Kod ile Katıl</Text>
          </TouchableOpacity>
          {gorunumModu !== 'tumu' ? (
            <TouchableOpacity style={styles.ikincilButon} onPress={onModSifirla}>
              <Text style={styles.ikincilButonYazi}>Tümünü Göster</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <>
      <View style={styles.panelAksiyonSatir}>
        <TouchableOpacity
          style={styles.panelAksiyonBirincil}
          onPress={onYeniPanelAc}
        >
          <Ionicons
            name="add-circle-outline"
            size={18}
            color={tema.monokromButonYazi}
          />
          <Text style={styles.panelAksiyonBirincilYazi}>Yeni Panel</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.panelAksiyonIkincil}
          onPress={onKodIleKatilAc}
        >
          <Ionicons name="qr-code-outline" size={17} color={tema.metin} />
          <Text style={styles.panelAksiyonIkincilYazi}>QR / Kod ile Katıl</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        overScrollMode="never"
        style={styles.yatayFiltreScroll}
        contentContainerStyle={styles.yatayFiltreIcerik}
      >
        {(
          [
            ['hepsi', 'Tümü'],
            ['ev_aile', 'Ev / Aile'],
            ['is_mesai', 'İş / Mesai'],
            ['gunluk_hayat', 'Günlük'],
          ] as const
        ).map(([deger, etiket]) => {
          const aktifMi = sapkaFiltresi === deger;
          return (
            <TouchableOpacity
              key={deger}
              style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
              onPress={() => setSapkaFiltresi(deger)}
            >
              <Text
                style={[styles.filtreYazi, aktifMi && styles.aktifFiltreYazi]}
              >
                {etiket}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {hata && filtrelenmisPaneller.length === 0 ? (
        <View
          style={{
            paddingVertical: 26,
            paddingHorizontal: 18,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: tema.hata,
            backgroundColor: tema.kart,
            alignItems: 'center',
            gap: 10,
            marginBottom: 12,
          }}
        >
          <Ionicons name="alert-circle-outline" size={26} color={tema.hata} />
          <Text style={{ fontSize: 13.5, fontWeight: '600', color: tema.metin, textAlign: 'center' }}>
            {hata}
          </Text>
          {onTekrarDene ? (
            <TouchableOpacity
              onPress={onTekrarDene}
              style={[styles.monokromHapButon, { paddingHorizontal: 16, paddingVertical: 9 }]}
            >
              <Ionicons name="refresh-outline" size={15} color={tema.monokromButonYazi} />
              <Text style={styles.monokromHapButonYazi}>Tekrar Dene</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {filtrelenmisPaneller.map((panel) => {
        const yildizMi = panel.bag_tipi === 'yildiz_panel';
        const sapkaVeyaBirim = sapkaVeyaBirimEtiketiGoster(panel.sapka_etiketi);
        const acikSayi = panelAcikKartSayisi(panel.id);

        return (
          <TouchableOpacity
            key={panel.id}
            style={[styles.kart, { gap: 8 }]}
            activeOpacity={0.86}
            onPress={() => onPanelSec(panel.id)}
          >
            <View style={styles.kartUst}>
              <Text style={[styles.kartBaslik, { flex: 1 }]} numberOfLines={1}>
                {panel.ad}
              </Text>
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation?.();
                  setYonetilenPanel(panel);
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 11,
                  paddingVertical: 6,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  backgroundColor: tema.ikincilYuzey,
                }}
              >
                <Ionicons
                  name="ellipsis-horizontal"
                  size={15}
                  color={tema.metin}
                />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: tema.metin,
                  }}
                >
                  Yönet
                </Text>
              </TouchableOpacity>
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <Text
                style={[styles.kisiSatiri, { flex: 1, marginTop: 0 }]}
                numberOfLines={1}
              >
                {BAG_TIPI_ETIKETLERI[panel.bag_tipi] ?? panel.bag_tipi} •{' '}
                {rolEtiketiBul(panel.rol)}
                {sapkaVeyaBirim ? ` • ${sapkaVeyaBirim}` : ''}
              </Text>
              <Text style={styles.panelEtiket}>
                {acikSayi > 0 ? `${acikSayi} açık` : 'Güncel'}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}

      {/* Tek Düzenli Panel Yönetim Bottom Sheet Menüsü */}
      <BottomSheetKapsayici
        acikMi={Boolean(yonetilenPanel)}
        onKapat={() => setYonetilenPanel(null)}
        tema={tema}
        styles={styles}
      >
        <View style={styles.modalUst}>
          <View style={{ flex: 1 }}>
            <Text style={styles.modalBaslik} numberOfLines={1}>
              {yonetilenPanel?.ad ?? 'Panel Yönetimi'}
            </Text>
            {yonetilenPanel ? (
              <Text style={[styles.panelEtiket, { marginTop: 2 }]}>
                Kod: {yonetilenPanel.panel_kodu} •{' '}
                {rolEtiketiBul(yonetilenPanel.rol)}
              </Text>
            ) : null}
          </View>
          <TouchableOpacity
            style={styles.modalKapatButon}
            onPress={() => setYonetilenPanel(null)}
          >
            <Ionicons name="close" size={18} color={tema.ikincilMetin} />
          </TouchableOpacity>
        </View>

        <View style={{ gap: 8 }}>
          {yonetMenuAksiyonlari.map((aksiyon) => (
            <TouchableOpacity
              key={aksiyon.anahtar}
              activeOpacity={0.85}
              onPress={() => {
                setYonetilenPanel(null);
                aksiyon.onPress();
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: tema.sinir,
                backgroundColor: tema.ikincilYuzey,
              }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: tema.kart,
                }}
              >
                <Ionicons
                  name={aksiyon.ikon}
                  size={18}
                  color={aksiyon.ikonRenk ?? tema.metin}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '700',
                    color: tema.metin,
                  }}
                >
                  {aksiyon.etiket}
                </Text>
                <Text
                  style={{
                    fontSize: 11.5,
                    color: tema.ikincilMetin,
                    marginTop: 1,
                  }}
                  numberOfLines={1}
                >
                  {aksiyon.altEtiket}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={tema.ikincilMetin}
              />
            </TouchableOpacity>
          ))}
        </View>
      </BottomSheetKapsayici>
    </>
  );
}
