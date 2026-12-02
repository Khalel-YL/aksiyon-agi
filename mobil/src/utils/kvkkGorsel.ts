import { Buffer } from 'buffer';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as jpeg from 'jpeg-js';
import { Image } from 'react-native';
import { SansurKutusu, SansurStili } from '../types';

export interface HazirlananGorsel {
  uri: string;
  base64: string;
  width: number;
  height: number;
}

export interface SansurluGorselSonucu {
  bytes: Uint8Array;
  base64: string;
  dosyaBoyutu: number;
}

function gorselBoyutunuAl(uri: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    Image.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      () => resolve(null)
    );
  });
}

/**
 * Görseli en fazla 1080px genişliğe indirir ve JPEG olarak yeniden üretir.
 * Bu işlem cihaz içi EXIF / GPS konum ve kamera meta verilerini otomatik olarak temizler.
 */
export async function gorselHazirlaVeExifTemizle(uri: string): Promise<HazirlananGorsel> {
  const boyut = await gorselBoyutunuAl(uri);
  const islemler: ImageManipulator.Action[] =
    !boyut || boyut.width > 1080 ? [{ resize: { width: 1080 } }] : [];

  const sonuc = await ImageManipulator.manipulateAsync(uri, islemler, {
    compress: 0.82,
    format: ImageManipulator.SaveFormat.JPEG,
    base64: true,
  });

  if (!sonuc.base64) {
    throw new Error('Görsel base64 verisi üretilemedi.');
  }

  return {
    uri: sonuc.uri,
    base64: sonuc.base64,
    width: sonuc.width,
    height: sonuc.height,
  };
}

function sinirla(deger: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, deger));
}

/**
 * Normalize (0..1) kutu koordinatlarına göre JPEG piksellerini cihaz içinde kalıcı olarak sansürler.
 * 'mozaik': ~18x18 piksel blok ortalamasıyla geri döndürülemez mozaik uygular.
 * 'siyah': Mat koyu (#111111) bant ile kapatır.
 */
export function kaliciSansurUygula(
  base64Jpeg: string,
  kutular: SansurKutusu[],
  stil: SansurStili
): SansurluGorselSonucu {
  const hamBuffer = Buffer.from(base64Jpeg, 'base64');

  if (!kutular || kutular.length === 0) {
    const bytes = new Uint8Array(hamBuffer);
    return {
      bytes,
      base64: base64Jpeg,
      dosyaBoyutu: bytes.byteLength,
    };
  }

  const cozulmus = jpeg.decode(hamBuffer, { useTArray: true });
  const { width, height, data } = cozulmus;
  const blokBoyutu = 18;

  for (const kutu of kutular) {
    const x0 = sinirla(Math.floor(kutu.x * width), 0, width - 1);
    const y0 = sinirla(Math.floor(kutu.y * height), 0, height - 1);
    const x1 = sinirla(Math.ceil((kutu.x + kutu.width) * width), x0 + 1, width);
    const y1 = sinirla(Math.ceil((kutu.y + kutu.height) * height), y0 + 1, height);

    if (stil === 'siyah') {
      for (let y = y0; y < y1; y += 1) {
        for (let x = x0; x < x1; x += 1) {
          const idx = (y * width + x) * 4;
          data[idx] = 17;
          data[idx + 1] = 17;
          data[idx + 2] = 17;
          data[idx + 3] = 255;
        }
      }
    } else {
      for (let by = y0; by < y1; by += blokBoyutu) {
        const bySon = Math.min(by + blokBoyutu, y1);
        for (let bx = x0; bx < x1; bx += blokBoyutu) {
          const bxSon = Math.min(bx + blokBoyutu, x1);
          let toplamR = 0;
          let toplamG = 0;
          let toplamB = 0;
          let adet = 0;

          for (let y = by; y < bySon; y += 1) {
            for (let x = bx; x < bxSon; x += 1) {
              const idx = (y * width + x) * 4;
              toplamR += data[idx];
              toplamG += data[idx + 1];
              toplamB += data[idx + 2];
              adet += 1;
            }
          }

          if (adet === 0) continue;
          const ortR = Math.round(toplamR / adet);
          const ortG = Math.round(toplamG / adet);
          const ortB = Math.round(toplamB / adet);

          for (let y = by; y < bySon; y += 1) {
            for (let x = bx; x < bxSon; x += 1) {
              const idx = (y * width + x) * 4;
              data[idx] = ortR;
              data[idx + 1] = ortG;
              data[idx + 2] = ortB;
              data[idx + 3] = 255;
            }
          }
        }
      }
    }
  }

  const kodlanmis = jpeg.encode({ data, width, height }, 84);
  const sonucBuffer = Buffer.from(kodlanmis.data);
  const bytes = new Uint8Array(sonucBuffer);

  return {
    bytes,
    base64: sonucBuffer.toString('base64'),
    dosyaBoyutu: bytes.byteLength,
  };
}

/** Kamera veya galeriden görsel seçer, 1080px'e indirip EXIF bilgisini otomatik temizler. */
export async function kameraVeyaGaleridenGorselSec(
  kaynak: 'kamera' | 'galeri'
): Promise<HazirlananGorsel | null> {
  if (kaynak === 'kamera') {
    const izin = await ImagePicker.requestCameraPermissionsAsync();
    if (izin.status !== 'granted') {
      throw new Error('Fotoğraf çekmek için kamera izni gereklidir.');
    }
    const sonuc = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.9,
      exif: false,
    });
    if (sonuc.canceled || !sonuc.assets?.[0]?.uri) return null;
    return gorselHazirlaVeExifTemizle(sonuc.assets[0].uri);
  }

  const izin = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (izin.status !== 'granted') {
    throw new Error('Görsel seçmek için galeri izni gereklidir.');
  }
  const sonuc = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.9,
    exif: false,
  });
  if (sonuc.canceled || !sonuc.assets?.[0]?.uri) return null;
  return gorselHazirlaVeExifTemizle(sonuc.assets[0].uri);
}
