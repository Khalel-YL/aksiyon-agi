import { supabase } from '../supabase';
import { telefonToDevEmail } from '../utils/helpers';

export type AuthModu = 'eposta' | 'sms_otp';

export const AKTIF_AUTH_MODU: AuthModu =
  process.env.EXPO_PUBLIC_AUTH_MODU === 'sms_otp' ? 'sms_otp' : 'eposta';

export const SIFRE_SIFIRLAMA_REDIRECT_URL =
  'https://khalel-yl.github.io/aksiyon-agi-web/sifre-sifirla/';

const EPOSTA_DESENI = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function epostaGecerliMi(eposta: string): boolean {
  const temiz = (eposta ?? '').trim();
  if (!temiz || temiz.length > 254) return false;
  return EPOSTA_DESENI.test(temiz);
}

function hataMetniCikar(hata: unknown): string {
  if (!hata) return '';
  if (typeof hata === 'string') return hata;
  if (hata instanceof Error) return hata.message;
  if (typeof hata === 'object') {
    const obj = hata as Record<string, unknown>;
    if (typeof obj.hata === 'string') return obj.hata;
    if (typeof obj.message === 'string') return obj.message;
    if (typeof obj.error_description === 'string') return obj.error_description;
    if (typeof obj.error === 'string') return obj.error;
  }
  return String(hata);
}

export function authHatasiniTurkceyeCevir(
  hata: unknown,
  varsayilan = 'İşlem tamamlanamadı. Lütfen tekrar deneyin.'
): string {
  const ham = hataMetniCikar(hata).trim();
  if (!ham) return varsayilan;

  const kucuk = ham.toLowerCase();

  if (
    kucuk.includes('invalid login credentials') ||
    kucuk.includes('invalid_credentials')
  ) {
    return 'E-posta adresi veya şifre hatalı. Yeni kullanıcıysanız "Hesap Oluştur" sekmesine geçin.';
  }
  if (kucuk.includes('email not confirmed')) {
    return 'E-posta adresiniz henüz doğrulanmamış. Gelen kutunuzdaki onay bağlantısına dokunun.';
  }
  if (
    kucuk.includes('rate limit') ||
    kucuk.includes('over_email_send_rate_limit') ||
    kucuk.includes('too many requests') ||
    kucuk.includes('security purposes, you can only request this after')
  ) {
    return 'Çok fazla istek gönderildi. Lütfen birkaç dakika bekleyip tekrar deneyin.';
  }
  if (
    kucuk.includes('user already registered') ||
    kucuk.includes('already registered') ||
    kucuk.includes('already exists') ||
    kucuk.includes('email_exists')
  ) {
    return 'Bu e-posta adresi zaten kayıtlı. "Giriş Yap" sekmesinden devam edin.';
  }
  if (
    kucuk.includes('password should be at least') ||
    kucuk.includes('weak_password')
  ) {
    return 'Şifreniz en az 6 karakter olmalıdır.';
  }
  if (
    kucuk.includes('invalid email') ||
    kucuk.includes('unable to validate email address')
  ) {
    return 'Lütfen geçerli bir e-posta adresi girin.';
  }
  if (kucuk.includes('signup is disabled') || kucuk.includes('signups not allowed')) {
    return 'Yeni hesap kaydı şu an geçici olarak kapalı.';
  }
  if (kucuk.includes('kullanicilar_telefon_e164_key')) {
    return 'Bu telefon numarası başka bir hesapta kayıtlı görünüyor.';
  }
  if (
    kucuk.includes('network request failed') ||
    kucuk.includes('failed to fetch') ||
    kucuk.includes('failed to send a request to the edge function')
  ) {
    return 'Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.';
  }
  if (kucuk.includes('non-2xx status code') || kucuk.includes('404')) {
    return 'Sunucu işlemi tamamlanamadı (servis bulunamadı veya yetkilendirme hatası).';
  }

  return ham;
}

export async function epostaIleGirisYap(eposta: string, sifre: string) {
  const temizGirdi = (eposta ?? '').trim();
  const temizSifre = (sifre ?? '').trim();

  if (!temizGirdi) {
    throw new Error('Lütfen e-posta adresinizi girin.');
  }
  if (temizSifre.length < 6) {
    throw new Error('Şifre en az 6 karakter olmalıdır.');
  }

  let hedefEposta = temizGirdi.toLowerCase();
  if (!epostaGecerliMi(temizGirdi)) {
    const rakamlar = temizGirdi.replace(/\D/g, '');
    if (__DEV__ && !temizGirdi.includes('@') && rakamlar.length >= 10) {
      hedefEposta = telefonToDevEmail(temizGirdi);
    } else {
      throw new Error('Lütfen geçerli bir e-posta adresi girin.');
    }
  }

  const { data: girisData, error: girisHata } =
    await supabase.auth.signInWithPassword({
      email: hedefEposta,
      password: sifre,
    });

  if (girisHata) {
    throw new Error(authHatasiniTurkceyeCevir(girisHata));
  }

  if (!girisData.user) {
    throw new Error('Kullanıcı oturumu alınamadı.');
  }

  return { user: girisData.user, onayBekliyor: false };
}

export async function epostaIleKayitOl(eposta: string, sifre: string) {
  const temizEposta = (eposta ?? '').trim().toLowerCase();
  const temizSifre = (sifre ?? '').trim();

  if (!epostaGecerliMi(temizEposta)) {
    throw new Error('Lütfen geçerli bir e-posta adresi girin.');
  }
  if (temizSifre.length < 6) {
    throw new Error('Şifre en az 6 karakter olmalıdır.');
  }

  const { data: kayitData, error: kayitHata } = await supabase.auth.signUp({
    email: temizEposta,
    password: sifre,
  });

  if (kayitHata) {
    throw new Error(authHatasiniTurkceyeCevir(kayitHata));
  }

  if (!kayitData.session || !kayitData.user) {
    return { user: kayitData.user ?? null, onayBekliyor: true };
  }

  return { user: kayitData.user, onayBekliyor: false };
}

export async function sifreSifirlamaEpostasiGonder(
  eposta: string
): Promise<string> {
  const temizEposta = (eposta ?? '').trim().toLowerCase();
  if (!epostaGecerliMi(temizEposta)) {
    throw new Error('Lütfen geçerli bir e-posta adresi girin.');
  }

  const { error } = await supabase.auth.resetPasswordForEmail(temizEposta, {
    redirectTo: SIFRE_SIFIRLAMA_REDIRECT_URL,
  });

  if (error) {
    throw new Error(
      authHatasiniTurkceyeCevir(
        error,
        'Şifre sıfırlama e-postası gönderilemedi.'
      )
    );
  }

  return 'Şifre sıfırlama bağlantısı e-posta adresinize gönderildi. Gelen kutunuzu ve gereksiz klasörünü kontrol edin.';
}

export async function hesabiTamamenSil(onayMetni: string): Promise<boolean> {
  const temiz = (onayMetni ?? '').trim().toLocaleUpperCase('tr-TR');
  if (temiz !== 'SİL' && temiz !== 'SIL') {
    throw new Error('Hesap silme onayı için SİL yazmalısınız.');
  }

  const { data, error } = await supabase.functions.invoke('hesap-sil', {
    body: { onayMetni: temiz },
  });

  if (error) {
    console.warn('[authServisi] hesap-sil hatası:', error);
    let sunucuMesaji: string | null = null;
    const context = (error as { context?: { json?: () => Promise<unknown>; status?: number } }).context;
    if (context && typeof context.json === 'function') {
      try {
        const govde = (await context.json()) as { hata?: string } | null;
        if (govde?.hata) sunucuMesaji = govde.hata;
      } catch {
        // Yanıt JSON değilse standart hata çevirisine düş
      }
    }
    if (context?.status === 404) {
      throw new Error(
        'Hesap silme servisine ulaşılamadı (404). Lütfen daha sonra tekrar deneyin.'
      );
    }
    throw new Error(
      authHatasiniTurkceyeCevir(
        sunucuMesaji ?? error,
        'Hesap silme işlemi şu an tamamlanamadı. Bağlantınızı kontrol edip tekrar deneyin.'
      )
    );
  }

  const sonuc = data as { ok?: boolean; hata?: string } | null;
  if (sonuc && sonuc.ok === false) {
    throw new Error(
      authHatasiniTurkceyeCevir(
        sonuc.hata,
        'Hesap silme işlemi tamamlanamadı.'
      )
    );
  }

  return true;
}

export async function smsOtpKoduGonder(telefonE164: string): Promise<never> {
  void telefonE164;
  throw new Error(
    'SMS doğrulama servisi henüz aktif değil. Şu an e-posta ve şifre ile devam edebilirsiniz.'
  );
}

export async function smsOtpDogrula(
  telefonE164: string,
  kod: string
): Promise<never> {
  void telefonE164;
  void kod;
  throw new Error(
    'SMS doğrulama servisi henüz aktif değil. Şu an e-posta ve şifre ile devam edebilirsiniz.'
  );
}
