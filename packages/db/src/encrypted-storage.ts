import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { isSealed, open, seal, fromBase64, toBase64 } from "./cache-crypto";

/**
 * The offline cache's storage on phones: AsyncStorage, but encrypted. The key is 32 random bytes
 * made on this device and kept in the Keychain / Keystore (expo-secure-store), so a copy of the
 * app's files — a backup, a lost unlocked phone's file system — doesn't hold readable notes.
 *
 * A cache saved before this existed is read once as it is (so writes waiting to sync aren't lost)
 * and encrypted on the next save. One that can't be opened (corrupted, or the key is gone after a
 * restore to a new phone) is dropped; the app simply fetches everything again.
 */
const KEY_NAME = "nox.cache-key.v1";
let keyPromise: Promise<Uint8Array> | null = null;

function cacheKey(): Promise<Uint8Array> {
  keyPromise ??= (async () => {
    const stored = await SecureStore.getItemAsync(KEY_NAME);
    if (stored) return fromBase64(stored);
    const key = Crypto.getRandomBytes(32);
    await SecureStore.setItemAsync(KEY_NAME, toBase64(key), { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });
    return key;
  })().catch((e) => {
    keyPromise = null;
    throw e;
  });
  return keyPromise;
}

export const encryptedStorage = {
  async getItem(name: string): Promise<string | null> {
    const stored = await AsyncStorage.getItem(name);
    if (stored === null || !isSealed(stored)) return stored;
    try {
      return open(await cacheKey(), stored);
    } catch {
      await AsyncStorage.removeItem(name);
      return null;
    }
  },
  async setItem(name: string, value: string): Promise<void> {
    await AsyncStorage.setItem(name, seal(await cacheKey(), Crypto.getRandomBytes(12), value));
  },
  removeItem(name: string): Promise<void> {
    return AsyncStorage.removeItem(name);
  },
};
