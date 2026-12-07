import {
  asRange,
  cleanAuthor,
  cleanOtherNames,
  parseBreed,
  parseGroup,
  parsePageMeta,
} from '../apiService/guards';

const rawBreed = (attrs: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  id: 'b1',
  type: 'breed',
  attributes: { name: 'Affenpinscher', ...attrs },
  relationships: { group: { data: { id: 'g-toy', type: 'group' } } },
  ...extra,
});

describe('parseBreed', () => {
  it('parses a full record and derives size, coat filter and search key', () => {
    const b = parseBreed(
      rawBreed({
        description: 'Small and playful.',
        male_weight: { min: 4, max: 6 },
        female_weight: { min: 4, max: 6 },
        hypoallergenic: true,
        coat: { type: 'wire', length: 'short', colors: ['black'] },
        other_names: ['Monkey Terrier'],
        traits: { energy: 3, good_with_children: 3, exercise_minutes: 30, temperament: ['alert'] },
        images: [{ id: 'i1', url: 'u', thumb: 't', medium: 'm', large: 'l', attribution: { author: 'A', license: 'CC0' } }],
      }),
    );
    expect(b).not.toBeNull();
    expect(b?.groupId).toBe('g-toy');
    expect(b?.sizeBand).toBe('small');
    expect(b?.coatFilter).toBe('wire'); // wire is coat.type, not length
    expect(b?.searchKey).toContain('monkey terrier');
    expect(b?.traits?.scores.energy).toBe(3);
    expect(b?.traits?.scores.drooling).toBeNull();
    expect(b?.images[0].attribution.license).toBe('CC0');
  });

  it('survives missing coat, traits and images (real API has such records)', () => {
    const b = parseBreed(rawBreed({ coat: null, traits: undefined, images: 'oops' }));
    expect(b?.coat).toBeNull();
    expect(b?.coatFilter).toBe('unknown');
    expect(b?.traits).toBeNull();
    expect(b?.images).toEqual([]);
    expect(b?.sizeBand).toBeNull();
  });

  it('maps hairless length and drops invalid images', () => {
    const b = parseBreed(
      rawBreed({ coat: { length: 'hairless' }, images: [{ thumb: 'no-url' }, null] }),
    );
    expect(b?.coatFilter).toBe('hairless');
    expect(b?.images).toHaveLength(0);
  });

  it('falls back to larger variants when one is missing', () => {
    const b = parseBreed(rawBreed({ images: [{ id: 'i', url: 'u', large: 'L' }] }));
    expect(b?.images[0]).toMatchObject({ large: 'L', medium: 'L', thumb: 'L' });
  });

  it('rejects records without id or name', () => {
    expect(parseBreed({ attributes: { name: 'X' } })).toBeNull();
    expect(parseBreed({ id: '1', attributes: {} })).toBeNull();
    expect(parseBreed('nope')).toBeNull();
  });

  it('clamps out-of-range trait scores to 1–5', () => {
    const b = parseBreed(rawBreed({ traits: { energy: 9, barking: 0 } }));
    expect(b?.traits?.scores.energy).toBe(5);
    expect(b?.traits?.scores.barking).toBe(1);
  });
});

describe('small guards', () => {
  it('asRange swaps reversed ranges and fills a missing bound', () => {
    expect(asRange({ min: 10, max: 4 })).toEqual({ min: 4, max: 10 });
    expect(asRange({ max: 7 })).toEqual({ min: 7, max: 7 });
    expect(asRange({})).toBeNull();
  });

  it('parseGroup and parsePageMeta read JSON:API shapes', () => {
    expect(parseGroup({ id: 'g', attributes: { name: 'Toy Group' } })).toEqual({ id: 'g', name: 'Toy Group' });
    expect(parsePageMeta({ meta: { pagination: { current: 1, last: 6, records: 283 } } })).toEqual({
      current: 1,
      last: 6,
      records: 283,
    });
    expect(parsePageMeta({})).toEqual({ current: 1, last: 1, records: null });
  });
});

describe('messy source data', () => {
  it('cleans attribution authors', () => {
    expect(cleanAuthor('Photo by sannse')).toBe('sannse');
    expect(cleanAuthor('Anka Friedrich ([[User talk:Ankaaswe Trix Friedrich|talk]])')).toBe(
      'Anka Friedrich (talk)',
    );
    expect(cleanAuthor('   ')).toBeNull();
  });

  it('drops a breed listed as its own other name, and duplicates', () => {
    expect(cleanOtherNames('American Bulldog', ['American Bulldog', 'Old Country Bulldog', 'old country bulldog'])).toEqual([
      'Old Country Bulldog',
    ]);
  });
});
