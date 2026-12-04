import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * On the web and desktop the cache stays as it is: a browser has nowhere to keep a key apart from
 * the data it would protect, so encrypting it there would add nothing. Sign-out clears it.
 */
export const encryptedStorage = AsyncStorage;
