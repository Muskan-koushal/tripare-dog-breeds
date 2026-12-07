import {
  averageWeight,
  buildSearchKey,
  deriveCoatFilter,
  deriveSizeBand,
} from '../helper/derive';
import {
  SCORE_TRAITS,
  type Breed,
  type BreedImage,
  type Coat,
  type Group,
  type Range,
  type TraitScores,
  type Traits,
} from '../models/breed';

// Every API payload is `unknown` until proven otherwise: no `any` anywhere.

export type UnknownRecord = Record<string, unknown>;

export function isRecord(v: unknown): v is UnknownRecord {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function asString(v: unknown): string | null {
  return typeof v === 'string' && v.trim().length > 0 ? v : null;
}

export function asNumber(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

export function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0) : [];
}

export function asRange(v: unknown): Range | null {
  if (!isRecord(v)) {
    return null;
  }
  const min = asNumber(v.min);
  const max = asNumber(v.max);
  if (min === null && max === null) {
    return null;
  }
  const lo = min ?? max ?? 0;
  const hi = max ?? min ?? 0;
  return { min: Math.min(lo, hi), max: Math.max(lo, hi) };
}

/**
 * Attribution authors arrive messy: "Photo by sannse", or wiki markup such as
 * "[[User talk:Ankaaswe|talk]]". Keep only the readable name.
 */
export function cleanAuthor(v: unknown): string | null {
  const s = asString(v);
  if (!s) {
    return null;
  }
  const cleaned = s
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/^\s*photo\s+by\s*:?\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

/** Drops blanks, duplicates and the breed's own name (the API lists some breeds as their own alias). */
export function cleanOtherNames(name: string, v: unknown): string[] {
  const seen = new Set([name.trim().toLowerCase()]);
  const out: string[] = [];
  for (const n of asStringArray(v)) {
    const key = n.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(n.trim());
    }
  }
  return out;
}

function parseCoat(v: unknown): Coat | null {
  if (!isRecord(v)) {
    return null;
  }
  return { type: asString(v.type), length: asString(v.length), colors: asStringArray(v.colors) };
}

function parseTraits(v: unknown): Traits | null {
  if (!isRecord(v)) {
    return null;
  }
  const scores = {} as TraitScores;
  for (const key of SCORE_TRAITS) {
    const n = asNumber(v[key]);
    scores[key] = n === null ? null : Math.max(1, Math.min(5, Math.round(n)));
  }
  return {
    scores,
    exerciseMinutes: asNumber(v.exercise_minutes),
    temperament: asStringArray(v.temperament),
  };
}

function parseImage(v: unknown): BreedImage | null {
  if (!isRecord(v)) {
    return null;
  }
  const url = asString(v.url);
  const id = asString(v.id) ?? url;
  if (!url || !id) {
    return null;
  }
  // Missing variants fall back to the next size up so the UI always has a URL.
  const large = asString(v.large) ?? url;
  const medium = asString(v.medium) ?? large;
  const thumb = asString(v.thumb) ?? medium;
  const a = isRecord(v.attribution) ? v.attribution : {};
  return {
    id,
    url,
    thumb,
    medium,
    large,
    attribution: {
      author: cleanAuthor(a.author),
      license: asString(a.license),
      licenseUrl: asString(a.license_url),
      source: asString(a.source),
      sourceUrl: asString(a.source_url),
    },
  };
}

/** Parses one JSON:API breed resource. Returns null if it lacks an id or a name. */
export function parseBreed(raw: unknown): Breed | null {
  if (!isRecord(raw) || !isRecord(raw.attributes)) {
    return null;
  }
  const id = asString(raw.id);
  const attrs = raw.attributes;
  const name = asString(attrs.name);
  if (!id || !name) {
    return null;
  }
  let groupId: string | null = null;
  if (isRecord(raw.relationships) && isRecord(raw.relationships.group)) {
    const data = raw.relationships.group.data;
    groupId = isRecord(data) ? asString(data.id) : null;
  }
  const origin = isRecord(attrs.origin) ? attrs.origin : {};
  const coat = parseCoat(attrs.coat);
  const maleWeight = asRange(attrs.male_weight);
  const femaleWeight = asRange(attrs.female_weight);
  const otherNames = cleanOtherNames(name, attrs.other_names);
  const avgWeightKg = averageWeight(maleWeight, femaleWeight);
  const images = Array.isArray(attrs.images)
    ? attrs.images.map(parseImage).filter((i): i is BreedImage => i !== null)
    : [];

  return {
    id,
    name,
    description: asString(attrs.description) ?? '',
    groupId,
    life: asRange(attrs.life),
    maleWeight,
    femaleWeight,
    maleHeight: asRange(attrs.male_height),
    femaleHeight: asRange(attrs.female_height),
    hypoallergenic: attrs.hypoallergenic === true,
    origin: {
      era: asString(origin.era),
      region: asString(origin.region),
      country: asString(origin.country),
    },
    coat,
    traits: parseTraits(attrs.traits),
    otherNames,
    recognizedBy: asStringArray(attrs.recognized_by),
    images,
    avgWeightKg,
    sizeBand: deriveSizeBand(avgWeightKg),
    coatFilter: deriveCoatFilter(coat),
    searchKey: buildSearchKey(name, otherNames),
  };
}

export function parseGroup(raw: unknown): Group | null {
  if (!isRecord(raw) || !isRecord(raw.attributes)) {
    return null;
  }
  const id = asString(raw.id);
  const name = asString(raw.attributes.name);
  return id && name ? { id, name } : null;
}

export interface PageMeta {
  current: number;
  last: number;
  records: number | null;
}

export function parsePageMeta(json: unknown): PageMeta {
  const meta = isRecord(json) && isRecord(json.meta) ? json.meta : {};
  const p = isRecord(meta.pagination) ? meta.pagination : {};
  const current = asNumber(p.current) ?? 1;
  return { current, last: asNumber(p.last) ?? current, records: asNumber(p.records) };
}

export function dataArray(json: unknown): unknown[] {
  return isRecord(json) && Array.isArray(json.data) ? json.data : [];
}
