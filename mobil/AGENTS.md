# Mobil Uygulama Kuralları (`mobil/AGENTS.md`)

Bu dizin bir Expo / React Native (TypeScript) mobil uygulamasıdır. Mobil öncelikli kalıplara, performansa ve platformlar arası uyumluluğa öncelik ver.

## 1. Dil, Bağlam ve Mimari Kurallar
- **Dil ve Planlama:** Kullanıcıyla her zaman açık ve doğal **Türkçe** ile iletişim kur. Çok dosyalı değişikliklerden önce kısa bir plan paylaş.
- **Token Dostu Bağlam:** Yeni sohbet başında önce `../ortak/PROJE_DURUMU.md` dosyasını oku, ardından yalnızca görevle ilgili `mobil/src/` dosyalarını aç. Yeni özellik, modül veya Supabase RPC eklendiğinde `../ortak/PROJE_DURUMU.md` dosyasını kısaca güncelle.
- **Mimari Sınır (Expo Router Yok):** Bu proje `mobil/index.ts` -> `mobil/App.tsx` + `mobil/src/` bileşen mimarisini kullanır. **Expo Router veya `src/app/` ekleme.**

## 2. Expo SDK Kuralları ve Komutlar
Expo API'lerine dokunmadan önce `package.json` içindeki `expo` ana sürümünü kontrol et; ezberden eski API kullanma (`https://docs.expo.dev/llms.txt`).

```bash
npx expo install <paket>    # Paket kurarken her zaman SDK uyumlu sürüm için bunu kullan
npx expo start              # Geliştirme sunucusu
npx tsc --noEmit            # TypeScript tip kontrolü (her görev sonunda 0 hata zorunlu)
npx expo-doctor             # Bağımlılık ve yapılandırma kontrolü
```

- `ios/` ve `android/` klasörlerini elle oluşturma veya düzenleme (`app.json` üzerinden yönetilir).

## 3. Hafif `SON_DEGISIKLIK.md` ve Otomatik Git Yedekleme
Her hatasız kod değişikliğinden sonra (`npx tsc --noEmit` **0 hata** ile geçince):
1. `.env` ve `mobil/.env` dosyalarının asla okunmadığını, değiştirilmediğini ve sahnelenmediğini `git status` ile doğrula.
2. Commit atmadan **önce** kök dizindeki `../SON_DEGISIKLIK.md` dosyasının üzerine yazarak yalnızca **Tarih ve Özet** (4-5 kısa Türkçe madde), **Doğrulama** ve **Değişen Dosyalar** bölümlerini kaydet (uzun diff çıktısı ekleme).
3. Kök dizinden `git add .`, `git commit -m "<kısa Türkçe özet>"` ve `git push origin main` komutlarını çalıştır.
