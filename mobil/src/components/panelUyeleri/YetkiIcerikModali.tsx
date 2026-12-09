import { Ionicons } from '@expo/vector-icons';
import React, { ComponentRef, RefObject, useEffect, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import {
  PANEL_ROL_SABLONLARI,
  PANEL_YETKI_ANAHTARLARI,
  TUM_PANEL_ROLLERI,
  etkinYetkileriHesapla,
  ozelYetkiFarkiVarMi,
  rolNormalizeEt,
  rolRozetStiliGetir,
} from '../../config/panelYetkiMatrisi';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import { OzelYetkilerHaritasi, PanelRolu } from '../../types';
import { BottomSheetKapsayici } from '../BottomSheetKapsayici';

interface YetkiIcerikModaliProps {
  acikMi: boolean;
  rol?: string | null;
  ozelYetkiler?: OzelYetkilerHaritasi | null;
  kisiAdi?: string | null;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
}

export function YetkiIcerikModali({
  acikMi,
  rol,
  ozelYetkiler,
  kisiAdi,
  tema,
  styles,
  blurTargetRef,
  onKapat,
}: YetkiIcerikModaliProps) {
  const [onizlenenRol, setOnizlenenRol] = useState<PanelRolu | null>(null);

  useEffect(() => {
    if (!acikMi) {
      setOnizlenenRol(null);
    }
  }, [acikMi, rol]);

  const kanonikBaslangic = rolNormalizeEt(rol);
  const gosterilenRol = onizlenenRol ?? kanonikBaslangic;
  const farkVarMi =
    onizlenenRol === null && ozelYetkiFarkiVarMi(kanonikBaslangic, ozelYetkiler);
  const etkinYetkiler = etkinYetkileriHesapla(
    gosterilenRol,
    onizlenenRol === null ? ozelYetkiler : null
  );
  const rolBilgi = rolRozetStiliGetir(gosterilenRol, tema.koyuMu);

  return (
    <BottomSheetKapsayici
      acikMi={acikMi && Boolean(rol)}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
    >
      <View style={styles.modalUst}>
        <View style={{ flex: 1, paddingRight: 8, gap: 6 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: rolBilgi.stil.kenarlik,
                backgroundColor: rolBilgi.stil.arkaPlan,
              }}
            >
              <Ionicons
                name={rolBilgi.ikon}
                size={14}
                color={rolBilgi.stil.yazi}
              />
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '800',
                  color: rolBilgi.stil.yazi,
                }}
              >
                {rolBilgi.etiket}
              </Text>
            </View>
            {farkVarMi ? (
              <View
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 999,
                  backgroundColor: tema.vurguYumusak,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: tema.vurgu,
                  }}
                >
                  Özelleştirildi
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.modalBaslik}>Bu Yetki Neler Yapabilir?</Text>
          {kisiAdi && onizlenenRol === null ? (
            <Text style={styles.panelEtiket} numberOfLines={1}>
              Üye: {kisiAdi}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ maxHeight: 520 }}
        contentContainerStyle={{ paddingBottom: 18, gap: 12 }}
      >
        <View
          style={{
            padding: 12,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: tema.sinir,
            backgroundColor: tema.ikincilYuzey,
            gap: 6,
          }}
        >
          <Text style={{ fontSize: 13, lineHeight: 19, color: tema.metin }}>
            {rolBilgi.aciklama}
          </Text>
          {gosterilenRol === 'sahip' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="lock-closed" size={13} color={tema.uyari} />
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '700',
                  color: tema.uyari,
                }}
              >
                Kilitli Tam Yetki • Panel silme ve arşivleme yalnızca Kurucuya aittir.
              </Text>
            </View>
          ) : gosterilenRol === 'mali_musavir_denetci' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="lock-closed" size={13} color={tema.hata} />
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '700',
                  color: tema.hata,
                }}
              >
                Kilitli Salt-Okunur • Yazma izinleri sonradan açılamaz.
              </Text>
            </View>
          ) : null}
        </View>

        <View
          style={{
            borderRadius: 16,
            borderWidth: 1,
            borderColor: tema.sinir,
            backgroundColor: tema.kart,
            overflow: 'hidden',
          }}
        >
          {PANEL_YETKI_ANAHTARLARI.map((izin, idx) => {
            const acik = Boolean(etkinYetkiler[izin.kod]);
            return (
              <View
                key={izin.kod}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingHorizontal: 13,
                  paddingVertical: 11,
                  borderTopWidth: idx === 0 ? 0 : 1,
                  borderTopColor: tema.sinir,
                  opacity: acik ? 1 : 0.72,
                }}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 9,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: acik
                      ? tema.basariYumusak
                      : tema.ikincilYuzey,
                  }}
                >
                  <Ionicons
                    name={acik ? 'checkmark' : 'lock-closed-outline'}
                    size={15}
                    color={acik ? tema.basari : tema.solukMetin}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: acik ? tema.metin : tema.ikincilMetin,
                    }}
                  >
                    {izin.baslik}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11.5,
                      color: tema.solukMetin,
                      lineHeight: 16,
                    }}
                  >
                    {izin.aciklama}
                  </Text>
                </View>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '800',
                    color: acik ? tema.basari : tema.solukMetin,
                  }}
                >
                  {acik ? '✓' : '—'}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={{ gap: 8, marginTop: 4 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={styles.alanEtiketi}>7 Kademe Yetki Rehberi</Text>
            {onizlenenRol ? (
              <TouchableOpacity onPress={() => setOnizlenenRol(null)}>
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '700',
                    color: tema.vurgu,
                  }}
                >
                  Üyenin Yetkisine Dön
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
          {TUM_PANEL_ROLLERI.map((rolKod) => {
            const r = PANEL_ROL_SABLONLARI[rolKod];
            const secili = gosterilenRol === rolKod;
            const rStil = tema.koyuMu ? r.renk.koyu : r.renk.acik;
            return (
              <TouchableOpacity
                key={rolKod}
                activeOpacity={0.8}
                onPress={() => setOnizlenenRol(rolKod)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  padding: 10,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: secili ? rStil.kenarlik : tema.sinir,
                  backgroundColor: secili ? rStil.arkaPlan : tema.ikincilYuzey,
                }}
              >
                <Ionicons name={r.ikon} size={16} color={rStil.yazi} />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '700',
                      color: secili ? rStil.yazi : tema.metin,
                    }}
                  >
                    {r.etiket}
                  </Text>
                  <Text
                    numberOfLines={2}
                    style={{
                      fontSize: 11,
                      color: tema.ikincilMetin,
                      lineHeight: 15,
                    }}
                  >
                    {r.aciklama}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </BottomSheetKapsayici>
  );
}
