import { Ionicons } from '@expo/vector-icons';
import React, { Component, ErrorInfo, ReactNode } from 'react';
import {
  Appearance,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { logKaydet } from '../services/logServisi';

interface HataSiniriProps {
  children: ReactNode;
}

interface HataSiniriState {
  hataliMi: boolean;
  denemeSayaci: number;
  hataMesaji?: string;
}

/**
 * Uygulama kökünü saran global React ErrorBoundary bileşeni.
 * Beklenmeyen çalışma zamanı hatalarında beyaz ekran yerine sakin bir toparlanma ekranı gösterir.
 */
export class HataSiniri extends Component<HataSiniriProps, HataSiniriState> {
  state: HataSiniriState = {
    hataliMi: false,
    denemeSayaci: 0,
    hataMesaji: undefined,
  };

  static getDerivedStateFromError(error: Error): Partial<HataSiniriState> {
    const ad = error?.name ? `${error.name}: ` : '';
    const mesaj = error?.message ?? String(error ?? '');
    return {
      hataliMi: true,
      hataMesaji: `${ad}${mesaj}`.trim().slice(0, 140) || undefined,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    logKaydet('error', 'HataSiniri', error?.message || 'Beklenmeyen React çalışma zamanı hatası', {
      ad: error?.name,
      componentStack: errorInfo?.componentStack?.slice(0, 600),
    });
    if (__DEV__) {
      console.error('[HataSiniri] Yakalanan çalışma zamanı hatası:', error, errorInfo);
    }
  }

  private yenidenDene = (): void => {
    this.setState((onceki) => ({
      hataliMi: false,
      denemeSayaci: onceki.denemeSayaci + 1,
      hataMesaji: undefined,
    }));
  };

  render(): ReactNode {
    if (!this.state.hataliMi) {
      return (
        <React.Fragment key={this.state.denemeSayaci}>
          {this.props.children}
        </React.Fragment>
      );
    }

    const koyuMu = Appearance.getColorScheme() === 'dark';
    const zeminRenk = koyuMu ? '#060709' : '#FFFFFF';
    const kartRenk = koyuMu ? '#111318' : '#F7F8FA';
    const sinirRenk = koyuMu ? '#23262F' : '#E5E7EB';
    const metinRenk = koyuMu ? '#F9FAFB' : '#111318';
    const altMetinRenk = koyuMu ? '#9CA3AF' : '#6B7280';
    const butonArkaPlan = koyuMu ? '#FFFFFF' : '#111318';
    const butonYaziRenk = koyuMu ? '#111318' : '#FFFFFF';
    const ikonKapsulRenk = koyuMu ? '#1B1E26' : '#ECEEF2';

    return (
      <SafeAreaView style={[stiller.kapsayici, { backgroundColor: zeminRenk }]}>
        <View
          style={[
            stiller.kart,
            {
              backgroundColor: kartRenk,
              borderColor: sinirRenk,
            },
          ]}
        >
          <View style={[stiller.ikonKapsul, { backgroundColor: ikonKapsulRenk }]}>
            <Ionicons name="shield-outline" size={28} color={metinRenk} />
          </View>

          <Text style={[stiller.baslik, { color: metinRenk }]}>
            Beklenmedik bir durum oluştu
          </Text>

          <Text style={[stiller.aciklama, { color: altMetinRenk }]}>
            Uygulama geçici bir sorunla karşılaştı. Verileriniz güvende; aşağıdaki
            butonla ekranı güvenle sıfırlayabilirsiniz.
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={this.yenidenDene}
            style={[stiller.buton, { backgroundColor: butonArkaPlan }]}
          >
            <Ionicons name="refresh-outline" size={18} color={butonYaziRenk} />
            <Text style={[stiller.butonYazi, { color: butonYaziRenk }]}>
              Yeniden Dene
            </Text>
          </TouchableOpacity>

          {this.state.hataMesaji ? (
            <Text
              numberOfLines={2}
              style={{
                marginTop: 10,
                fontSize: 11,
                opacity: 0.55,
                textAlign: 'center',
                color: altMetinRenk,
              }}
            >
              {this.state.hataMesaji}
            </Text>
          ) : null}
        </View>
      </SafeAreaView>
    );
  }
}

const stiller = StyleSheet.create({
  kapsayici: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  kart: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: 'center',
  },
  ikonKapsul: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  baslik: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  aciklama: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 22,
  },
  buton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 999,
    minWidth: 180,
  },
  butonYazi: {
    fontSize: 14.5,
    fontWeight: '700',
  },
});
