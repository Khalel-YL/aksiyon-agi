// Jest + React Native Testing Library hafif native mock'ları (Paket 21A+)
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('react-native/Libraries/Components/Touchable/TouchableOpacity', () => {
  const React = require('react');
  const { View } = require('react-native');
  const TouchableOpacityMock = React.forwardRef(
    ({ onPress, onLongPress, disabled, children, ...rest }: any, ref: any) =>
      React.createElement(
        View,
        {
          ...rest,
          ref,
          accessible: true,
          accessibilityState: { ...(rest.accessibilityState || {}), disabled: Boolean(disabled) },
          onPress: disabled ? undefined : onPress,
          onLongPress: disabled ? undefined : onLongPress,
        },
        children
      )
  );
  return { __esModule: true, default: TouchableOpacityMock };
});
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  clear: jest.fn(async () => undefined),
}));

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('expo-linking', () => ({
  createURL: jest.fn((path: string) => `aksiyonagi://${path}`),
  parse: jest.fn(() => ({ queryParams: {}, path: '' })),
  canOpenURL: jest.fn(async () => true),
  openURL: jest.fn(async () => true),
  getInitialURL: jest.fn(async () => null),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
}));

jest.mock('expo-blur', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    BlurView: (props: any) => React.createElement(View, props, props.children),
  };
});

jest.mock('expo-linear-gradient', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    LinearGradient: (props: any) => React.createElement(View, props, props.children),
  };
});

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const mockComp = (name: string) => (props: any) =>
    React.createElement(View, { ...props, accessibilityLabel: props.accessibilityLabel ?? name }, props.children);
  return {
    __esModule: true,
    default: mockComp('Svg'),
    Svg: mockComp('Svg'),
    Circle: mockComp('Circle'),
    Ellipse: mockComp('Ellipse'),
    G: mockComp('G'),
    Path: mockComp('Path'),
    Rect: mockComp('Rect'),
    Defs: mockComp('Defs'),
    ClipPath: mockComp('ClipPath'),
    LinearGradient: mockComp('LinearGradient'),
    RadialGradient: mockComp('RadialGradient'),
    Stop: mockComp('Stop'),
  };
});

jest.mock('react-native-qrcode-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  return (props: any) => React.createElement(View, props);
});

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    Ionicons: (props: any) => React.createElement(Text, null, props.name || 'icon'),
  };
});

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(async () => true),
  getStringAsync: jest.fn(async () => ''),
}));

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
}));

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[test]' })),
  setNotificationChannelAsync: jest.fn(async () => undefined),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));

const mockExpoContacts = {
  Fields: {
    Name: 'name',
    PhoneNumbers: 'phoneNumbers',
  },
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getContactsAsync: jest.fn(async () => ({
    data: [
      {
        id: 'c-1',
        name: 'Ahmet Yılmaz',
        phoneNumbers: [{ number: '0532 111 22 33' }],
      },
      {
        id: 'c-2',
        name: 'Zeynep Kaya',
        phoneNumbers: [{ number: '+90 533 444 55 66' }],
      },
    ],
  })),
};

jest.mock('expo-contacts', () => mockExpoContacts);
jest.mock('expo-contacts/legacy', () => mockExpoContacts);

jest.mock('../../src/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(async () => ({ data: { session: null }, error: null })),
      onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: jest.fn() } } })),
    },
    channel: jest.fn(() => ({
      on: jest.fn().mockReturnThis(),
      subscribe: jest.fn().mockReturnThis(),
    })),
    removeChannel: jest.fn(async () => 'ok'),
    rpc: jest.fn(async () => ({ data: null, error: null })),
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      or: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      single: jest.fn(async () => ({ data: null, error: null })),
    })),
    storage: {
      from: jest.fn(() => ({
        createSignedUrl: jest.fn(async () => ({ data: { signedUrl: 'https://example.com/img.jpg' }, error: null })),
      })),
    },
  },
}));
