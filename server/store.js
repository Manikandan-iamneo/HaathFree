// Tiny JSON-file store, so `docker compose up` needs no database.
// HAATHFREE_MEMORY=1 keeps everything in memory (used by the tests).
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { buildSeed } from './seed.js';

const DATA_DIR = process.env.DATA_DIR || join(process.cwd(), 'data');
const FILE = join(DATA_DIR, 'db.json');
const MEMORY = process.env.HAATHFREE_MEMORY === '1';

let db = null;
let dirty = false;

function writeNow() {
  dirty = false;
  if (MEMORY || !db) return;
  try {
    mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${FILE}.tmp`;
    writeFileSync(tmp, JSON.stringify(db));
    renameSync(tmp, FILE);
  } catch (err) {
    console.error('Could not save data:', err.message);
  }
}

// Coalesce many changes in one tick into a single write.
export function persist() {
  if (dirty) return;
  dirty = true;
  setImmediate(writeNow);
}

export function load() {
  if (db) return db;
  if (!MEMORY && existsSync(FILE)) {
    try {
      const saved = JSON.parse(readFileSync(FILE, 'utf8'));
      if (saved.version === 1) { db = saved; return db; }
    } catch { /* fall through and reseed */ }
  }
  db = buildSeed();
  persist();
  return db;
}

// A demo reset starts the delivery again but keeps what riders taught it.
export function reset() {
  const learned = db?.learned || [];
  db = buildSeed();
  db.learned = learned;
  persist();
  return db;
}
