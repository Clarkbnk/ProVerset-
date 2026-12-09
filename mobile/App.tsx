import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  BackHandler,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Clipboard from 'expo-clipboard';
import * as Speech from 'expo-speech';
import { File, Paths } from 'expo-file-system';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';
import Constants from 'expo-constants';
import WebHost from './modules/web-host';
import { buildBridgeScript } from './src/bridge';

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 200, fade: true });

/** Site public : liens partagés et pages ouvertes hors de l'application. */
const PUBLIC_ORIGIN = 'https://pro-versets-plus-chi.vercel.app';
/** Backend auto-hébergé (docker sur 194.163.139.39, voir backend/deploy). */
const API_ENDPOINT = 'https://jyo.mars-hitech.com/pv-api/';
/** Port fixe : l'origine http://127.0.0.1:<port> porte le localStorage de l'application web. */
const PREFERRED_PORT = 51830;
/** Fond du splash web (bord du dégradé), pour une transition sans saut. */
// react-native-webview déclare WebView<P = undefined> : avec TypeScript 6, Props & undefined vaut never.
type NativeWebView = WebView<Record<never, never>>;

const SPLASH_COLOR = '#071d42';
/** theme-color de l'application web, utilisé derrière les barres système d'Android. */
const THEME_COLOR = '#071735';

const storageFile = () => new File(Paths.document, 'pv-local-storage.json');

async function readStorageBackup(): Promise<Record<string, string> | null> {
  try {
    const file = storageFile();
    if (!file.exists) return null;
    const data = JSON.parse(await file.text());
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

/** proversets://lien/abc ou https://…/#/lien/abc → #/lien/abc */
function hashFromLink(url: string | null | undefined): string | null {
  if (!url) return null;
  const scheme = url.match(/^proversets:\/\/\/?(.*)$/i);
  if (scheme) return scheme[1] ? '#/' + scheme[1].replace(/^#?\/?/, '') : null;
  if (url.startsWith(PUBLIC_ORIGIN)) {
    const hash = url.indexOf('#');
    return hash >= 0 ? url.slice(hash) : null;
  }
  return null;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Host />
    </SafeAreaProvider>
  );
}

type Boot = { port: number; storageBackup: Record<string, string> | null; initialHash: string };

function Host() {
  const [boot, setBoot] = useState<Boot | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const start = useCallback(async () => {
    setFailure(null);
    try {
      const [port, storageBackup, initialUrl] = await Promise.all([
        WebHost.start(PREFERRED_PORT),
        readStorageBackup(),
        Linking.getInitialURL().catch(() => null),
      ]);
      setBoot({ port, storageBackup, initialHash: hashFromLink(initialUrl) ?? '' });
    } catch (error) {
      SplashScreen.hideAsync().catch(() => {});
      setFailure(error instanceof Error ? error.message : String(error));
    }
  }, []);

  useEffect(() => { start(); }, [start]);

  if (failure) {
    return (
      <View style={[styles.fill, styles.failure]}>
        <Text style={styles.failureTitle}>L’ouverture n’a pas abouti.</Text>
        <Text style={styles.failureText}>{failure}</Text>
        <Pressable style={styles.failureButton} onPress={start}>
          <Text style={styles.failureButtonText}>Réessayer</Text>
        </Pressable>
      </View>
    );
  }
  if (!boot) return <View style={styles.fill} />;
  return <AppWebView {...boot} />;
}

function AppWebView({ port, storageBackup, initialHash }: Boot) {
  const webRef = useRef<NativeWebView>(null);
  const insets = useSafeAreaInsets();
  const [webKey, setWebKey] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const splashHidden = useRef(false);
  const origin = `http://127.0.0.1:${port}`;

  const bridgeScript = useMemo(() => buildBridgeScript({
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    publicOrigin: PUBLIC_ORIGIN,
    apiEndpoint: API_ENDPOINT,
    appVersion: Constants.expoConfig?.version ?? '',
    storageBackup,
    nativeSpeechSynthesis: Platform.OS === 'android',
  }), [storageBackup]);

  const source = useMemo(() => ({ uri: `${origin}/${initialHash}` }), [origin, initialHash]);

  // ---------- Échanges avec la page ----------
  const inject = useCallback((code: string) => {
    webRef.current?.injectJavaScript(`try{${code}}catch(e){}true;`);
  }, []);
  const emit = useCallback((channel: string, data: unknown) => {
    inject(`window.__pvNative&&window.__pvNative.emit(${JSON.stringify(channel)},${JSON.stringify(data ?? null)});`);
  }, [inject]);
  const reply = useCallback((id: number, ok: boolean, value?: unknown) => {
    inject(`window.__pvNative&&window.__pvNative.resolve(${id},${ok},${JSON.stringify(value ?? null)});`);
  }, [inject]);

  /** Une adresse du serveur local devient l'adresse publique équivalente. */
  const toPublic = useCallback((value: string) => value.split(origin).join(PUBLIC_ORIGIN), [origin]);
  const openExternal = useCallback((url: string) => {
    Linking.openURL(toPublic(url)).catch(() => {});
  }, [toPublic]);

  const hideSplash = useCallback(() => {
    if (splashHidden.current) return;
    splashHidden.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  useEffect(() => {
    const timer = setTimeout(hideSplash, 8000);
    return () => clearTimeout(timer);
  }, [hideSplash]);

  // ---------- Reconnaissance vocale native → API Web Speech de la page ----------
  useEffect(() => {
    const kinds = ['start', 'end', 'result', 'error', 'nomatch', 'audiostart', 'audioend', 'speechstart', 'speechend'] as const;
    const subscriptions = kinds.map((kind) =>
      ExpoSpeechRecognitionModule.addListener(kind, (data: unknown) => {
        emit('sr', { kind, data });
        if (kind === 'end' && Platform.OS === 'ios') {
          // Rend la session audio aux sons du jeu (catégorie « ambient » de Safari).
          try { ExpoSpeechRecognitionModule.setCategoryIOS({ category: 'ambient', categoryOptions: ['mixWithOthers'], mode: 'default' }); } catch {}
        }
      }));
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, [emit]);

  const startRecognition = useCallback(async (options: { lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number }) => {
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        emit('sr', { kind: 'error', data: { error: 'not-allowed', message: 'Micro ou reconnaissance vocale refusés.' } });
        emit('sr', { kind: 'end' });
        return;
      }
      ExpoSpeechRecognitionModule.start({
        lang: options.lang,
        continuous: options.continuous,
        interimResults: options.interimResults,
        maxAlternatives: options.maxAlternatives,
        addsPunctuation: false,
        iosCategory: { category: 'playAndRecord', categoryOptions: ['defaultToSpeaker', 'allowBluetooth', 'mixWithOthers'], mode: 'default' },
      });
    } catch (error) {
      emit('sr', { kind: 'error', data: { error: 'audio-capture', message: String(error) } });
      emit('sr', { kind: 'end' });
    }
  }, [emit]);

  const onMessage = useCallback(async (event: WebViewMessageEvent) => {
    let message: { type: string; id?: number; payload?: any };
    try { message = JSON.parse(event.nativeEvent.data); } catch { return; }
    const { type, id, payload } = message;
    const answer = (ok: boolean, value?: unknown) => { if (id !== undefined) reply(id, ok, value); };

    switch (type) {
      case 'storage':
        storageFile().write(JSON.stringify(payload ?? {})).catch(() => {});
        break;
      case 'share': {
        const url = payload?.url ? toPublic(String(payload.url)) : undefined;
        const text = payload?.text ? toPublic(String(payload.text)) : '';
        try {
          const title = payload?.title ? String(payload.title) : undefined;
          const result = await Share.share(
            Platform.OS === 'ios' && url
              ? { url, message: text || undefined, title }
              : { message: [text, url].filter(Boolean).join('\n'), title },
            { dialogTitle: title },
          );
          if (result.action === Share.dismissedAction) answer(false, { name: 'AbortError', message: 'Partage annulé.' });
          else answer(true);
        } catch (error) {
          answer(false, { name: 'AbortError', message: String(error) });
        }
        break;
      }
      case 'clipboard:write':
        await Clipboard.setStringAsync(toPublic(String(payload ?? '')));
        answer(true);
        break;
      case 'clipboard:read':
        answer(true, await Clipboard.getStringAsync());
        break;
      case 'sr:start':
        startRecognition(payload);
        break;
      case 'sr:stop':
        ExpoSpeechRecognitionModule.stop();
        break;
      case 'sr:abort':
        ExpoSpeechRecognitionModule.abort();
        break;
      case 'tts:voices':
        Speech.getAvailableVoicesAsync()
          .then((voices) => emit('tts:voices', voices.map(({ identifier, name, language }) => ({ identifier, name, language }))))
          .catch(() => emit('tts:voices', []));
        break;
      case 'tts:speak': {
        const utterance = payload.id;
        const send = (kind: string) => emit('tts', { id: utterance, kind });
        Speech.speak(String(payload.text ?? ''), {
          language: payload.language,
          voice: payload.voice,
          rate: payload.rate,
          pitch: payload.pitch,
          volume: payload.volume,
          onStart: () => send('start'),
          onDone: () => send('end'),
          onStopped: () => send('stopped'),
          onError: () => send('error'),
        });
        break;
      }
      case 'tts:stop':
        Speech.stop().catch(() => {});
        break;
      case 'exit':
        BackHandler.exitApp();
        break;
    }
  }, [emit, reply, startRecognition, toPublic]);

  // ---------- Navigation ----------
  const onShouldStartLoadWithRequest = useCallback((request: ShouldStartLoadRequest) => {
    const { url } = request;
    if (url.startsWith(origin) || url.startsWith('about:') || url.startsWith('data:') || url.startsWith('blob:')) return true;
    if (request.isTopFrame === false) return true; // iframes : comportement du navigateur.
    openExternal(url);
    return false;
  }, [origin, openExternal]);

  // Bouton retour d'Android : la page décide (fermer une feuille, revenir, ou quitter).
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      inject('window.__pvNative&&window.__pvNative.back();');
      return true;
    });
    return () => subscription.remove();
  }, [inject]);

  // Liens entrants pendant que l'application tourne.
  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url }) => {
      const hash = hashFromLink(url);
      if (hash) inject(`location.hash=${JSON.stringify(hash)};`);
    });
    return () => subscription.remove();
  }, [inject]);

  // iOS ferme les sockets d'écoute d'une application suspendue : on relance le serveur au retour.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !WebHost.isRunning()) WebHost.start(port).catch(() => {});
    });
    return () => subscription.remove();
  }, [port]);

  // Android affiche l'application sous les barres système : le clavier est compensé ici.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (event) => setKeyboardHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const recover = useCallback(() => {
    WebHost.start(port).catch(() => {}).finally(() => setTimeout(() => webRef.current?.reload(), 250));
  }, [port]);

  // iOS : la page s'étend sous la barre d'état et l'encoche, le CSS gère env(safe-area-inset-*) comme dans Safari.
  // Android : la page occupe la zone sûre, sur la couleur du thème, comme l'application installée depuis Chrome.
  const frame = Platform.OS === 'android'
    ? {
        backgroundColor: THEME_COLOR,
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
        paddingBottom: keyboardHeight > 0 ? keyboardHeight : insets.bottom,
      }
    : null;

  return (
    <View style={[styles.fill, frame]}>
      <WebView<Record<never, never>>
        key={webKey}
        ref={webRef}
        source={source}
        style={styles.web}
        containerStyle={styles.web}
        originWhitelist={['*']}
        injectedJavaScriptBeforeContentLoaded={bridgeScript}
        onMessage={onMessage}
        onLoadEnd={hideSplash}
        onError={recover}
        onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
        onOpenWindow={(event) => openExternal(event.nativeEvent.targetUrl)}
        onContentProcessDidTerminate={() => webRef.current?.reload()}
        onRenderProcessGone={() => setWebKey((key) => key + 1)}
        applicationNameForUserAgent={`ProVersetsApp/${Constants.expoConfig?.version ?? ''}`}
        javaScriptEnabled
        domStorageEnabled
        cacheEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grant"
        allowsBackForwardNavigationGestures={false}
        allowsLinkPreview={false}
        keyboardDisplayRequiresUserAction={false}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        bounces={false}
        overScrollMode="never"
        textZoom={100}
        setSupportMultipleWindows
        allowFileAccess={false}
        webviewDebuggingEnabled={__DEV__}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: SPLASH_COLOR },
  web: { flex: 1, backgroundColor: SPLASH_COLOR },
  failure: { alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  failureTitle: { color: '#ffffff', fontSize: 20, fontWeight: '700', textAlign: 'center' },
  failureText: { color: '#b9cde8', fontSize: 14, textAlign: 'center' },
  failureButton: { marginTop: 12, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 999, borderWidth: 1, borderColor: '#74a9dc' },
  failureButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
