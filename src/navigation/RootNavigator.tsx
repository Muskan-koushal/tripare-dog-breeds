import { DarkTheme, DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { ErrorFallback } from '../components/ErrorFallback';
import { BreedDetailsScreen } from '../screens/BreedDetailsScreen';
import { BreedListScreen } from '../screens/BreedListScreen';
import { FiltersScreen } from '../screens/FiltersScreen';
import { useTheme } from '../theme';
import type { RootStackParamList, ScreenProps } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

// Each major feature gets its own boundary so one crash doesn't blank the app.
function ListWithBoundary(props: ScreenProps<'BreedList'>) {
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <BreedListScreen {...props} />
    </ErrorBoundary>
  );
}
function DetailsWithBoundary(props: ScreenProps<'BreedDetails'>) {
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback} resetKeys={[props.route.params.id]}>
      <BreedDetailsScreen {...props} />
    </ErrorBoundary>
  );
}
function FiltersWithBoundary(props: ScreenProps<'Filters'>) {
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <FiltersScreen {...props} />
    </ErrorBoundary>
  );
}

export function RootNavigator() {
  const p = useTheme();
  const navTheme: Theme = useMemo(() => {
    const base = p.scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, background: p.bg, card: p.bg, text: p.text, primary: p.accent },
    };
  }, [p]);

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.bg } }}>
        <Stack.Screen name="BreedList" component={ListWithBoundary} />
        <Stack.Screen
          name="BreedDetails"
          component={DetailsWithBoundary}
          options={{ animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="Filters"
          component={FiltersWithBoundary}
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
