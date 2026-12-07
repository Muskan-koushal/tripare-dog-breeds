import { SIZE_THRESHOLDS_KG } from '../config';
import type { Coat, CoatFilter, Range, SizeBand } from '../models/breed';

export function averageWeight(male: Range | null, female: Range | null): number | null {
  const values = [male, female].flatMap(r => (r ? [r.min, r.max] : []));
  if (values.length === 0) {
    return null;
  }
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function deriveSizeBand(avgKg: number | null): SizeBand | null {
  if (avgKg === null) {
    return null;
  }
  if (avgKg < SIZE_THRESHOLDS_KG.small) {
    return 'small';
  }
  if (avgKg <= SIZE_THRESHOLDS_KG.medium) {
    return 'medium';
  }
  if (avgKg <= SIZE_THRESHOLDS_KG.large) {
    return 'large';
  }
  return 'giant';
}

/**
 * The brief lists "wire" as a coat length, but the API stores it as coat.type.
 * Wire type wins; otherwise fall back to the length.
 */
export function deriveCoatFilter(coat: Coat | null): CoatFilter {
  if (!coat) {
    return 'unknown';
  }
  if (coat.type?.toLowerCase() === 'wire') {
    return 'wire';
  }
  switch (coat.length?.toLowerCase()) {
    case 'short':
      return 'short';
    case 'medium':
      return 'medium';
    case 'long':
      return 'long';
    case 'hairless':
      return 'hairless';
    default:
      return 'unknown';
  }
}

export function buildSearchKey(name: string, otherNames: string[]): string {
  return [name, ...otherNames].join(' | ').toLowerCase();
}

export function formatRange(r: Range | null, unit: string): string {
  if (!r) {
    return 'Unknown';
  }
  return r.min === r.max ? `${r.min} ${unit}` : `${r.min}–${r.max} ${unit}`;
}

export function overallRange(a: Range | null, b: Range | null): Range | null {
  const rs = [a, b].filter((r): r is Range => r !== null);
  if (rs.length === 0) {
    return null;
  }
  return { min: Math.min(...rs.map(r => r.min)), max: Math.max(...rs.map(r => r.max)) };
}

export function formatRelativeTime(timestamp: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - timestamp);
  const min = Math.floor(diff / 60_000);
  if (min < 1) {
    return 'just now';
  }
  if (min < 60) {
    return `${min} min ago`;
  }
  const h = Math.floor(min / 60);
  if (h < 24) {
    return `${h}h ago`;
  }
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export function capitalize(s: string): string {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s;
}

/** "Herding Group" -> "Herding", "Miscellaneous Class" -> "Miscellaneous". */
export function shortGroupName(name: string): string {
  return name.replace(/ (Group|Class)$/, '');
}
