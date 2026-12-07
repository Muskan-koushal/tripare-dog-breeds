import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type RootStackParamList = {
  BreedList: undefined;
  BreedDetails: { id: string; name: string };
  Filters: undefined;
};

export type ScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  T
>;

declare global {
  namespace ReactNavigation {
    // Makes useNavigation() type-safe across the app.
    interface RootParamList extends RootStackParamList {}
  }
}
