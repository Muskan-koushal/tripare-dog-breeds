import { open, type DB } from '@op-engineering/op-sqlite';
import { isRecord } from '../apiService/guards';
import type { Breed, Group } from '../models/breed';

/**
 * Schema (v1)
 *   breeds(id PK, name, group_id, payload JSON, updated_at)
 *     The full parsed Breed is stored as JSON; name/group_id are columns so
 *     they can be indexed and queried without parsing every row.
 *   groups(id PK, name)
 *   sync_meta(key PK, value)  last_synced_at, last_error, schema_version
 */
// Bump when parsing changes so cached rows are rebuilt from fresh API data.
const SCHEMA_VERSION = '2';

let db: DB | null = null;

function getDb(): DB {
  if (!db) {
    db = open({ name: 'dog-breeds.sqlite' });
  }
  return db;
}

export async function initDb(): Promise<void> {
  const d = getDb();
  await d.execute(
    'CREATE TABLE IF NOT EXISTS breeds (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, group_id TEXT, payload TEXT NOT NULL, updated_at INTEGER NOT NULL)',
  );
  await d.execute('CREATE INDEX IF NOT EXISTS idx_breeds_group ON breeds(group_id)');
  await d.execute(
    'CREATE TABLE IF NOT EXISTS groups (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL)',
  );
  await d.execute(
    'CREATE TABLE IF NOT EXISTS sync_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT)',
  );
  const v = await getMeta('schema_version');
  if (v !== SCHEMA_VERSION) {
    // Cache only: a schema change simply drops data and re-syncs.
    await d.execute('DELETE FROM breeds');
    await d.execute('DELETE FROM groups');
    await setMeta('last_synced_at', null);
    await setMeta('schema_version', SCHEMA_VERSION);
  }
}

function isStoredBreed(v: unknown): v is Breed {
  return isRecord(v) && typeof v.id === 'string' && typeof v.name === 'string';
}

export async function loadBreeds(): Promise<Breed[]> {
  const res = await getDb().execute('SELECT payload FROM breeds ORDER BY name');
  const out: Breed[] = [];
  for (const row of res.rows) {
    if (typeof row.payload !== 'string') {
      continue;
    }
    try {
      const parsed: unknown = JSON.parse(row.payload);
      if (isStoredBreed(parsed)) {
        out.push(parsed);
      }
    } catch {
      // Skip a corrupt row; the next sync rewrites it.
    }
  }
  return out;
}

export async function loadGroups(): Promise<Group[]> {
  const res = await getDb().execute('SELECT id, name FROM groups ORDER BY name');
  return res.rows.flatMap(r =>
    typeof r.id === 'string' && typeof r.name === 'string' ? [{ id: r.id, name: r.name }] : [],
  );
}

/**
 * Writes one sync's result in a single transaction, so readers never see a
 * half-written cache. `complete` means every page arrived: only then are
 * breeds that vanished from the API removed.
 */
export async function saveSync(breeds: Breed[], groups: Group[], complete: boolean): Promise<void> {
  const now = Date.now();
  await getDb().transaction(async tx => {
    if (groups.length > 0) {
      await tx.execute('DELETE FROM groups');
      for (const g of groups) {
        await tx.execute('INSERT INTO groups (id, name) VALUES (?, ?)', [g.id, g.name]);
      }
    }
    for (const b of breeds) {
      await tx.execute(
        'INSERT OR REPLACE INTO breeds (id, name, group_id, payload, updated_at) VALUES (?, ?, ?, ?, ?)',
        [b.id, b.name, b.groupId, JSON.stringify(b), now],
      );
    }
    if (complete && breeds.length > 0) {
      const placeholders = breeds.map(() => '?').join(',');
      await tx.execute(
        `DELETE FROM breeds WHERE id NOT IN (${placeholders})`,
        breeds.map(b => b.id),
      );
    }
  });
}

export async function saveBreed(b: Breed): Promise<void> {
  await getDb().execute(
    'INSERT OR REPLACE INTO breeds (id, name, group_id, payload, updated_at) VALUES (?, ?, ?, ?, ?)',
    [b.id, b.name, b.groupId, JSON.stringify(b), Date.now()],
  );
}

export async function getMeta(key: string): Promise<string | null> {
  const res = await getDb().execute('SELECT value FROM sync_meta WHERE key = ?', [key]);
  const v = res.rows[0]?.value;
  return typeof v === 'string' ? v : null;
}

export async function setMeta(key: string, value: string | null): Promise<void> {
  await getDb().execute('INSERT OR REPLACE INTO sync_meta (key, value) VALUES (?, ?)', [
    key,
    value,
  ]);
}
