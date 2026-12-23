// One saved game on this device. Storage can be full, off or throw (private browsing): the game then just doesn't save.
export const SAVES = { key: 'castle_wars_save_1', everyS: 20 };
export function createSaves(storage, C = SAVES) {
  const safe = (f, otherwise = null) => { try { return f() ?? otherwise; } catch { return otherwise; } };
  return {
    read: () => safe(() => storage.getItem(C.key)),
    write: (json) => safe(() => { storage.setItem(C.key, json); return true; }, false),
    clear: () => safe(() => { storage.removeItem(C.key); return true; }, false),
  };
}
