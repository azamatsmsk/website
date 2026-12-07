import React, { useRef, useState, useEffect } from 'react';
import { BackHandler, ActivityIndicator, View, Text, TouchableOpacity, Linking, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

const SITE = 'https://tez-tez-jonde.com/app';
const HOST = 'https://tez-tez-jonde.com';
const BLUE = '#3a7ca5';

export default function App() {
  const ref = useRef(null);
  const [canBack, setCanBack] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const h = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canBack && ref.current) { ref.current.goBack(); return true; }
      return false;
    });
    return () => h.remove();
  }, [canBack]);

  // внешние ссылки (WhatsApp, телефон, карты) открываем системой, сайт — внутри
  const onShould = (req) => {
    const u = req.url;
    if (u.startsWith(HOST) || u.includes('supabase.co') || u.startsWith('about:')) return true;
    Linking.openURL(u).catch(() => {});
    return false;
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#002f34' }}>
        <StatusBar style="light" />
        {failed ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <Text style={{ fontSize: 18, marginBottom: 12, textAlign: 'center' }}>Нет соединения с интернетом</Text>
            <TouchableOpacity onPress={() => setFailed(false)} style={{ backgroundColor: BLUE, padding: 14, borderRadius: 10 }}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>Повторить</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <WebView
            ref={ref}
            source={{ uri: SITE }}
            onNavigationStateChange={(s) => setCanBack(s.canGoBack)}
            onShouldStartLoadWithRequest={onShould}
            onError={() => setFailed(true)}
            onHttpError={() => {}}
            startInLoadingState
            renderLoading={() => <ActivityIndicator color={BLUE} size="large" style={{ position: 'absolute', top: '50%', left: 0, right: 0 }} />}
            allowsBackForwardNavigationGestures
            pullToRefreshEnabled
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            setSupportMultipleWindows={false}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
