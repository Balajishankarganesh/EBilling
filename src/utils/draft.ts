// Remembers unfinished work across page reloads. Browser storage can be unavailable
// (private windows, blocked site data), so every access is allowed to fail quietly.

export function readStored<T>(storage: 'local' | 'session', key: string): T | null {
  try {
    const raw = (storage === 'local' ? localStorage : sessionStorage).getItem(`crackerbill:${key}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Passing null removes the stored value. */
export function writeStored(storage: 'local' | 'session', key: string, value: unknown): void {
  try {
    const store = storage === 'local' ? localStorage : sessionStorage;
    if (value === null) store.removeItem(`crackerbill:${key}`);
    else store.setItem(`crackerbill:${key}`, JSON.stringify(value));
  } catch (err) {
    console.warn('Could not save unfinished work in the browser:', err);
  }
}
