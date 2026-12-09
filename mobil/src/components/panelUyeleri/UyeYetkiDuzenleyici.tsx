import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import { Switch, Text, TouchableOpacity, View } from 'react-native';
import {
  ATANABILIR_ROLLER,
  PANEL_ROL_SABLONLARI,
  PANEL_YETKI_ANAHTARLARI,
  PANEL_YETKI_KODLARI,
  etkinYetkileriHesapla,
  ozelYetkiFarkiniTemizle,
  rolNormalizeEt,
} from '../../config/panelYetkiMatrisi';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import {
  AtanabilirPanelRolu,
  OzelYetkilerHaritasi,
  PanelGorunumu,
  PanelUyesi,
  PanelYetkiAnahtari,
} from '../../types';

interface UyeYetkiDuzenleyiciProps {
  panel: PanelGorunumu;
  uye: PanelUyesi;
  kaydediliyor: boolean;
  tema: Tema;
  styles: UygulamaStilleri;
  onKaydet: (
    yeniRol: AtanabilirPanelRolu,
    ozelYetkiler: OzelYetkilerHaritasi
  ) => Promise<void>;
  onUyeCikar: () => void;
}

export function UyeYetkiDuzenleyici({
  panel,
  uye,
  kaydediliyor,
  tema,
  styles,
  onKaydet,
  onUyeCikar,
}: UyeYetkiDuzenleyiciProps) {
  const mevcutKanonikRol = rolNormalizeEt(uye.rol);
  const baslangicRol: AtanabilirPanelRolu =
    mevcutKanonikRol === 'sahip' ? 'katilimci' : mevcutKanonikRol;

  const [seciliRol, setSeciliRol] = useState<AtanabilirPanelRolu>(baslangicRol);
  const [taslakYetkiler, setTaslakYetkiler] = useState<
    Record<PanelYetkiAnahtari, boolean>
  >(() => etkinYetkileriHesapla(baslangicRol, uye.ozel_yetkiler));
  const [cekmeceAcik, setCekmeceAcik] = useState(false);

  useEffect(() => {
    const kanonik = rolNormalizeEt(uye.rol);
    const atanabilir: AtanabilirPanelRolu =
      kanonik === 'sahip' ? 'katilimci' : kanonik;
    setSeciliRol(atanabilir);
    setTaslakYetkiler(etkinYetkileriHesapla(atanabilir, uye.ozel_yetkiler));
  }, [uye.kullanici_id, uye.rol, uye.ozel_yetkiler]);

  const benPatronMuyum = rolNormalizeEt(panel.rol) === 'sahip';
  const hedefGenelMudurMu = mevcutKanonikRol === 'yedek_sahip';
  const genelMudurKilitli = !benPatronMuyum && hedefGenelMudurMu;
  const denetciSeciliMi = seciliRol === 'mali_musavir_denetci';

  const degisiklikVarMi = useMemo(() => {
    if (seciliRol !== baslangicRol) return true;
    const mevcutEtkin = etkinYetkileriHesapla(baslangicRol, uye.ozel_yetkiler);
    return PANEL_YETKI_KODLARI.some(
      (kod) => Boolean(taslakYetkiler[kod]) !== Boolean(mevcutEtkin[kod])
    );
  }, [seciliRol, baslangicRol, uye.ozel_yetkiler, taslakYetkiler]);

  const rolSec = (yeniRol: AtanabilirPanelRolu) => {
    if (kaydediliyor || genelMudurKilitli) return;
    if (yeniRol === 'yedek_sahip' && !benPatronMuyum) return;
    void Haptics.selectionAsync();
    setSeciliRol(yeniRol);
    setTaslakYetkiler({
      ...PANEL_ROL_SABLONLARI[yeniRol].varsayilanYetkiler,
    });
  };

  const izinDegistir = (anahtar: PanelYetkiAnahtari, yeniDeger: boolean) => {
    if (kaydediliyor || genelMudurKilitli || denetciSeciliMi) return;
    setTaslakYetkiler((onceki) => ({
      ...onceki,
      [anahtar]: yeniDeger,
    }));
  };

  const kaydet = () => {
    if (kaydediliyor || genelMudurKilitli) return;
    const farklar = ozelYetkiFarkiniTemizle(seciliRol, taslakYetkiler);
    void onKaydet(seciliRol, farklar);
  };

  if (genelMudurKilitli) {
    return (
      <View
        style={{
          paddingBottom: 10,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <Ionicons name="lock-closed-outline" size={13} color={tema.ikincilMetin} />
        <Text style={{ fontSize: 11.5, color: tema.ikincilMetin }}>
          Genel Müdür / Ortak yetkisini yalnızca Patron / Kurucu değiştirebilir.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ paddingBottom: 10, gap: 8 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          flexWrap: 'wrap',
        }}
      >
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', flex: 1 }}>
          {ATANABILIR_ROLLER.map((rolKod) => {
            const sablon = PANEL_ROL_SABLONLARI[rolKod];
            const aktifRolMu = seciliRol === rolKod;
            const kilitliSecenek = rolKod === 'yedek_sahip' && !benPatronMuyum;
            return (
              <TouchableOpacity
                key={rolKod}
                disabled={kaydediliyor || kilitliSecenek}
                onPress={() => rolSec(rolKod)}
                style={[
                  styles.filtreHap,
                  {
                    paddingHorizontal: 9,
                    paddingVertical: 5,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                  },
                  aktifRolMu && styles.aktifFiltreHap,
                  kilitliSecenek && { opacity: 0.48 },
                ]}
              >
                {kilitliSecenek ? (
                  <Ionicons
                    name="lock-closed-outline"
                    size={10.5}
                    color={tema.solukMetin}
                  />
                ) : null}
                <Text
                  style={[
                    styles.filtreYazi,
                    { fontSize: 11 },
                    aktifRolMu && styles.aktifFiltreYazi,
                  ]}
                >
                  {sablon.kisaEtiket}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          disabled={kaydediliyor}
          onPress={onUyeCikar}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 9,
            paddingVertical: 5,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: tema.hata,
          }}
        >
          <Ionicons name="person-remove-outline" size={12} color={tema.hata} />
          <Text style={{ fontSize: 11, fontWeight: '700', color: tema.hata }}>
            Çıkar
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setCekmeceAcik((o) => !o)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 10,
          paddingVertical: 8,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: tema.sinir,
          backgroundColor: tema.ikincilYuzey,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="options-outline" size={14} color={tema.vurgu} />
          <Text
            style={{ fontSize: 12, fontWeight: '700', color: tema.metin }}
          >
            Yetkileri Özelleştir (8 İzin)
          </Text>
        </View>
        <Ionicons
          name={cekmeceAcik ? 'chevron-up' : 'chevron-down'}
          size={15}
          color={tema.ikincilMetin}
        />
      </TouchableOpacity>

      {cekmeceAcik ? (
        <View
          style={{
            padding: 10,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: tema.sinir,
            backgroundColor: tema.ikincilYuzey,
            gap: 8,
          }}
        >
          {denetciSeciliMi ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                padding: 8,
                borderRadius: 9,
                backgroundColor: tema.hataYumusak,
              }}
            >
              <Ionicons name="lock-closed" size={13} color={tema.hata} />
              <Text
                style={{
                  flex: 1,
                  fontSize: 11.5,
                  fontWeight: '600',
                  color: tema.hata,
                }}
              >
                Mali Müşavir / Denetçi kilitli salt-okunur roldür; yazma izinleri değiştirilemez.
              </Text>
            </View>
          ) : null}

          {PANEL_YETKI_ANAHTARLARI.map((izin) => {
            const deger = Boolean(taslakYetkiler[izin.kod]);
            return (
              <View
                key={izin.kod}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: tema.metin,
                    }}
                  >
                    {izin.baslik}
                  </Text>
                </View>
                <Switch
                  testID={`yetki-switch-${uye.kullanici_id}-${izin.kod}`}
                  value={deger}
                  disabled={kaydediliyor || denetciSeciliMi}
                  onValueChange={(v) => izinDegistir(izin.kod, v)}
                  trackColor={{
                    false: tema.sinir,
                    true: tema.vurgu,
                  }}
                  thumbColor="#FFFFFF"
                />
              </View>
            );
          })}
        </View>
      ) : null}

      {degisiklikVarMi ? (
        <TouchableOpacity
          disabled={kaydediliyor}
          onPress={kaydet}
          style={[
            styles.monokromHapButon,
            { paddingVertical: 9 },
            kaydediliyor && { opacity: 0.6 },
          ]}
        >
          <Ionicons
            name="checkmark-circle-outline"
            size={16}
            color={tema.monokromButonYazi}
          />
          <Text style={styles.monokromHapButonYazi}>
            {kaydediliyor ? 'Kaydediliyor...' : 'Yetkiyi Kaydet'}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}
