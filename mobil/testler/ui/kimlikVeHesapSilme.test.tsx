import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import { GirisEkrani } from '../../src/components/GirisEkrani';
import {
  SIFRE_SIFIRLAMA_REDIRECT_URL,
  authHatasiniTurkceyeCevir,
  epostaGecerliMi,
  hesabiTamamenSil,
  sifreSifirlamaEpostasiGonder,
} from '../../src/services/authServisi';
import { supabase } from '../../src/supabase';
import { temaVeStilGetir } from './testYardimcilari';

jest.mock('../../src/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      resetPasswordForEmail: jest.fn(),
    },
    functions: {
      invoke: jest.fn(),
    },
  },
}));

describe('Paket 24A — E-posta/Sifre Kimlik, Sifre Sifirlama ve Hesap Silme Testleri', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('epostaGecerliMi dogrulamasi gecerli ve gecersiz adresleri ayirir', () => {
    expect(epostaGecerliMi('ornek@firma.com')).toBe(true);
    expect(epostaGecerliMi('ad.soyad+test@alan.co')).toBe(true);
    expect(epostaGecerliMi('')).toBe(false);
    expect(epostaGecerliMi('+905551112233')).toBe(false);
    expect(epostaGecerliMi('eksik@alan')).toBe(false);
  });

  test('authHatasiniTurkceyeCevir Supabase Ingilizce hatalarini net Turkceye cevirir', () => {
    expect(authHatasiniTurkceyeCevir(new Error('Invalid login credentials'))).toMatch(
      /E-posta adresi veya şifre hatalı/i
    );
    expect(authHatasiniTurkceyeCevir(new Error('Email not confirmed'))).toMatch(
      /henüz doğrulanmamış/i
    );
    expect(
      authHatasiniTurkceyeCevir(new Error('Email rate limit exceeded'))
    ).toMatch(/Çok fazla istek/i);
    expect(
      authHatasiniTurkceyeCevir(new Error('User already registered'))
    ).toMatch(/zaten kayıtlı/i);
  });

  test('GirisEkrani Sifremi Unuttum formu e-posta gonderimini ve kota uyarisini gosterir', async () => {
    (supabase.auth.resetPasswordForEmail as jest.Mock)
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({
        error: new Error('over_email_send_rate_limit'),
      });

    const { tema, styles } = temaVeStilGetir('bireysel');
    const view = await render(
      <GirisEkrani
        girisModu="giris"
        setGirisModu={jest.fn()}
        adSoyad=""
        setAdSoyad={jest.fn()}
        eposta="kullanici@ornek.com"
        setEposta={jest.fn()}
        telefon=""
        setTelefon={jest.fn()}
        sifre="123456"
        setSifre={jest.fn()}
        yukleniyor={false}
        durumNotu=""
        tema={tema}
        styles={styles}
        onGirisYap={jest.fn()}
      />
    );

    expect(view.getByText('Tek Hesap = İki Dünya')).toBeTruthy();
    await fireEvent.press(view.getByTestId('sifremi-unuttum-buton'));

    const sifirlaInput = await waitFor(() =>
      view.getByTestId('sifre-sifirla-eposta-input')
    );
    expect(sifirlaInput.props.value).toBe('kullanici@ornek.com');

    await fireEvent.press(view.getByTestId('sifre-sifirla-gonder-buton'));
    await waitFor(() => {
      expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith(
        'kullanici@ornek.com',
        { redirectTo: SIFRE_SIFIRLAMA_REDIRECT_URL }
      );
      expect(
        view.getByText(/Şifre sıfırlama bağlantısı e-posta adresinize gönderildi/i)
      ).toBeTruthy();
    });

    await fireEvent.press(view.getByTestId('sifre-sifirla-gonder-buton'));
    await waitFor(() => {
      expect(view.getByText(/Çok fazla istek gönderildi/i)).toBeTruthy();
    });
  });

  test('GirisEkrani Hesap Olustur sekmesinde Ad Soyad, E-posta, istege bagli Telefon ve Sifre alanlarini gosterir', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const view = await render(
      <GirisEkrani
        girisModu="kayit"
        setGirisModu={jest.fn()}
        adSoyad=""
        setAdSoyad={jest.fn()}
        eposta=""
        setEposta={jest.fn()}
        telefon=""
        setTelefon={jest.fn()}
        sifre=""
        setSifre={jest.fn()}
        yukleniyor={false}
        durumNotu=""
        tema={tema}
        styles={styles}
        onGirisYap={jest.fn()}
      />
    );

    expect(view.getByText('Ad Soyad')).toBeTruthy();
    expect(view.getByText('E-posta Adresi')).toBeTruthy();
    expect(view.getByText('Telefon Numarası (İsteğe Bağlı)')).toBeTruthy();
    expect(view.getByText('Şifre (en az 6 karakter)')).toBeTruthy();
    expect(view.queryByTestId('sifremi-unuttum-buton')).toBeNull();
  });

  test('hesabiTamamenSil hesap-sil Edge Function cagirir ve 404 hatasinda net uyarir', async () => {
    (supabase.functions.invoke as jest.Mock).mockResolvedValueOnce({
      data: { ok: true, silinen_kullanici_id: 'kul-1' },
      error: null,
    });

    const sonuc = await hesabiTamamenSil('SİL');
    expect(sonuc).toBe(true);
    expect(supabase.functions.invoke).toHaveBeenCalledWith('hesap-sil', {
      body: { onayMetni: 'SİL' },
    });

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    (supabase.functions.invoke as jest.Mock).mockResolvedValueOnce({
      data: null,
      error: { message: 'Not Found', context: { status: 404 } },
    });

    await expect(hesabiTamamenSil('SİL')).rejects.toThrow(
      /Hesap silme servisine ulaşılamadı \(404\)/i
    );
    warnSpy.mockRestore();
  });

  test('sifreSifirlamaEpostasiGonder gecersiz e-postada cagri yapmadan hata verir', async () => {
    await expect(sifreSifirlamaEpostasiGonder('gecersiz')).rejects.toThrow(
      /geçerli bir e-posta adresi/i
    );
    expect(supabase.auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });
});
