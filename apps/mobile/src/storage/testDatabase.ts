import { DatabaseSync } from "node:sqlite";

import type { Database } from "./notes";

/**
 * Node's SQLite behind the part of expo-sqlite's API that the notes use. Every
 * query takes a while, as in the app, so that others can come in between.
 */
export const openTestDatabase = (path: string) => {
  const sqlite = new DatabaseSync(path);
  const later = async <T>(query: () => T) => {
    await new Promise(setImmediate);
    return query();
  };
  const db = {
    execAsync: (sql: string) => later(() => sqlite.exec(sql)),
    runAsync: (sql: string, params: (string | number)[]) =>
      later(() => {
        const { changes } = sqlite.prepare(sql).run(...params);
        return { changes: Number(changes), lastInsertRowId: 0 };
      }),
    getAllAsync: (sql: string, params: (string | number)[]) =>
      later(() => sqlite.prepare(sql).all(...params)),
    // as in expo-sqlite
    withTransactionAsync: async (task: () => Promise<void>) => {
      try {
        await db.execAsync("BEGIN");
        await task();
        await db.execAsync("COMMIT");
      } catch (error) {
        await db.execAsync("ROLLBACK").catch(() => {});
        throw error;
      }
    },
  };
  return { sqlite, db: db as unknown as Database };
};
