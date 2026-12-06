import { readFileSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import type { Address, Hex } from 'viem';

export type Attempt = { hash: Hex; raw: Hex };
type Rejection = { account: Address; id: Hex; hash: Hex };

function sqlite<T>(run: (db: DatabaseSync) => T): T {
  const db = new DatabaseSync('.payeelock/attempts.sqlite');
  try {
    db.exec('CREATE TABLE IF NOT EXISTS attempts (id TEXT PRIMARY KEY, hash TEXT NOT NULL, raw TEXT NOT NULL)');
    return run(db);
  } finally {
    db.close();
  }
}

const readAttempt = (db: DatabaseSync, key: string) =>
  db.prepare('SELECT hash, raw FROM attempts WHERE id = ?').get(key) as Attempt | undefined;

export function demoStore(local: boolean) {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (local || (!url && !token && process.env.VERCEL !== '1')) {
    return {
      findAttempt: async (key: string) => sqlite(db => readAttempt(db, key)),
      claimAttempt: async (key: string, attempt: Attempt) => sqlite(db => {
        db.prepare('INSERT OR IGNORE INTO attempts (id, hash, raw) VALUES (?, ?, ?)').run(key, attempt.hash, attempt.raw);
        return readAttempt(db, key)!;
      }),
      clearAttempt: async (key: string, attempt: Attempt) => {
        sqlite(db => db.prepare('DELETE FROM attempts WHERE id = ? AND hash = ?').run(key, attempt.hash));
      },
      findRejection: async (scope: string) => {
        try {
          const entry: Rejection = JSON.parse(readFileSync('.payeelock/wrong-wallet.json', 'utf8'));
          return scope.endsWith(`:${entry.account.toLowerCase()}:${entry.id}`) ? entry.hash : undefined;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
          return undefined;
        }
      },
      saveRejection: async (_scope: string, entry: Rejection) => {
        writeFileSync('.payeelock/wrong-wallet.json', JSON.stringify(entry));
      },
    };
  }
  if (!url || !token) throw new Error('Missing Upstash Redis configuration');

  const command = async <T>(...args: (string | number)[]): Promise<T> => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      cache: 'no-store',
      signal: AbortSignal.timeout(5_000),
    }).catch(() => { throw new Error('Unable to reach shared demo storage'); });
    if (!response.ok) throw new Error('Shared demo storage request failed');
    const body = await response.json();
    if (typeof body?.error === 'string' || !Object.hasOwn(body ?? {}, 'result')) throw new Error('Shared demo storage command failed');
    return body.result as T;
  };

  const journal = (key: string) => `payeelock:attempt:${key}`;
  const rejection = (scope: string) => `payeelock:rejection:${scope}`;
  return {
    findAttempt: async (key: string) => {
      const value = await command<string | null>('GET', journal(key));
      return value === null ? undefined : JSON.parse(value) as Attempt;
    },
    claimAttempt: async (key: string, attempt: Attempt) => {
      // All instances use the first signed transaction that was recorded for this obligation.
      const value = await command<string>('EVAL',
        "local v = redis.call('GET', KEYS[1]); if v then return v end; redis.call('SET', KEYS[1], ARGV[1]); return ARGV[1]",
        1, journal(key), JSON.stringify(attempt));
      return JSON.parse(value) as Attempt;
    },
    clearAttempt: async (key: string, attempt: Attempt) => {
      await command('EVAL', "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end; return 0",
        1, journal(key), JSON.stringify(attempt));
    },
    findRejection: async (scope: string) => (await command<Hex | null>('GET', rejection(scope))) ?? undefined,
    saveRejection: async (scope: string, entry: Rejection) => {
      await command('SET', rejection(scope), entry.hash);
    },
  };
}
