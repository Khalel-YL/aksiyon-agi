# Son Değişiklik Kaydı

## Tarih ve Özet

**Tarih:** 2026-12-01 17:00 (+03:00) — Commit: `5b930a8`

Bu görevde `mobil/App.tsx` üzerinde çok kullanıcılı senaryolardaki durum sızıntısı ve eksik kontroller giderildi:

1. **Hesap Değişiminde `yeniPanelId` Durum Sızıntısı Düzeltildi:**
   - `cikisYap` içinde `yeniPanelId`, `panelUyeleri`, `hedefKullaniciId`, `kullaniciAdlari`, `seciliPanelFiltresi`, filtre durumları ile tüm modal ve hata durumları sıfırlandı.
   - `verileriYukle` içinde `yeniPanelId` değeri güncel `panelListesi` karşısında doğrulandı (`panelListesi.some((p) => p.id === onceki)`); eşleşmezse `panelListesi[0]?.id ?? ''` atandı.
   - "Yeni Canlı Aksiyon Kartı" modalı açılırken (`yeniKartModaliniAc`) `yeniPanelId` güncel panellere göre doğrulandı, `formHatasi` temizlendi ve geçerli panel için üye listesi çekildi.
2. **Kartlarda Gönderen ve Hedef İsimleri (`ortak_panel_kisilerini_getir`) Gösterildi:**
   - `verileriYukle` içinde `supabase.rpc('ortak_panel_kisilerini_getir')` çağrılarak `kullanici_id -> ad_soyad` eşlemesi (`kullaniciAdlari`) kaydedildi.
   - "Bana Gelenler" sekmesindeki her kartta `Gönderen: X • Hedef: Y` bilgisi kompakt bir satır olarak eklendi.
3. **Kritik Kartlarda Karşılıklı Teyit Kilidi Eklendi:**
   - `kayit_hareketleri` sorgusuna `yapan_kullanici_id` eklendi.
   - İki farklı kullanıcı arasındaki (`gonderen_kullanici_id !== hedef_kullanici_id`) ve `durum === 'teyit_bekliyor'` olan kartlarda, son `teyit_istendi` hareketini başlatan kişinin kendi başına "Onayı Tamamla" butonuna basması engellendi; bunun yerine "Karşı tarafın onayı bekleniyor" göstergesi sunuldu, karşı tarafın ise "Onayı Tamamla" butonunu kullanmasına izin verildi (tek kullanıcılı solo test kartları onaylanabilir bırakıldı).
4. **Panelden Tıklayarak Kart Filtreleme Eklendi:**
   - "Panellerim" sekmesindeki panel kartları tıklanabilir yapıldı ("Kodu Paylaş" butonu bağımsız çalışmaya devam edecek şekilde korundu).
   - Panele tıklandığında ilgili panele filtrelenmiş "Bana Gelenler" sekmesine geçiş sağlandı ve üst kısma tek dokunuşla kaldırılabilen `Panel: <Panel Adı> ✕` filtre etiketi eklendi.

## Doğrulama

- `mobil/` dizininde `npx tsc --noEmit` çalıştırıldı: **0 TypeScript hatası** (çıkış kodu `0`).
- `.env` ve `mobil/.env` dosyalarının izlenmediği ve sahnelenmediği `git status` ile doğrulandı.

## Değişen Dosyalar

- `mobil/App.tsx`

## Code Diff

```diff
diff --git a/mobil/App.tsx b/mobil/App.tsx
index f92415a..6a208df 100644
--- a/mobil/App.tsx
+++ b/mobil/App.tsx
@@ -61,6 +61,11 @@ interface PanelUyesi {
   ben_mi: boolean;
 }
 
+interface OrtakPanelKisisi {
+  kullanici_id: string;
+  ad_soyad: string;
+}
+
 interface KartKaydi {
   id: string;
   panel_id: string;
@@ -78,6 +83,7 @@ interface KartKaydi {
 interface HareketKaydi {
   id: string;
   kart_id: string;
+  yapan_kullanici_id: string | null;
   aksiyon_etiketi: string;
   aciklama_notu: string | null;
   karsi_onay_durumu: string;
@@ -153,10 +159,12 @@ export default function App() {
   const [paneller, setPaneller] = useState<PanelGorunumu[]>([]);
   const [kartlar, setKartlar] = useState<KartKaydi[]>([]);
   const [hareketler, setHareketler] = useState<HareketKaydi[]>([]);
+  const [kullaniciAdlari, setKullaniciAdlari] = useState<Record<string, string>>({});
 
   const [aktifSekme, setAktifSekme] = useState<SekmeAdi>('gelenler');
   const [sapkaFiltresi, setSapkaFiltresi] = useState<SapkaFiltresi>('hepsi');
   const [kartYonFiltresi, setKartYonFiltresi] = useState<KartYonFiltresi>('tumu');
+  const [seciliPanelFiltresi, setSeciliPanelFiltresi] = useState<string | null>(null);
 
   // Yeni Kart Modalı
   const [yeniKartAcikMi, setYeniKartAcikMi] = useState(false);
@@ -336,9 +344,29 @@ export default function App() {
     }
 
     setPaneller(panelListesi);
-    if (panelListesi.length > 0) {
-      setYeniPanelId((onceki) => onceki || panelListesi[0].id);
+    setYeniPanelId((onceki) =>
+      panelListesi.some((p) => p.id === onceki)
+        ? onceki
+        : panelListesi[0]?.id ?? ''
+    );
+    setSeciliPanelFiltresi((onceki) =>
+      onceki && panelListesi.some((p) => p.id === onceki) ? onceki : null
+    );
+
+    const { data: kisilerVerisi, error: kisilerHata } = await supabase.rpc(
+      'ortak_panel_kisilerini_getir'
+    );
+    const adHaritasi: Record<string, string> = {
+      [aktifKullanici.id]: aktifKullanici.ad_soyad,
+    };
+    if (!kisilerHata && Array.isArray(kisilerVerisi)) {
+      for (const kisi of kisilerVerisi as OrtakPanelKisisi[]) {
+        if (kisi?.kullanici_id && kisi?.ad_soyad) {
+          adHaritasi[kisi.kullanici_id] = kisi.ad_soyad;
+        }
+      }
     }
+    setKullaniciAdlari(adHaritasi);
 
     const { data: kartVerisi, error: kartHata } = await supabase
       .from('kartlar')
@@ -354,9 +382,11 @@ export default function App() {
 
     const { data: hareketVerisi, error: hareketHata } = await supabase
       .from('kayit_hareketleri')
-      .select('id, kart_id, aksiyon_etiketi, aciklama_notu, karsi_onay_durumu, olusturulma_tarihi')
+      .select(
+        'id, kart_id, yapan_kullanici_id, aksiyon_etiketi, aciklama_notu, karsi_onay_durumu, olusturulma_tarihi'
+      )
       .order('olusturulma_tarihi', { ascending: false })
-      .limit(40);
+      .limit(100);
 
     if (hareketHata) {
       throw new Error('Hareket geçmişi okunamadı: ' + hareketHata.message);
@@ -480,9 +510,19 @@ export default function App() {
     setPaneller([]);
     setKartlar([]);
     setHareketler([]);
+    setKullaniciAdlari({});
+    setYeniPanelId('');
     setPanelUyeleri([]);
     setHedefKullaniciId('');
+    setSeciliPanelFiltresi(null);
+    setSapkaFiltresi('hepsi');
     setKartYonFiltresi('tumu');
+    setFormHatasi('');
+    setPanelFormHatasi('');
+    setKatilHatasi('');
+    setYeniKartAcikMi(false);
+    setYeniPanelModalAcik(false);
+    setKatilModalAcik(false);
     setDurumNotu('Oturum kapatıldı.');
   };
 
@@ -498,8 +538,28 @@ export default function App() {
     }
   };
 
+  const karsiTarafOnayiBekleniyorMu = (kart: KartKaydi): boolean => {
+    if (!kullanici) return false;
+    if (kart.durum !== 'teyit_bekliyor') return false;
+    if (
+      !kart.gonderen_kullanici_id ||
+      !kart.hedef_kullanici_id ||
+      kart.gonderen_kullanici_id === kart.hedef_kullanici_id
+    ) {
+      return false;
+    }
+    const sonTeyitHareketi = hareketler.find(
+      (h) => h.kart_id === kart.id && h.aksiyon_etiketi === 'teyit_istendi'
+    );
+    return sonTeyitHareketi?.yapan_kullanici_id === kullanici.id;
+  };
+
   const kartIslemYap = async (kart: KartKaydi) => {
     if (!kullanici || kart.durum === 'tamamlandi') return;
+    if (karsiTarafOnayiBekleniyorMu(kart)) {
+      setDurumNotu('Bu kartta karşı tarafın onayı bekleniyor.');
+      return;
+    }
     setIslemdekiKartId(kart.id);
 
     try {
@@ -584,13 +644,26 @@ export default function App() {
     }
   };
 
+  const seciliYeniPanelId = paneller.some((p) => p.id === yeniPanelId)
+    ? yeniPanelId
+    : paneller[0]?.id ?? '';
+
+  const yeniKartModaliniAc = () => {
+    const gecerliPanelId = paneller.some((p) => p.id === yeniPanelId)
+      ? yeniPanelId
+      : paneller[0]?.id ?? '';
+    setYeniPanelId(gecerliPanelId);
+    setFormHatasi('');
+    setYeniKartAcikMi(true);
+  };
+
   const yeniKartOlustur = async () => {
     if (!kullanici) return;
     if (!yeniBaslik.trim()) {
       setFormHatasi('Kart başlığı boş bırakılamaz.');
       return;
     }
-    const hedefPanelId = yeniPanelId || paneller[0]?.id;
+    const hedefPanelId = seciliYeniPanelId;
     if (!hedefPanelId) {
       setFormHatasi('Önce bir panel bulunmalı.');
       return;
@@ -758,8 +831,6 @@ export default function App() {
     }
   };
 
-  const seciliYeniPanelId = yeniPanelId || paneller[0]?.id || '';
-
   useEffect(() => {
     if (!yeniKartAcikMi || !seciliYeniPanelId || !kullanici) return;
 
@@ -831,20 +902,33 @@ export default function App() {
   const panelAdiBul = (panelId: string) =>
     paneller.find((p) => p.id === panelId)?.ad ?? 'Panel';
 
+  const kisiAdiBul = (kisiId: string | null) => {
+    if (!kisiId) return 'Kullanıcı';
+    if (kullaniciAdlari[kisiId]) return kullaniciAdlari[kisiId];
+    if (kullanici && kisiId === kullanici.id) {
+      return kullanici.ad_soyad || 'Kullanıcı';
+    }
+    return 'Kullanıcı';
+  };
+
   const filtrelenmisKartlar = useMemo(() => {
-    if (!kullanici) return kartlar;
+    let liste = kartlar;
+    if (seciliPanelFiltresi) {
+      liste = liste.filter((k) => k.panel_id === seciliPanelFiltresi);
+    }
+    if (!kullanici) return liste;
     if (kartYonFiltresi === 'bana_gelenler') {
-      return kartlar.filter((k) => k.hedef_kullanici_id === kullanici.id);
+      return liste.filter((k) => k.hedef_kullanici_id === kullanici.id);
     }
     if (kartYonFiltresi === 'gonderdiklerim') {
-      return kartlar.filter(
+      return liste.filter(
         (k) =>
           k.gonderen_kullanici_id === kullanici.id &&
           k.hedef_kullanici_id !== kullanici.id
       );
     }
-    return kartlar;
-  }, [kartlar, kartYonFiltresi, kullanici]);
+    return liste;
+  }, [kartlar, seciliPanelFiltresi, kartYonFiltresi, kullanici]);
 
   const filtrelenmisPaneller = useMemo(() => {
     if (sapkaFiltresi === 'hepsi') return paneller;
@@ -870,10 +954,7 @@ export default function App() {
           <View style={styles.ustAksiyonlar}>
             <TouchableOpacity
               style={styles.yeniKartButon}
-              onPress={() => {
-                setFormHatasi('');
-                setYeniKartAcikMi(true);
-              }}
+              onPress={yeniKartModaliniAc}
             >
               <Text style={styles.yeniKartButonYazi}>+ Yeni Kart</Text>
             </TouchableOpacity>
@@ -978,6 +1059,18 @@ export default function App() {
                   Canlı Aksiyon Kartları (
                   {filtrelenmisKartlar.filter((k) => k.durum !== 'tamamlandi').length} açık)
                 </Text>
+                {seciliPanelFiltresi ? (
+                  <View style={styles.filtreSatir}>
+                    <TouchableOpacity
+                      style={styles.panelFiltreEtiketHap}
+                      onPress={() => setSeciliPanelFiltresi(null)}
+                    >
+                      <Text style={styles.panelFiltreEtiketYazi}>
+                        Panel: {panelAdiBul(seciliPanelFiltresi)} ✕
+                      </Text>
+                    </TouchableOpacity>
+                  </View>
+                ) : null}
                 <View style={styles.filtreSatir}>
                   {(
                     [
@@ -1009,6 +1102,7 @@ export default function App() {
                   const bilgi = kalipBilgisi(kart.kalip);
                   const tamamlandi = kart.durum === 'tamamlandi';
                   const teyitBekliyor = kart.durum === 'teyit_bekliyor';
+                  const karsiOnayKilidi = karsiTarafOnayiBekleniyorMu(kart);
                   const mesgul = islemdekiKartId === kart.id;
                   const banaGelenMi = kart.hedef_kullanici_id === kullanici.id;
                   const gonderdigimMi =
@@ -1050,31 +1144,43 @@ export default function App() {
                         {kart.baslik}
                         {kart.tutar ? ` — ${kart.tutar} ${kart.para_birimi}` : ''}
                       </Text>
+                      <Text style={styles.kisiSatiri}>
+                        Gönderen: {kisiAdiBul(kart.gonderen_kullanici_id)} • Hedef:{' '}
+                        {kisiAdiBul(kart.hedef_kullanici_id)}
+                      </Text>
                       {kart.aciklama ? (
                         <Text style={styles.kartOzet}>{kart.aciklama}</Text>
                       ) : null}
 
                       <View style={styles.aksiyonSatir}>
                         {!tamamlandi ? (
-                          <TouchableOpacity
-                            style={[
-                              styles.aksiyonButon,
-                              teyitBekliyor && styles.teyitButon,
-                              mesgul && { opacity: 0.6 },
-                            ]}
-                            onPress={() => kartIslemYap(kart)}
-                            disabled={mesgul}
-                          >
-                            <Text style={styles.aksiyonButonYazi}>
-                              {mesgul
-                                ? 'Kaydediliyor...'
-                                : bilgi.kritikMi && !teyitBekliyor
-                                ? 'Teyit Adımına Al'
-                                : teyitBekliyor
-                                ? 'Onayı Tamamla'
-                                : 'Tek Dokunuşla Tamamla'}
-                            </Text>
-                          </TouchableOpacity>
+                          karsiOnayKilidi ? (
+                            <View style={styles.karsiOnayBekliyorKutu}>
+                              <Text style={styles.karsiOnayBekliyorYazi}>
+                                Karşı tarafın onayı bekleniyor
+                              </Text>
+                            </View>
+                          ) : (
+                            <TouchableOpacity
+                              style={[
+                                styles.aksiyonButon,
+                                teyitBekliyor && styles.teyitButon,
+                                mesgul && { opacity: 0.6 },
+                              ]}
+                              onPress={() => kartIslemYap(kart)}
+                              disabled={mesgul}
+                            >
+                              <Text style={styles.aksiyonButonYazi}>
+                                {mesgul
+                                  ? 'Kaydediliyor...'
+                                  : bilgi.kritikMi && !teyitBekliyor
+                                  ? 'Teyit Adımına Al'
+                                  : teyitBekliyor
+                                  ? 'Onayı Tamamla'
+                                  : 'Tek Dokunuşla Tamamla'}
+                              </Text>
+                            </TouchableOpacity>
+                          )
                         ) : (
                           <View style={styles.tamamSatir}>
                             <Text style={styles.tamamYazi}>Tamamlandı (DB Kayıtlı)</Text>
@@ -1144,7 +1250,15 @@ export default function App() {
                 </View>
 
                 {filtrelenmisPaneller.map((panel) => (
-                  <View key={panel.id} style={styles.kart}>
+                  <TouchableOpacity
+                    key={panel.id}
+                    style={styles.kart}
+                    activeOpacity={0.85}
+                    onPress={() => {
+                      setSeciliPanelFiltresi(panel.id);
+                      setAktifSekme('gelenler');
+                    }}
+                  >
                     <View style={styles.kartUst}>
                       <Text style={styles.kalipRozet}>
                         {SAPKA_ETIKETLERI[panel.sapka_etiketi] ?? panel.sapka_etiketi} •{' '}
@@ -1161,12 +1275,15 @@ export default function App() {
                       </Text>
                       <TouchableOpacity
                         style={styles.paylasButon}
-                        onPress={() => panelKoduPaylas(panel)}
+                        onPress={(e) => {
+                          e.stopPropagation?.();
+                          panelKoduPaylas(panel);
+                        }}
                       >
                         <Text style={styles.paylasButonYazi}>Kodu Paylaş</Text>
                       </TouchableOpacity>
                     </View>
-                  </View>
+                  </TouchableOpacity>
                 ))}
               </>
             )}
@@ -1241,9 +1358,12 @@ export default function App() {
                     key={panel.id}
                     style={[
                       styles.filtreHap,
-                      (yeniPanelId || paneller[0]?.id) === panel.id && styles.aktifFiltreHap,
+                      seciliYeniPanelId === panel.id && styles.aktifFiltreHap,
                     ]}
-                    onPress={() => setYeniPanelId(panel.id)}
+                    onPress={() => {
+                      setFormHatasi('');
+                      setYeniPanelId(panel.id);
+                    }}
                   >
                     <Text style={styles.filtreYazi}>{panel.ad}</Text>
                   </TouchableOpacity>
@@ -1744,6 +1864,11 @@ const styles = StyleSheet.create({
     fontSize: 16,
     fontWeight: '700',
   },
+  kisiSatiri: {
+    color: '#94A3B8',
+    fontSize: 12,
+    fontWeight: '500',
+  },
   kartOzet: {
     color: '#CBD5E1',
     fontSize: 13,
@@ -1762,6 +1887,33 @@ const styles = StyleSheet.create({
   teyitButon: {
     backgroundColor: '#D97706',
   },
+  karsiOnayBekliyorKutu: {
+    backgroundColor: 'rgba(217, 119, 6, 0.14)',
+    borderWidth: 1,
+    borderColor: 'rgba(245, 158, 11, 0.4)',
+    paddingVertical: 10,
+    paddingHorizontal: 12,
+    borderRadius: 8,
+    alignItems: 'center',
+  },
+  karsiOnayBekliyorYazi: {
+    color: '#FBBF24',
+    fontSize: 13,
+    fontWeight: '700',
+  },
+  panelFiltreEtiketHap: {
+    paddingVertical: 6,
+    paddingHorizontal: 12,
+    borderRadius: 20,
+    backgroundColor: 'rgba(37, 99, 235, 0.2)',
+    borderWidth: 1,
+    borderColor: '#38BDF8',
+  },
+  panelFiltreEtiketYazi: {
+    color: '#38BDF8',
+    fontSize: 12,
+    fontWeight: '700',
+  },
   aksiyonButonYazi: {
     color: '#FFFFFF',
     fontSize: 13,
```
