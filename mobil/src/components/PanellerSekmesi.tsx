import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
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

interface PanellerSekmesiProps {
  paneller: PanelGorunumu[];
  kartlar: KartKaydi[];
  gorunumModu: GorunumModu;
  sapkaFiltresi: SapkaFiltresi;
  setSapkaFiltresi: (filtre: SapkaFiltresi) => void;
  tema: Tema;
  styles: UygulamaStilleri;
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
    kartlar.filter((k) => k.panel_id === panelId && k.durum !== 'tamamlandi')
      .length;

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
          <Ionicons name="key-outline" size={17} color={tema.metin} />
          <Text style={styles.panelAksiyonIkincilYazi}>Kod ile Katıl</Text>
        </TouchableOpacity>
      </View>

      {paneller.length === 0 && gorunumModu !== 'tumu' ? (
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
              : 'Bireysel Ortak Havuzun Henüz Yok'}
          </Text>
          <Text style={styles.bosModAciklama}>
            {gorunumModu === 'kurumsal'
              ? 'Üyelerin birbirini görmediği, daire/müşteri etiketli Yıldız Paneli hemen oluşturabilirsin.'
              : 'Aile, ev veya yakın ekip içi herkesin birbirini gördüğü ortak havuzu hemen kurabilirsin.'}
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
                  ? 'Kurumsal Yıldız Panel Kur'
                  : 'Bireysel Panel Kur'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.ikincilButon} onPress={onModSifirla}>
              <Text style={styles.ikincilButonYazi}>Tümünü Göster</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <>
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
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {etiket}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {filtrelenmisPaneller.map((panel) => {
            const yildizMi = panel.bag_tipi === 'yildiz_panel';
            const yoneticiMi = panelYoneticiMi(panel.rol);
            const ibanKayitliMi = Boolean(panel.varsayilan_iban?.trim());
            const sessizSaatAcikMi = Boolean(panel.sessiz_saat_aktif);
            const sapkaVeyaBirim = sapkaVeyaBirimEtiketiGoster(
              panel.sapka_etiketi
            );
            const acikSayi = panelAcikKartSayisi(panel.id);

            return (
              <TouchableOpacity
                key={panel.id}
                style={styles.kart}
                activeOpacity={0.86}
                onPress={() => onPanelSec(panel.id)}
              >
                <View style={styles.kartUst}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 1 }}>
                    <View
                      style={[
                        styles.bagTipiRozet,
                        yildizMi ? styles.yildizRozet : styles.ortakHavuzRozet,
                      ]}
                    >
                      <Ionicons
                        name={
                          yildizMi ? 'shield-checkmark-outline' : 'people-outline'
                        }
                        size={13}
                        color={
                          yildizMi
                            ? styles.yildizRozetYazi.color
                            : styles.ortakHavuzRozetYazi.color
                        }
                      />
                      <Text
                        style={[
                          styles.bagTipiRozetYazi,
                          yildizMi
                            ? styles.yildizRozetYazi
                            : styles.ortakHavuzRozetYazi,
                        ]}
                      >
                        {BAG_TIPI_ETIKETLERI[panel.bag_tipi] ?? panel.bag_tipi}
                      </Text>
                    </View>
                    {ibanKayitliMi ? (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 999,
                          backgroundColor: tema.basariYumusak,
                        }}
                      >
                        <Ionicons
                          name="checkmark-circle-outline"
                          size={12}
                          color={tema.basari}
                        />
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '600',
                            color: tema.basari,
                          }}
                        >
                          IBAN Kayıtlı
                        </Text>
                      </View>
                    ) : null}
                    {sessizSaatAcikMi ? (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 999,
                          backgroundColor: tema.uyariYumusak,
                        }}
                      >
                        <Ionicons
                          name="moon-outline"
                          size={11}
                          color={tema.uyari}
                        />
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '600',
                            color: tema.uyari,
                          }}
                        >
                          {saatMetniFormatla(panel.sessiz_baslangic)}–
                          {saatMetniFormatla(panel.sessiz_bitis)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.panelEtiket}>
                    {acikSayi > 0 ? `${acikSayi} açık kart` : 'Açık kart yok'}
                  </Text>
                </View>

                <Text style={styles.kartBaslik}>{panel.ad}</Text>

                <Text style={styles.kisiSatiri}>
                  Kod: <Text style={styles.kodVurgu}>{panel.panel_kodu}</Text> •{' '}
                  {rolEtiketiBul(panel.rol)}
                  {sapkaVeyaBirim ? ` • ${sapkaVeyaBirim}` : ''}
                </Text>

                <View style={styles.panelAltSatir}>
                  <View style={styles.detayIpucu}>
                    <Ionicons
                      name="arrow-forward-circle-outline"
                      size={15}
                      color={tema.solukMetin}
                    />
                    <Text style={styles.panelEtiket}>Akışı filtrele</Text>
                  </View>
                  <View style={[styles.panelButonGrubu, { flexWrap: 'wrap', justifyContent: 'flex-end' }]}>
                    {yoneticiMi ? (
                      <>
                        <TouchableOpacity
                          style={styles.uyelerButon}
                          onPress={(e) => {
                            e.stopPropagation?.();
                            onPanelIbanAc(panel);
                          }}
                        >
                          <Ionicons
                            name="wallet-outline"
                            size={14}
                            color={ibanKayitliMi ? tema.basari : tema.vurgu}
                          />
                          <Text style={styles.uyelerButonYazi}>IBAN</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.uyelerButon}
                          onPress={(e) => {
                            e.stopPropagation?.();
                            onPanelSessizSaatAc(panel);
                          }}
                        >
                          <Ionicons
                            name={sessizSaatAcikMi ? 'moon' : 'moon-outline'}
                            size={14}
                            color={sessizSaatAcikMi ? tema.uyari : tema.vurgu}
                          />
                          <Text style={styles.uyelerButonYazi}>Sessiz Saat</Text>
                        </TouchableOpacity>
                      </>
                    ) : null}
                    <TouchableOpacity
                      style={styles.uyelerButon}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        onPanelUyeleriAc(panel);
                      }}
                    >
                      <Ionicons
                        name="people-outline"
                        size={14}
                        color={tema.vurgu}
                      />
                      <Text style={styles.uyelerButonYazi}>Üyeler</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.paylasButon}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        if (yoneticiMi) {
                          onPanelDavetAc(panel);
                        } else {
                          onPanelKoduPaylas(panel);
                        }
                      }}
                    >
                      <Ionicons
                        name={yoneticiMi ? 'qr-code-outline' : 'share-social-outline'}
                        size={14}
                        color={tema.ikincilMetin}
                      />
                      <Text style={styles.paylasButonYazi}>
                        {yoneticiMi ? 'QR / Davet' : 'Kodu Paylaş'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </>
      )}
    </>
  );
}
