import { Ionicons } from '@expo/vector-icons';
import React, { ComponentRef, RefObject, useMemo, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import {
  panelYetkisiVarMi,
  rolNormalizeEt,
} from '../config/panelYetkiMatrisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  GelenPanelDaveti,
  GorunumModu,
  KartKaydi,
  PanelGorunumu,
} from '../types';
import {
  rolEtiketiBul,
  saatMetniFormatla,
  sapkaVeyaBirimEtiketiGoster,
} from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';
import { RolYetkiRozeti } from './panelUyeleri/RolYetkiRozeti';
import { YetkiIcerikModali } from './panelUyeleri/YetkiIcerikModali';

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
  onPanelDavetAc: (panel: PanelGorunumu) => void;
  onPanelKoduPaylas: (panel: PanelGorunumu) => void;
  onPanelKopruleriAc?: (panel: PanelGorunumu) => void;
  onPanelAyarlariAc?: (panel: PanelGorunumu) => void;
  onPanelYerelRehberAc?: (panel: PanelGorunumu) => void;
  onPanelTopluPaylasimAc?: (panel: PanelGorunumu) => void;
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
  onPanelDavetAc,
  onPanelKoduPaylas,
  onPanelKopruleriAc,
  onPanelAyarlariAc,
  onPanelYerelRehberAc,
  onPanelTopluPaylasimAc,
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
  const [incelenenYetkiPanel, setIncelenenYetkiPanel] =
    useState<PanelGorunumu | null>(null);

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

  const { hizliAksiyonlar, kompaktSatirlar } = useMemo(() => {
    if (!yonetilenPanel) {
      return {
        hizliAksiyonlar: [] as Array<{
          anahtar: string;
          etiket: string;
          ikon: keyof typeof Ionicons.glyphMap;
          onPress: () => void;
        }>,
        kompaktSatirlar: [] as Array<{
          anahtar: string;
          etiket: string;
          altEtiket: string;
          ikon: keyof typeof Ionicons.glyphMap;
          ikonRenk?: string;
          rozetSayi?: number;
          tehlikeli?: boolean;
          onPress: () => void;
        }>,
      };
    }

    const uyeYonetYetkiliMi = panelYetkisiVarMi(yonetilenPanel, 'uye_yonet');
    const panelAyarYetkiliMi = panelYetkisiVarMi(yonetilenPanel, 'panel_ayar');
    const kasaYazYetkiliMi = panelYetkisiVarMi(yonetilenPanel, 'kasa_yaz');
    const topluDagitimYetkiliMi = panelYetkisiVarMi(
      yonetilenPanel,
      'toplu_dagitim'
    );
    const sahipMi = rolNormalizeEt(yonetilenPanel.rol) === 'sahip';
    const ibanKayitliMi = Boolean(yonetilenPanel.varsayilan_iban?.trim());
    const sessizAcikMi = Boolean(yonetilenPanel.sessiz_saat_aktif);
    const bekleyenKopru = bekleyenKopruSayilari?.[yonetilenPanel.id] ?? 0;

    // Üstte 3 yatay hızlı aksiyon kutusu
    const ust3 = [
      {
        anahtar: 'akis',
        etiket: 'Kartları Gör',
        ikon: 'layers-outline' as const,
        onPress: () => onPanelSec(yonetilenPanel.id),
      },
      uyeYonetYetkiliMi
        ? {
            anahtar: 'davet',
            etiket: 'Davet / QR',
            ikon: 'qr-code-outline' as const,
            onPress: () => onPanelDavetAc(yonetilenPanel),
          }
        : {
            anahtar: 'paylas',
            etiket: 'Kodu Paylaş',
            ikon: 'share-social-outline' as const,
            onPress: () => onPanelKoduPaylas(yonetilenPanel),
          },
      {
        anahtar: 'uyeler',
        etiket: 'Üyeler',
        ikon: 'people-outline' as const,
        onPress: () => onPanelUyeleriAc(yonetilenPanel),
      },
    ];

    // Altta tek gruplu cam kart içinde en fazla 4 kompakt satır
    const alt4: Array<{
      anahtar: string;
      etiket: string;
      altEtiket: string;
      ikon: keyof typeof Ionicons.glyphMap;
      ikonRenk?: string;
      rozetSayi?: number;
      tehlikeli?: boolean;
      onPress: () => void;
    }> = [];

    if (panelAyarYetkiliMi && onPanelAyarlariAc) {
      alt4.push({
        anahtar: 'ayarlar_sessiz',
        etiket: 'Panel & Sessiz Saatler',
        altEtiket: sessizAcikMi
          ? `Sessiz: ${saatMetniFormatla(
              yonetilenPanel.sessiz_baslangic
            )}–${saatMetniFormatla(yonetilenPanel.sessiz_bitis)} · Aktif modüller`
          : 'Panel adı, aktif modüller ve sessiz saatler',
        ikon: sessizAcikMi ? 'moon' : 'settings-outline',
        ikonRenk: sessizAcikMi ? tema.uyari : tema.vurgu,
        onPress: () => onPanelAyarlariAc(yonetilenPanel),
      });
    }

    if (kasaYazYetkiliMi) {
      alt4.push({
        anahtar: 'iban',
        etiket: 'Finans & IBAN',
        altEtiket: ibanKayitliMi
          ? 'Varsayılan IBAN kayıtlı · Toplu tahsilat özeti'
          : 'Varsayılan IBAN ve alıcı tanımla',
        ikon: 'wallet-outline',
        ikonRenk: ibanKayitliMi ? tema.basari : tema.metin,
        onPress: () => onPanelIbanAc(yonetilenPanel),
      });
    }

    if (panelAyarYetkiliMi && onPanelKopruleriAc) {
      alt4.push({
        anahtar: 'kopruler',
        etiket: 'Bağlı Paneller',
        altEtiket: 'Paneller arası köprü ve gelen talepler',
        ikon: 'git-network-outline',
        ikonRenk: tema.vurgu,
        rozetSayi: bekleyenKopru,
        onPress: () => onPanelKopruleriAc(yonetilenPanel),
      });
    }

    if (topluDagitimYetkiliMi && onPanelYerelRehberAc) {
      alt4.push({
        anahtar: 'yerel_rehber',
        etiket: 'Cihaz İçi Kişi Rehberi',
        altEtiket: 'Sakin / müşteri listesi (yalnızca bu cihazda)',
        ikon: 'book-outline',
        ikonRenk: tema.basari,
        onPress: () => onPanelYerelRehberAc(yonetilenPanel),
      });
    }

    if (topluDagitimYetkiliMi && onPanelTopluPaylasimAc) {
      alt4.push({
        anahtar: 'toplu_paylasim',
        etiket: 'Toplu Paylaşım Kuyruğu',
        altEtiket: 'Geçmiş toplu web kartları & WhatsApp gönderimi',
        ikon: 'logo-whatsapp',
        ikonRenk: '#15803D',
        onPress: () => onPanelTopluPaylasimAc(yonetilenPanel),
      });
    }

    if (onPanelKaldirVeyaArsivle && sahipMi) {
      alt4.push({
        anahtar: 'kaldir_arsivle',
        etiket: 'Paneli Kaldır / Arşivle',
        altEtiket: 'Kayıtsızsa kalıcı silinir, kayıt varsa arşive alınır',
        ikon: 'trash-outline',
        ikonRenk: tema.hata,
        tehlikeli: true,
        onPress: () => onPanelKaldirVeyaArsivle(yonetilenPanel),
      });
    }

    return { hizliAksiyonlar: ust3, kompaktSatirlar: alt4 };
  }, [
    yonetilenPanel,
    bekleyenKopruSayilari,
    tema.basari,
    tema.uyari,
    tema.hata,
    tema.vurgu,
    tema.metin,
    onPanelSec,
    onPanelDavetAc,
    onPanelIbanAc,
    onPanelUyeleriAc,
    onPanelKoduPaylas,
    onPanelKopruleriAc,
    onPanelAyarlariAc,
    onPanelYerelRehberAc,
    onPanelTopluPaylasimAc,
    onPanelKaldirVeyaArsivle,
  ]);

  if (paneller.length === 0) {
    return (
      <View style={{ paddingBottom: 130 }}>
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
              : 'Bireysel Alanın Henüz Yok'}
          </Text>
          <Text style={styles.bosModAciklama}>
            {gorunumModu === 'kurumsal'
              ? 'Kurumsal operasyon ve ekip takibi için ilk panelini kurabilir veya davet koduyla katılabilirsin.'
              : 'Bireysel işlerini ve günlük takiplerini yönetmek için ilk bireysel alanını hemen açabilirsin.'}
          </Text>
          <View style={styles.bosModButonSatir}>
            <TouchableOpacity style={styles.anaButon} onPress={onYeniPanelAc}>
              <Ionicons
                name="add-circle-outline"
                size={18}
                color={tema.monokromButonYazi}
              />
              <Text style={styles.anaButonYazi}>
                {gorunumModu === 'kurumsal'
                  ? 'Kurumsal Panel Kur'
                  : 'Bireysel Alan Kur'}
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
      </View>
    );
  }

  return (
    <View style={{ gap: 10, paddingBottom: 130 }}>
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
          <Text
            style={{
              fontSize: 13.5,
              fontWeight: '600',
              color: tema.metin,
              textAlign: 'center',
            }}
          >
            {hata}
          </Text>
          {onTekrarDene ? (
            <TouchableOpacity
              onPress={onTekrarDene}
              style={[
                styles.monokromHapButon,
                { paddingHorizontal: 16, paddingVertical: 9 },
              ]}
            >
              <Ionicons
                name="refresh-outline"
                size={15}
                color={tema.monokromButonYazi}
              />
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

            <Text style={[styles.kisiSatiri, { marginTop: 0 }]} numberOfLines={1}>
              {bagTipiEtiketi} • {rolEtiketiBul(panel.rol)}
              {sapkaVeyaBirim ? ` • ${sapkaVeyaBirim}` : ''}
            </Text>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              {panel.tip !== 'kisisel' ? (
                <RolYetkiRozeti
                  kompakt
                  rol={panel.rol}
                  ozelYetkiler={panel.ozel_yetkiler}
                  tema={tema}
                  onPress={() => setIncelenenYetkiPanel(panel)}
                />
              ) : (
                <View />
              )}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                {onPanelKopruleriAc &&
                panel.tip !== 'kisisel' &&
                panelYetkisiVarMi(panel, 'panel_ayar') ? (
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
            </View>
          </TouchableOpacity>
        );
      })}

      {/* Kompakt 3 + 4 Panel Yönetim Bottom Sheet Menüsü */}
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

        <View style={{ gap: 14, paddingBottom: 16 }}>
          {/* Üstte 3 Yatay Hızlı Aksiyon Kutusu */}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {hizliAksiyonlar.map((hizli) => (
              <TouchableOpacity
                key={hizli.anahtar}
                activeOpacity={0.85}
                onPress={() => {
                  setYonetilenPanel(null);
                  hizli.onPress();
                }}
                style={{
                  flex: 1,
                  paddingVertical: 13,
                  paddingHorizontal: 8,
                  borderRadius: 15,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  backgroundColor: tema.ikincilYuzey,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 11,
                    backgroundColor: tema.vurguYumusak,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name={hizli.ikon} size={17} color={tema.vurgu} />
                </View>
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: tema.metin,
                  }}
                >
                  {hizli.etiket}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Altta Tek Gruplu Cam Kart İçinde 4 Kompakt Satır */}
          {kompaktSatirlar.length > 0 ? (
            <View
              style={{
                borderRadius: 16,
                borderWidth: 1,
                borderColor: tema.sinir,
                backgroundColor: tema.ikincilYuzey,
                overflow: 'hidden',
              }}
            >
              {kompaktSatirlar.map((satir, idx) => (
                <TouchableOpacity
                  key={satir.anahtar}
                  activeOpacity={0.82}
                  onPress={() => {
                    setYonetilenPanel(null);
                    satir.onPress();
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 11,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    borderTopWidth: idx === 0 ? 0 : 1,
                    borderTopColor: tema.sinir,
                  }}
                >
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 10,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: satir.tehlikeli
                        ? tema.hataYumusak
                        : tema.kart,
                    }}
                  >
                    <Ionicons
                      name={satir.ikon}
                      size={16}
                      color={satir.ikonRenk ?? tema.metin}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: '700',
                        color: satir.tehlikeli ? tema.hata : tema.metin,
                      }}
                    >
                      {satir.etiket}
                    </Text>
                    <Text
                      style={{
                        fontSize: 11.5,
                        color: tema.ikincilMetin,
                        marginTop: 1,
                      }}
                      numberOfLines={1}
                    >
                      {satir.altEtiket}
                    </Text>
                  </View>
                  {satir.rozetSayi && satir.rozetSayi > 0 ? (
                    <View
                      style={{
                        minWidth: 20,
                        height: 20,
                        paddingHorizontal: 6,
                        borderRadius: 10,
                        backgroundColor: tema.uyari,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '800',
                          color: '#FFFFFF',
                        }}
                      >
                        {satir.rozetSayi}
                      </Text>
                    </View>
                  ) : null}
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={tema.solukMetin}
                  />
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
        </View>
      </BottomSheetKapsayici>
      <YetkiIcerikModali
        acikMi={Boolean(incelenenYetkiPanel)}
        rol={incelenenYetkiPanel?.rol}
        ozelYetkiler={incelenenYetkiPanel?.ozel_yetkiler}
        kisiAdi={incelenenYetkiPanel?.ad}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setIncelenenYetkiPanel(null)}
      />
    </View>
  );
}
