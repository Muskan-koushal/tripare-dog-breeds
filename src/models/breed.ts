export interface Range {
  min: number;
  max: number;
}

export type SizeBand = 'small' | 'medium' | 'large' | 'giant';
export type CoatFilter = 'short' | 'medium' | 'long' | 'wire' | 'hairless' | 'unknown';

export const SIZE_BANDS: readonly SizeBand[] = ['small', 'medium', 'large', 'giant'];
export const COAT_FILTERS: readonly CoatFilter[] = ['short', 'medium', 'long', 'wire', 'hairless'];

export interface ImageAttribution {
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
  source: string | null;
  sourceUrl: string | null;
}

export interface BreedImage {
  id: string;
  url: string;
  thumb: string;
  medium: string;
  large: string;
  attribution: ImageAttribution;
}

/** The numeric 1–5 trait scores (exercise minutes is separate). */
export const SCORE_TRAITS = [
  'energy',
  'barking',
  'drooling',
  'grooming',
  'shedding',
  'trainability',
  'good_with_dogs',
  'apartment_friendly',
  'good_with_children',
  'good_with_strangers',
] as const;
export type ScoreTrait = (typeof SCORE_TRAITS)[number];

export type TraitScores = Record<ScoreTrait, number | null>;

export interface Traits {
  scores: TraitScores;
  exerciseMinutes: number | null;
  temperament: string[];
}

export interface Origin {
  era: string | null;
  region: string | null;
  country: string | null;
}

export interface Coat {
  type: string | null;
  length: string | null;
  colors: string[];
}

export interface Breed {
  id: string;
  name: string;
  description: string;
  groupId: string | null;
  life: Range | null;
  maleWeight: Range | null;
  femaleWeight: Range | null;
  maleHeight: Range | null;
  femaleHeight: Range | null;
  hypoallergenic: boolean;
  origin: Origin;
  coat: Coat | null;
  traits: Traits | null;
  otherNames: string[];
  recognizedBy: string[];
  images: BreedImage[];
  // Derived once at parse time so filtering stays cheap.
  avgWeightKg: number | null;
  sizeBand: SizeBand | null;
  coatFilter: CoatFilter;
  searchKey: string;
}

export interface Group {
  id: string;
  name: string;
}
