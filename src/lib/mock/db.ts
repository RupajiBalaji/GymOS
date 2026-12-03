import type { GymOSDatabase, SimulatedLocationMode } from '@/types/domain';
import { createSeedDatabase } from './seed';
import { istToday } from './rules';

export const STORAGE_KEY = 'gymos.v1';
export const SIM_LOCATION_KEY = 'gymos.sim_location';
const CHANNEL_NAME = 'gymos';

let memoryDb: GymOSDatabase | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let channel: BroadcastChannel | null = null;
const listeners = new Set<() => void>();
let dbRevision = 0;

function notifyListeners() {
  dbRevision++;
  for (const fn of listeners) {
    fn();
  }
}

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (ev) => {
      if (ev.data?.type === 'db_updated') {
        memoryDb = null; // Force re-read from localStorage
        notifyListeners();
      }
    };
  }
  return channel;
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY) {
      memoryDb = null;
      notifyListeners();
    }
  });
  getChannel();
}

export function subscribeDb(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDbRevision(): number {
  return dbRevision;
}

export function getDb(): GymOSDatabase {
  if (typeof window === 'undefined') {
    if (!memoryDb) memoryDb = createSeedDatabase();
    return memoryDb;
  }

  if (memoryDb) return memoryDb;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GymOSDatabase;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.gyms)) {
        const today = istToday();
        if (parsed.seeded_on !== today && !parsed.user_modified) {
          const fresh = createSeedDatabase();
          memoryDb = fresh;
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
          return fresh;
        }
        memoryDb = parsed;
        return parsed;
      }
    }
  } catch {
    // Corrupted storage -> re-seed
  }

  const fresh = createSeedDatabase();
  memoryDb = fresh;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // ignore quota errors
  }
  return fresh;
}

export function commitDb(mutator: (db: GymOSDatabase) => void, markModified = true): GymOSDatabase {
  const db = getDb();
  mutator(db);
  if (markModified) {
    db.user_modified = true;
  }
  memoryDb = db;

  if (typeof window !== 'undefined') {
    // Immediate write so other iframes / tabs reading on BroadcastChannel see fresh data
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // ignore
    }
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
      } catch {
        // ignore
      }
    }, 50);
    getChannel()?.postMessage({ type: 'db_updated', at: Date.now() });
  }

  notifyListeners();
  return db;
}

export function resetDemoDb(): GymOSDatabase {
  const fresh = createSeedDatabase();
  memoryDb = fresh;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    getChannel()?.postMessage({ type: 'db_updated', at: Date.now() });
  }
  notifyListeners();
  return fresh;
}

export function exportDemoState(): string {
  const db = getDb();
  // Strip password hashes from exported JSON
  const sanitized = {
    ...db,
    users: db.users.map((u) => ({
      id: u.id,
      email: u.email,
      must_change_password: u.must_change_password,
      created_at: u.created_at,
    })),
  };
  return JSON.stringify(sanitized, null, 2);
}

export function importDemoState(jsonStr: string): { ok: boolean; error?: string } {
  try {
    const parsed = JSON.parse(jsonStr) as GymOSDatabase;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.gyms)) {
      return { ok: false, error: 'Invalid GymOS state JSON.' };
    }
    // Ensure users have password hashes if imported from sanitized export
    const current = getDb();
    const hashMap = new Map(current.users.map((u) => [u.id, u.password_hash]));
    parsed.users = parsed.users.map((u) => ({
      ...u,
      password_hash: u.password_hash || hashMap.get(u.id) || '',
    }));
    memoryDb = parsed;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      getChannel()?.postMessage({ type: 'db_updated', at: Date.now() });
    }
    notifyListeners();
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not parse JSON.' };
  }
}

export function getSimulatedLocation(): SimulatedLocationMode {
  if (typeof window === 'undefined') return 'near';
  const val = window.localStorage.getItem(SIM_LOCATION_KEY);
  if (val === 'far' || val === 'denied') return val;
  return 'near';
}

export function setSimulatedLocation(mode: SimulatedLocationMode): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SIM_LOCATION_KEY, mode);
  notifyListeners();
}
