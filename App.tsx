import React, { useState } from 'react';
import { StatusBar } from 'react-native';
import { ErrorBoundary } from 'react-error-boundary';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { AnimatedSplash } from './src/components/AnimatedSplash';
import { ErrorFallback } from './src/components/ErrorFallback';
import { useOfflineSync } from './src/hooks';
import { RootNavigator } from './src/navigation/RootNavigator';
import { store, useAppSelector } from './src/redux/store';
import { ThemeProvider, useTheme } from './src/theme';

function Root() {
  const p = useTheme();
  useOfflineSync();
  // The splash stays until cached breeds are in the store, so the first real
  // frame is the populated list, not an empty spinner.
  const hydrated = useAppSelector(s => s.sync.hydrated);
  const [splashDone, setSplashDone] = useState(false);
  return (
    <>
      <StatusBar barStyle={p.scheme === 'dark' ? 'light-content' : 'dark-content'} />
      <RootNavigator />
      {splashDone ? null : <AnimatedSplash ready={hydrated} onDone={() => setSplashDone(true)} />}
    </>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ErrorBoundary FallbackComponent={ErrorFallback}>
            <Root />
          </ErrorBoundary>
        </ThemeProvider>
      </SafeAreaProvider>
    </Provider>
  );
}
