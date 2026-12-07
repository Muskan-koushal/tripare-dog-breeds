import React, { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme, type TextStyle } from 'react-native';

export interface Palette {
  scheme: 'light' | 'dark';
  bg: string;
  card: string;
  text: string;
  /** Secondary text; passes 4.5:1 on bg and card. */
  muted: string;
  border: string;
  /** Unselected chips, search field, info cells. */
  chip: string;
  /** Selected chips/tabs, primary buttons, filled trait bars. */
  primary: string;
  onPrimary: string;
  /** Crimson pills and highlights. */
  accent: string;
  onAccent: string;
  accentSoft: string;
  accentText: string;
  track: string;
  infoBg: string;
  infoText: string;
  infoSubtext: string;
  errorBg: string;
  errorText: string;
  shadow: string;
}

const light: Palette = {
  scheme: 'light',
  bg: '#F7F5F2',
  card: '#FFFFFF',
  text: '#2B2B2B',
  muted: '#6B6B6B',
  border: '#ECE9E4',
  chip: '#EEECE8',
  primary: '#2E2E2E',
  onPrimary: '#FFFFFF',
  accent: '#C23B4E',
  onAccent: '#FFFFFF',
  accentSoft: '#F7E4E7',
  accentText: '#A52E40',
  track: '#E6E2DC',
  infoBg: '#2E2E2E',
  infoText: '#FFFFFF',
  infoSubtext: '#D2D0CC',
  errorBg: '#F7E4E7',
  errorText: '#8E2434',
  shadow: '#2B2B2B',
};

const dark: Palette = {
  scheme: 'dark',
  bg: '#141414',
  card: '#1F1F1F',
  text: '#F2F0ED',
  muted: '#A9A6A1',
  border: '#2C2C2C',
  chip: '#272727',
  primary: '#F2F0ED',
  onPrimary: '#141414',
  accent: '#C23B4E',
  onAccent: '#FFFFFF',
  accentSoft: '#3A1E23',
  accentText: '#F08A97',
  track: '#363636',
  infoBg: '#272727',
  infoText: '#F2F0ED',
  infoSubtext: '#C4C1BC',
  errorBg: '#3A1E23',
  errorText: '#F6C9CF',
  shadow: '#000000',
};

/**
 * Android picks a custom font by file name, so each weight is its own family.
 * Never combine these with fontWeight: Android would synthesize a fake bold.
 */
export const fonts = {
  regular: 'Poppins-Regular',
  medium: 'Poppins-Medium',
  semibold: 'Poppins-SemiBold',
  bold: 'Poppins-Bold',
} as const;

export const type = {
  title: { fontFamily: fonts.medium, fontSize: 26, lineHeight: 34, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.medium, fontSize: 20, lineHeight: 28 },
  h2: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 21 },
  cardTitle: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21 },
  meta: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18 },
  label: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
  value: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  pill: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  tiny: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14 },
  button: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 },
} satisfies Record<string, TextStyle>;

export const radius = { sm: 10, md: 14, lg: 18, xl: 22, sheet: 28, pill: 999 } as const;

const ThemeContext = createContext<Palette>(light);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  return (
    <ThemeContext.Provider value={scheme === 'dark' ? dark : light}>{children}</ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);

export const cardShadow = (p: Palette) => ({
  shadowColor: p.shadow,
  shadowOpacity: p.scheme === 'light' ? 0.06 : 0,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: p.scheme === 'light' ? 2 : 0,
});

export { light as lightPalette, dark as darkPalette };
