import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import {
  KartAksiyonTipi,
  KartEkiKaydi,
  KartKatilimcisi,
  KartKaydi,
  KullaniciKaydi,
} from '../../types';

interface KartDetayAksiyonCubuguProps {
  kart: KartKaydi;
  kullanici: KullaniciKaydi;
  katilimcilar: KartKatilimcisi[];
  ekler: KartEkiKaydi[];
  bireyselPanelMi: boolean;
  gercekMaliKartMi: boolean;
  yoneticiMi: boolean;
  denetciMi: boolean;
  tamamlandi: boolean;
  kilitliMi: boolean;
  aksiyonYukleniyor: boolean;
  geriCekFormAcik: boolean;
  setGeriCekFormAcik: (v: boolean) => void;
  geriCekGerekce: string;
  setGeriCekGerekce: (v: string) => void;
  itirazFormAcik: boolean;
  setItirazFormAcik: (v: boolean) => void;
  itirazGerekce: string;
  setItirazGerekce: (v: string) => void;
  onAksiyonCalistir: (
    aksiyon: KartAksiyonTipi,
    hedefKatilimciId?: string,
    not?: string
  ) => Promise<void>;
  onGorselEksikUyarisi: (mesaj: string) => void;
  tema: Tema;
  styles: UygulamaStilleri;
}

export function KartDetayAksiyonCubugu({
  kart,
  kullanici,
  katilimcilar,
  ekler,
  bireyselPanelMi,
  gercekMaliKartMi,
  yoneticiMi,
  denetciMi,
  tamamlandi,
  kilitliMi,
  aksiyonYukleniyor,
  geriCekFormAcik,
  setGeriCekFormAcik,
  geriCekGerekce,
  setGeriCekGerekce,
  itirazFormAcik,
  setItirazFormAcik,
  itirazGerekce,
  setItirazGerekce,
  onAksiyonCalistir,
  onGorselEksikUyarisi,
  tema,
  styles,
}: KartDetayAksiyonCubuguProps) {
  const [revizeFormAcik, setRevizeFormAcik] = useState(false);
  const [revizeNotu, setRevizeNotu] = useState('');

  if (denetciMi) return null;

  const benimKatilim = katilimcilar.find(
    (k) => k.kullanici_id === kullanici.id
  );

  // Kapanan kart veya kendi payı onaylanmış katılımcı kilidi
  if (
    tamamlandi ||
    kilitliMi ||
    kart.durum === 'gecersiz_kilindi' ||
    kart.durum === 'arsivlendi' ||
    benimKatilim?.durum === 'tamamlandi'
  ) {
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 12,
          paddingVertical: 10,
          borderRadius: 12,
          backgroundColor: tema.basariYumusak,
          marginBottom: 14,
        }}
      >
        <Ionicons name="lock-closed" size={16} color={tema.basari} />
        <Text
          style={{
            flex: 1,
            fontSize: 12.5,
            fontWeight: '700',
            color: tema.basari,
          }}
        >
          {benimKatilim?.durum === 'tamamlandi' && !tamamlandi
            ? kart.duyuru_modu
              ? 'Bu duyuruyu gördünüz / okudunuz.'
              : 'Sizin göreviniz onaylanıp kilitlendi. Diğer katılımcılar bekleniyor.'
            : kart.duyuru_modu
            ? 'Bu duyuru herkes tarafından görüldü ve kapandı.'
            : 'Bu kart onaylanıp kapatıldı — salt-okunur kanıt olarak kilitli.'}
        </Text>
      </View>
    );
  }

  const benGonderenim = kart.gonderen_kullanici_id === kullanici.id;
  const benMuhatabim =
    kart.hedef_kullanici_id === kullanici.id || Boolean(benimKatilim);
  const baskasinaGiden =
    benGonderenim &&
    ((Boolean(kart.hedef_kullanici_id) &&
      kart.hedef_kullanici_id !== kullanici.id) ||
      Boolean(kart.dis_baglanti_id) ||
      katilimcilar.some((k) => k.kullanici_id !== kullanici.id));

  const ihtilafliMi = kart.durum === 'ihtilafli';
  const yoneticiYetkili = benGonderenim || yoneticiMi;

  const benimTurum =
    benimKatilim?.revize_turu ?? kart.revize_turu ?? 0;

  const gorselKontrolEt = (): boolean => {
    if (!kart.gorsel_zorunlu) return true;
    const guncelEkVarMi = ekler.some(
      (e) =>
        e.yukleyen_id === kullanici.id &&
        (e.revize_turu ?? 0) >= benimTurum
    );
    if (!guncelEkVarMi) {
      onGorselEksikUyarisi(
        benimTurum > 0
          ? 'Revize sonrası tekrar onaya göndermek için en az 1 yeni kanıt görseli eklemelisiniz.'
          : 'Bu kartta görsel kanıt zorunlu. Lütfen önce fotoğraf ekleyin.'
      );
      return false;
    }
    return true;
  };

  const geriCekKutusu = (
    <View style={{ gap: 8 }}>
      {!geriCekFormAcik ? (
        <TouchableOpacity
          style={{
            paddingVertical: 11,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: tema.hata,
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onPress={() => setGeriCekFormAcik(true)}
          disabled={aksiyonYukleniyor}
        >
          <Text style={{ fontSize: 13, fontWeight: '700', color: tema.hata }}>
            Kartı Geri Çek / İptal Et
          </Text>
        </TouchableOpacity>
      ) : (
        <View
          style={{
            backgroundColor: tema.ikincilYuzey,
            borderWidth: 1,
            borderColor: tema.hata,
            borderRadius: 14,
            padding: 12,
            gap: 8,
          }}
        >
          <Text style={styles.alanEtiketi}>Geri Çekme Gerekçesi</Text>
          <TextInput
            style={[styles.girdi, { marginBottom: 0 }]}
            value={geriCekGerekce}
            onChangeText={setGeriCekGerekce}
            placeholder="Örn: Yanlış kişiye veya tutara açıldı"
            placeholderTextColor={tema.placeholder}
            maxLength={200}
          />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={[
                styles.ikincilButon,
                { flex: 1, alignItems: 'center', paddingVertical: 10 },
              ]}
              onPress={() => setGeriCekFormAcik(false)}
            >
              <Text style={styles.ikincilButonYazi}>Vazgeç</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.monokromHapButon,
                { flex: 1, paddingVertical: 10, backgroundColor: tema.hata },
              ]}
              disabled={aksiyonYukleniyor}
              onPress={() =>
                void onAksiyonCalistir(
                  'geri_cek',
                  undefined,
                  geriCekGerekce.trim() || 'Gönderen tarafından geri çekildi'
                )
              }
            >
              <Text style={[styles.monokromHapButonYazi, { color: '#FFFFFF' }]}>
                Onayla
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );

  const itirazFormKutusu = (
    <View
      style={{
        backgroundColor: tema.ikincilYuzey,
        borderWidth: 1,
        borderColor: tema.hata,
        borderRadius: 14,
        padding: 12,
        gap: 8,
      }}
    >
      <Text style={styles.alanEtiketi}>Sorun / İtiraz Gerekçesi (Zorunlu)</Text>
      <TextInput
        style={[styles.girdi, { marginBottom: 0 }]}
        value={itirazGerekce}
        onChangeText={setItirazGerekce}
        placeholder="Örn: Tutar hatalı veya hizmet tamamlanmadı"
        placeholderTextColor={tema.placeholder}
        maxLength={220}
      />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TouchableOpacity
          style={[
            styles.ikincilButon,
            { flex: 1, alignItems: 'center', paddingVertical: 10 },
          ]}
          onPress={() => {
            setItirazFormAcik(false);
            setItirazGerekce('');
          }}
        >
          <Text style={styles.ikincilButonYazi}>Vazgeç</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.monokromHapButon,
            { flex: 1, paddingVertical: 10, backgroundColor: tema.hata },
            (!itirazGerekce.trim() || aksiyonYukleniyor) && { opacity: 0.55 },
          ]}
          disabled={!itirazGerekce.trim() || aksiyonYukleniyor}
          onPress={() => {
            const temiz = itirazGerekce.trim();
            if (!temiz) return;
            void onAksiyonCalistir('reddet', undefined, temiz);
          }}
        >
          <Text style={[styles.monokromHapButonYazi, { color: '#FFFFFF' }]}>
            Gönder
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // 0. Duyuru (Gördüm Yeterli) Modu
  if (kart.duyuru_modu) {
    const gordumButonGoster = benMuhatabim || !benGonderenim;
    return (
      <View style={{ marginBottom: 14, gap: 8 }}>
        {gordumButonGoster ? (
          <TouchableOpacity
            style={[
              styles.monokromHapButon,
              { width: '100%', paddingVertical: 14 },
              aksiyonYukleniyor && { opacity: 0.6 },
            ]}
            onPress={() => onAksiyonCalistir('gordum')}
            disabled={aksiyonYukleniyor}
          >
            <Ionicons
              name="checkmark-done-outline"
              size={18}
              color={tema.monokromButonYazi}
            />
            <Text style={styles.monokromHapButonYazi}>
              {aksiyonYukleniyor ? 'Kaydediliyor...' : 'Gördüm / Okudum'}
            </Text>
          </TouchableOpacity>
        ) : null}
        {benGonderenim || yoneticiMi ? geriCekKutusu : null}
      </View>
    );
  }

  // 1. İhtilaflı durum
  if (ihtilafliMi) {
    return (
      <View style={{ marginBottom: 14, gap: 8 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 8,
            padding: 12,
            borderRadius: 14,
            backgroundColor: 'rgba(239, 68, 68, 0.14)',
            borderWidth: 1,
            borderColor: 'rgba(239, 68, 68, 0.45)',
          }}
        >
          <Ionicons
            name="alert-circle-outline"
            size={18}
            color="#F87171"
            style={{ marginTop: 1 }}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#F87171' }}>
              İhtilaf Bildirildi
            </Text>
            <Text style={{ fontSize: 12, color: tema.metin, lineHeight: 17 }}>
              {kart.gecersiz_kilinma_gerekcesi?.trim() || 'İtiraz edildi.'}
            </Text>
          </View>
        </View>

        {yoneticiYetkili ? (
          <>
            <TouchableOpacity
              style={[
                styles.monokromHapButon,
                { width: '100%', paddingVertical: 13 },
                aksiyonYukleniyor && { opacity: 0.6 },
              ]}
              onPress={() => void onAksiyonCalistir('yeniden_ac')}
              disabled={aksiyonYukleniyor}
            >
              <Ionicons
                name="refresh-outline"
                size={18}
                color={tema.monokromButonYazi}
              />
              <Text style={styles.monokromHapButonYazi}>
                {aksiyonYukleniyor ? 'Gönderiliyor...' : 'Yeniden Onaya Sun'}
              </Text>
            </TouchableOpacity>
            {geriCekKutusu}
          </>
        ) : (
          <View style={styles.karsiOnayBekliyorKutu}>
            <Ionicons name="time-outline" size={16} color={tema.uyari} />
            <Text style={styles.karsiOnayBekliyorYazi}>
              İtirazınız iletildi, gönderenin yanıtı bekleniyor
            </Text>
          </View>
        )}
      </View>
    );
  }

  // Revize Bekliyor Kutusu (Yapan kişi için)
  const benimRevizeNotum =
    benimKatilim?.durum === 'revize_bekliyor'
      ? benimKatilim.revize_notu
      : (kart.revize_turu ?? 0) > 0 && kart.durum === 'islemde' && benMuhatabim
      ? kart.son_revize_notu
      : null;

  // 2. Çoklu Kişili Kartta Katılımcı Teslim / Yönetici Tekil Onay-Revize
  if (katilimcilar.length > 0) {
    // Katılımcı kendi payını onaya gönderebilir (henüz tamamlanmadıysa ve teyit beklemiyorsa)
    if (
      benimKatilim &&
      benimKatilim.durum !== 'teyit_bekliyor' &&
      kart.kapanis !== 'havuz_secim'
    ) {
      return (
        <View style={{ marginBottom: 14, gap: 8 }}>
          {benimRevizeNotum ? (
            <View
              style={{
                padding: 12,
                borderRadius: 12,
                backgroundColor: tema.hataYumusak,
                borderWidth: 1,
                borderColor: tema.hata,
                gap: 4,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '800', color: tema.hata }}>
                Revize Bekliyor
              </Text>
              <Text style={{ fontSize: 12.5, color: tema.metin }}>
                {benimRevizeNotum}
              </Text>
            </View>
          ) : null}
          <TouchableOpacity
            style={[
              styles.monokromHapButon,
              { width: '100%', paddingVertical: 14 },
              aksiyonYukleniyor && { opacity: 0.6 },
            ]}
            onPress={() => {
              if (!gorselKontrolEt()) return;
              void onAksiyonCalistir('teslim_et');
            }}
            disabled={aksiyonYukleniyor}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={18}
              color={tema.monokromButonYazi}
            />
            <Text style={styles.monokromHapButonYazi}>
              {aksiyonYukleniyor
                ? 'Gönderiliyor...'
                : benimRevizeNotum
                ? 'Revizeyi Onaya Gönder'
                : 'Tamamlandı / Onaya Gönder'}
            </Text>
          </TouchableOpacity>
          {yoneticiYetkili ? geriCekKutusu : null}
        </View>
      );
    }

    if (benimKatilim?.durum === 'teyit_bekliyor' && !yoneticiYetkili) {
      return (
        <View style={{ marginBottom: 14, gap: 8 }}>
          <View style={styles.karsiOnayBekliyorKutu}>
            <Ionicons name="time-outline" size={16} color={tema.uyari} />
            <Text style={styles.karsiOnayBekliyorYazi}>
              Tesliminiz gönderildi, yönetici onayı bekleniyor
            </Text>
          </View>
        </View>
      );
    }

    // Tek katılımcılı kartta kart teyit_bekliyor ve yöneticiyse: Onayla ve Kapat | Revize İste
    if (
      yoneticiYetkili &&
      kart.durum === 'teyit_bekliyor' &&
      katilimcilar.length === 1
    ) {
      const tekKat = katilimcilar[0];
      return (
        <View style={{ marginBottom: 14, gap: 8 }}>
          {revizeFormAcik ? (
            <View
              style={{
                backgroundColor: tema.ikincilYuzey,
                borderWidth: 1,
                borderColor: tema.hata,
                borderRadius: 14,
                padding: 12,
                gap: 8,
              }}
            >
              <Text style={styles.alanEtiketi}>Revize Talebi (Zorunlu Not)</Text>
              <TextInput
                style={[styles.girdi, { marginBottom: 0 }]}
                value={revizeNotu}
                onChangeText={setRevizeNotu}
                placeholder="Örn: Kablo kanalı açık kalmış, kapatıp tekrar fotoğraf ekle"
                placeholderTextColor={tema.placeholder}
                maxLength={220}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={[styles.ikincilButon, { flex: 1, paddingVertical: 10 }]}
                  onPress={() => {
                    setRevizeFormAcik(false);
                    setRevizeNotu('');
                  }}
                >
                  <Text style={styles.ikincilButonYazi}>Vazgeç</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={!revizeNotu.trim() || aksiyonYukleniyor}
                  style={[
                    styles.monokromHapButon,
                    {
                      flex: 1,
                      paddingVertical: 10,
                      backgroundColor: tema.hata,
                      opacity: !revizeNotu.trim() || aksiyonYukleniyor ? 0.55 : 1,
                    },
                  ]}
                  onPress={() => {
                    const temiz = revizeNotu.trim();
                    if (!temiz) return;
                    setRevizeFormAcik(false);
                    setRevizeNotu('');
                    void onAksiyonCalistir('revize_iste', tekKat.id, temiz);
                  }}
                >
                  <Text style={[styles.monokromHapButonYazi, { color: '#FFFFFF' }]}>
                    Revize Gönder
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={[
                  styles.monokromHapButon,
                  { flex: 1, paddingVertical: 14 },
                  aksiyonYukleniyor && { opacity: 0.6 },
                ]}
                onPress={() => void onAksiyonCalistir('kisi_onayla', tekKat.id)}
                disabled={aksiyonYukleniyor}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={18}
                  color={tema.monokromButonYazi}
                />
                <Text style={styles.monokromHapButonYazi}>Onayla ve Kapat</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: tema.hata,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'row',
                  gap: 6,
                }}
                onPress={() => setRevizeFormAcik(true)}
                disabled={aksiyonYukleniyor}
              >
                <Ionicons name="refresh-outline" size={17} color={tema.hata} />
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: tema.hata }}>
                  Revize İste
                </Text>
              </TouchableOpacity>
            </View>
          )}
          {geriCekKutusu}
        </View>
      );
    }
  }

  // 3. havuz_secim
  if (kart.kapanis === 'havuz_secim') {
    return (
      <View style={{ marginBottom: 14, gap: 8 }}>
        <TouchableOpacity
          style={[
            styles.monokromHapButon,
            { width: '100%', paddingVertical: 14 },
            aksiyonYukleniyor && { opacity: 0.6 },
          ]}
          onPress={() => void onAksiyonCalistir('uygunum')}
          disabled={aksiyonYukleniyor}
        >
          <Ionicons
            name="hand-left-outline"
            size={18}
            color={tema.monokromButonYazi}
          />
          <Text style={styles.monokromHapButonYazi}>
            {aksiyonYukleniyor ? 'Gönderiliyor...' : 'Ben Uygunum'}
          </Text>
        </TouchableOpacity>
        {yoneticiYetkili ? geriCekKutusu : null}
      </View>
    );
  }

  // 4. Tekil kart (veya katılımcısız kart)
  if (benMuhatabim && !benGonderenim) {
    if (kart.durum === 'teyit_bekliyor') {
      return (
        <View style={{ marginBottom: 14, gap: 8 }}>
          <View style={styles.karsiOnayBekliyorKutu}>
            <Ionicons name="time-outline" size={16} color={tema.uyari} />
            <Text style={styles.karsiOnayBekliyorYazi}>
              Tesliminiz gönderildi, yönetici onayı bekleniyor
            </Text>
          </View>
        </View>
      );
    }
    return (
      <View style={{ marginBottom: 14, gap: 8 }}>
        {benimRevizeNotum ? (
          <View
            style={{
              padding: 12,
              borderRadius: 12,
              backgroundColor: tema.hataYumusak,
              borderWidth: 1,
              borderColor: tema.hata,
              gap: 4,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: '800', color: tema.hata }}>
              Revize Bekliyor
            </Text>
            <Text style={{ fontSize: 12.5, color: tema.metin }}>
              {benimRevizeNotum}
            </Text>
          </View>
        ) : null}
        {itirazFormAcik ? (
          itirazFormKutusu
        ) : (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={[
                styles.monokromHapButon,
                { flex: 1, paddingVertical: 14 },
                aksiyonYukleniyor && { opacity: 0.6 },
              ]}
              onPress={() => {
                if (!gorselKontrolEt()) return;
                void onAksiyonCalistir(
                  bireyselPanelMi && !kart.gorsel_zorunlu ? 'kapat' : 'teslim_et'
                );
              }}
              disabled={aksiyonYukleniyor}
            >
              <Ionicons
                name="checkmark-circle-outline"
                size={18}
                color={tema.monokromButonYazi}
              />
              <Text style={styles.monokromHapButonYazi}>
                {benimRevizeNotum ? 'Revizeyi Gönder' : 'Onaya Gönder'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{
                flex: 1,
                paddingVertical: 14,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: tema.hata,
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 6,
                opacity: aksiyonYukleniyor ? 0.6 : 1,
              }}
              onPress={() => setItirazFormAcik(true)}
              disabled={aksiyonYukleniyor}
            >
              <Ionicons
                name="close-circle-outline"
                size={18}
                color={tema.hata}
              />
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: tema.hata }}>
                Sorun Bildir
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  if (yoneticiYetkili && kart.durum === 'teyit_bekliyor') {
    return (
      <View style={{ marginBottom: 14, gap: 8 }}>
        {revizeFormAcik ? (
          <View
            style={{
              backgroundColor: tema.ikincilYuzey,
              borderWidth: 1,
              borderColor: tema.hata,
              borderRadius: 14,
              padding: 12,
              gap: 8,
            }}
          >
            <Text style={styles.alanEtiketi}>Revize Talebi (Zorunlu Not)</Text>
            <TextInput
              style={[styles.girdi, { marginBottom: 0 }]}
              value={revizeNotu}
              onChangeText={setRevizeNotu}
              placeholder="Örn: Kablo kanalı açık kalmış, kapatıp tekrar fotoğraf ekle"
              placeholderTextColor={tema.placeholder}
              maxLength={220}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={[styles.ikincilButon, { flex: 1, paddingVertical: 10 }]}
                onPress={() => {
                  setRevizeFormAcik(false);
                  setRevizeNotu('');
                }}
              >
                <Text style={styles.ikincilButonYazi}>Vazgeç</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={!revizeNotu.trim() || aksiyonYukleniyor}
                style={[
                  styles.monokromHapButon,
                  {
                    flex: 1,
                    paddingVertical: 10,
                    backgroundColor: tema.hata,
                    opacity: !revizeNotu.trim() || aksiyonYukleniyor ? 0.55 : 1,
                  },
                ]}
                onPress={() => {
                  const temiz = revizeNotu.trim();
                  if (!temiz) return;
                  setRevizeFormAcik(false);
                  setRevizeNotu('');
                  void onAksiyonCalistir('revize_iste', undefined, temiz);
                }}
              >
                <Text style={[styles.monokromHapButonYazi, { color: '#FFFFFF' }]}>
                  Revize Gönder
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={[
                styles.monokromHapButon,
                { flex: 1, paddingVertical: 14 },
                aksiyonYukleniyor && { opacity: 0.6 },
              ]}
              onPress={() => void onAksiyonCalistir('kapat')}
              disabled={aksiyonYukleniyor}
            >
              <Ionicons
                name="checkmark-circle-outline"
                size={18}
                color={tema.monokromButonYazi}
              />
              <Text style={styles.monokromHapButonYazi}>Onayla ve Kapat</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{
                flex: 1,
                paddingVertical: 14,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: tema.hata,
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 6,
              }}
              onPress={() => setRevizeFormAcik(true)}
              disabled={aksiyonYukleniyor}
            >
              <Ionicons name="refresh-outline" size={17} color={tema.hata} />
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: tema.hata }}>
                Revize İste
              </Text>
            </TouchableOpacity>
          </View>
        )}
        {geriCekKutusu}
      </View>
    );
  }

  if (!bireyselPanelMi && baskasinaGiden) {
    return <View style={{ marginBottom: 14, gap: 8 }}>{geriCekKutusu}</View>;
  }

  if (bireyselPanelMi && baskasinaGiden) {
    return (
      <View style={{ marginBottom: 14, gap: 8 }}>
        {!gercekMaliKartMi ? (
          <TouchableOpacity
            style={[
              styles.monokromHapButon,
              { width: '100%', paddingVertical: 13 },
              aksiyonYukleniyor && { opacity: 0.6 },
            ]}
            onPress={() =>
              void onAksiyonCalistir(
                'kapat',
                undefined,
                'Gönderen tarafından halledildi'
              )
            }
            disabled={aksiyonYukleniyor}
          >
            <Ionicons
              name="checkmark-done-outline"
              size={18}
              color={tema.monokromButonYazi}
            />
            <Text style={styles.monokromHapButonYazi}>Ben Hallettim</Text>
          </TouchableOpacity>
        ) : null}
        {geriCekKutusu}
      </View>
    );
  }

  if (yoneticiYetkili) {
    return (
      <View style={{ marginBottom: 14, gap: 8 }}>
        <TouchableOpacity
          style={[
            styles.monokromHapButon,
            { width: '100%', paddingVertical: 14 },
            aksiyonYukleniyor && { opacity: 0.6 },
          ]}
          onPress={() => {
            if (!gorselKontrolEt()) return;
            void onAksiyonCalistir('kapat');
          }}
          disabled={aksiyonYukleniyor}
        >
          <Ionicons
            name="checkmark-circle-outline"
            size={18}
            color={tema.monokromButonYazi}
          />
          <Text style={styles.monokromHapButonYazi}>
            {aksiyonYukleniyor ? 'Kaydediliyor...' : 'Tamamla'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return null;
}
