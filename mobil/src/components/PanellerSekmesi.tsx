import { Ionicons } from '@expo/vector-icons';
import React, { ComponentRef, RefObject, useMemo, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  GelenPanelDaveti,
  GorunumModu,
  KartKaydi,
  PanelGorunumu,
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
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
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
  onPanelKopruleriAc?: (panel: PanelGorunumu) => void;
  onPanelAyarlariAc?: (panel: PanelGorunumu) => void;
  bekleyenKopruSayilari?: Record<string, number>;
  gelenPanelDavetleri?: GelenPanelDaveti[];
  yanitlananDavetId?: string | null;
  onPanelDavetYanitla?: (talepId: string, karar: 'kabul' | 'red') => void;
  onPanelKaldirVeyaArsivle?: (panel: PanelGorunumu) => void;
  onModSifirla: () => void;
}

export function PanellerSekmesi({
  paneller,
  kartlar,
  gorunumModu,
  tema,
  styles,
  blurTargetRef,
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
  onPanelKopruleriAc,
  onPanelAyarlariAc,
  bekleyenKopruSayilari,
  gelenPanelDavetleri = [],
  yanitlananDavetId = null,
  onPanelDavetYanitla,
  onPanelKaldirVeyaArsivle,
  onModSifirla,
}: PanellerSekmesiProps) {
  const [yonetilenPanel, setYonetilenPanel] = useState<PanelGorunumu | null>(
    null
  );

  const filtrelenmisPaneller = paneller;

  const gelenDavetlerKarti =
    gorunumModu === 'kurumsal' && gelenPanelDavetleri.length > 0 ? (
      <View style={[styles.kart, { gap: 10, marginBottom: 10 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="mail-unread-outline" size={18} color={tema.vurgu} />
          <Text style={styles.kartBaslik}>
            Gelen Panel Davetleri ({gelenPanelDavetleri.length})
          </Text>
        </View>
        {gelenPanelDavetleri.map((davet) => {
          const islemde = yanitlananDavetId === davet.talep_id;
          return (
            <View
              key={davet.talep_id}
              style={{
                paddingTop: 10,
                borderTopWidth: 1,
                borderTopColor: tema.sinir,
                gap: 8,
              }}
            >
              <View style={{ gap: 2 }}>
                <Text
                  style={{ fontSize: 14, fontWeight: '700', color: tema.metin }}
                  numberOfLines={1}
                >
                  {davet.panel_adi}
                </Text>
                <Text style={styles.panelEtiket} numberOfLines={1}>
                  Davet eden: {davet.davet_eden_adi} ·{' '}
                  {rolEtiketiBul(davet.rol)}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  disabled={Boolean(yanitlananDavetId)}
                  onPress={() => onPanelDavetYanitla?.(davet.talep_id, 'kabul')}
                  style={[
                    styles.monokromHapButon,
                    { flex: 1, paddingVertical: 9 },
                    islemde && { opacity: 0.6 },
                  ]}
                >
                  <Text style={styles.monokromHapButonYazi}>
                    {islemde ? 'İşleniyor...' : 'Kabul Et'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={Boolean(yanitlananDavetId)}
                  onPress={() => onPanelDavetYanitla?.(davet.talep_id, 'red')}
                  style={[
                    styles.ikincilButon,
                    { flex: 1, paddingVertical: 9 },
                    islemde && { opacity: 0.6 },
                  ]}
                >
                  <Text style={styles.ikincilButonYazi}>Reddet</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </View>
    ) : null;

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
      if (onPanelKopruleriAc) {
        liste.push({
          anahtar: 'kopruler',
          etiket: 'Bağlı Paneller',
          altEtiket: 'Paneller arası köprü ve talepleri yönet',
          ikon: 'git-network-outline',
          onPress: () => onPanelKopruleriAc(yonetilenPanel),
        });
      }
      if (onPanelAyarlariAc) {
        liste.push({
          anahtar: 'ayarlar',
          etiket: 'Panel Ayarları',
          altEtiket: 'Panel adı, modüller, finans ve ek bilgi ayarları',
          ikon: 'settings-outline',
          onPress: () => onPanelAyarlariAc(yonetilenPanel),
        });
      }
    }

    liste.push({
      anahtar: 'uyeler',
      etiket: 'Panel Üyeleri',
      altEtiket: yoneticiMi
        ? 'Üye listesi ve özel unvan rozetlerini yönet'
        : yonetilenPanel.bag_tipi === 'yildiz_panel'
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

    if (
      onPanelKaldirVeyaArsivle &&
      (yonetilenPanel.rol === 'sahip' || yonetilenPanel.rol === 'yedek_sahip')
    ) {
      liste.push({
        anahtar: 'kaldir_arsivle',
        etiket: 'Paneli Kaldır / Arşivle',
        altEtiket: 'Kayıtsızsa kalıcı silinir, kayıt varsa arşive alınır',
        ikon: 'trash-outline',
        ikonRenk: tema.hata,
        onPress: () => onPanelKaldirVeyaArsivle(yonetilenPanel),
      });
    }

    return liste;
  }, [
    yonetilenPanel,
    tema.basari,
    tema.uyari,
    tema.hata,
    onPanelSec,
    onPanelDavetAc,
    onPanelIbanAc,
    onPanelSessizSaatAc,
    onPanelUyeleriAc,
    onPanelKoduPaylas,
    onPanelKopruleriAc,
    onPanelAyarlariAc,
    onPanelKaldirVeyaArsivle,
  ]);

  if (paneller.length === 0) {
    return (
      <>
        {gelenDavetlerKarti}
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
            ? 'Kurumsal Panelin Henüz Yok'
            : 'Kişisel Alanın Henüz Yok'}
        </Text>
        <Text style={styles.bosModAciklama}>
          {gorunumModu === 'kurumsal'
            ? 'Kurumsal operasyon ve ekip takibi için ilk panelini kurabilir veya davet koduyla katılabilirsin.'
            : 'Kişisel işlerini ve günlük takiplerini yönetmek için ilk kişisel alanını hemen açabilirsin.'}
        </Text>
        <View style={styles.bosModButonSatir}>
          <TouchableOpacity style={styles.anaButon} onPress={onYeniPanelAc}>
            <Ionicons
              name="add-circle-outline"
              size={18}
              color={tema.monokromButonYazi}
            />
            <Text style={styles.anaButonYazi}>
              {gorunumModu === 'kurumsal' ? 'Kurumsal Panel Kur' : 'Kişisel Alan Kur'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.ikincilButon} onPress={onKodIleKatilAc}>
            <Ionicons name="qr-code-outline" size={16} color={tema.metin} />
            <Text style={styles.ikincilButonYazi}>QR / Kod ile Katıl</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.ikincilButon} onPress={onModSifirla}>
            <Text style={styles.ikincilButonYazi}>
              {gorunumModu === 'kurumsal' ? 'Bireysele Geç' : 'Kurumsala Geç'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
      </>
    );
  }

  return (
    <>
      {gelenDavetlerKarti}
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
        const sapkaVeyaBirim = sapkaVeyaBirimEtiketiGoster(panel.sapka_etiketi);
        const acikSayi = panelAcikKartSayisi(panel.id);
        const bagTipiEtiketi =
          panel.bag_tipi === 'yildiz_panel'
            ? 'Gizli Üyelik (Yıldız)'
            : gorunumModu === 'bireysel'
            ? 'Açık Alan'
            : 'Açık Ekip';

        return (
          <TouchableOpacity
            key={panel.id}
            style={[styles.kart, { gap: 10 }]}
            activeOpacity={0.86}
            onPress={() => onPanelSec(panel.id)}
          >
            {/* Üst Satır: Tam okunaklı Panel Adı + Durum Rozeti */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <Text style={[styles.kartBaslik, { flex: 1 }]} numberOfLines={2}>
                {panel.ad}
              </Text>
              <View
                style={[
                  styles.durumRozet,
                  {
                    backgroundColor:
                      acikSayi > 0 ? tema.vurguYumusak : tema.ikincilYuzey,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.durumRozetYazi,
                    { color: acikSayi > 0 ? tema.vurgu : tema.solukMetin },
                  ]}
                >
                  {acikSayi > 0 ? `${acikSayi} açık` : 'Güncel'}
                </Text>
              </View>
            </View>

            {/* Orta Bilgi Satırı */}
            <Text style={[styles.kisiSatiri, { marginTop: 0 }]} numberOfLines={1}>
              {bagTipiEtiketi} • {rolEtiketiBul(panel.rol)}
              {sapkaVeyaBirim ? ` • ${sapkaVeyaBirim}` : ''}
            </Text>

            {/* Alt Aksiyon Satırı */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: 8,
              }}
            >
              {onPanelKopruleriAc &&
              panel.tip !== 'kisisel' &&
              panelYoneticiMi(panel.rol) ? (
                (() => {
                  const bekleyenSayi = bekleyenKopruSayilari?.[panel.id] ?? 0;
                  return (
                    <TouchableOpacity
                      onPress={(e) => {
                        e.stopPropagation?.();
                        onPanelKopruleriAc(panel);
                      }}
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
                      <Ionicons
                        name="git-network-outline"
                        size={14}
                        color={tema.vurgu}
                      />
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '700',
                          color: tema.metin,
                        }}
                      >
                        Bağlı Paneller
                      </Text>
                      {bekleyenSayi > 0 ? (
                        <View
                          style={{
                            minWidth: 18,
                            height: 18,
                            paddingHorizontal: 5,
                            borderRadius: 9,
                            backgroundColor: tema.uyari,
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginLeft: 2,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10.5,
                              fontWeight: '800',
                              color: '#FFFFFF',
                            }}
                          >
                            {bekleyenSayi}
                          </Text>
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                })()
              ) : null}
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
          </TouchableOpacity>
        );
      })}

      {/* Tek Düzenli Panel Yönetim Bottom Sheet Menüsü */}
      <BottomSheetKapsayici
        acikMi={Boolean(yonetilenPanel)}
        onKapat={() => setYonetilenPanel(null)}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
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
