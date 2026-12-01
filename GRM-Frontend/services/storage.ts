/**
 * Cross-platform key/value storage.
 *  - Web:    window.localStorage (synchronous)
 *  - Mobile: @react-native-async-storage/async-storage (asynchronous), mirrored in an
 *            in-memory cache so the rest of the app can keep using synchronous reads.
 *
 * Call `await hydrateStorage()` once on startup (SystemProvider does this) before reading.
 */
import { Platform } from 'react-native';

const cache: Record<string, string | null> = {};
let hydrated = false;

const isWeb = Platform.OS === 'web';

function getAsyncStorage() {
  // Lazy require so the web bundle never needs the native module.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require('@react-native-async-storage/async-storage').default as {
    getItem: (k: string) => Promise<string | null>;
    setItem: (k: string, v: string) => Promise<void>;
    removeItem: (k: string) => Promise<void>;
  };
}

export async function hydrateStorage(keys: string[]): Promise<void> {
  if (isWeb || hydrated) return;
  try {
    const store = getAsyncStorage();
    await Promise.all(
      keys.map(async (k) => {
        cache[k] = await store.getItem(k);
      })
    );
  } catch {
    // ignore storage errors
  }
  hydrated = true;
}

export function storageGet(key: string): string | null {
  try {
    if (isWeb) {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    }
    return cache[key] ?? null;
  } catch {
    return null;
  }
}

export function storageSet(key: string, value: string | null): void {
  try {
    if (isWeb) {
      if (typeof localStorage === 'undefined') return;
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      return;
    }
    cache[key] = value;
    const store = getAsyncStorage();
    if (value === null) store.removeItem(key).catch(() => {});
    else store.setItem(key, value).catch(() => {});
  } catch {
    // ignore storage errors
  }
}
