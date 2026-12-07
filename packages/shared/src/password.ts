// No 0/O, 1/l/I: these passwords are read aloud or copied from a screen.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

// Web Crypto exists in browsers, Node 22 and React Native; this package has no DOM or Node types.
const webCrypto = (
  globalThis as unknown as { crypto: { getRandomValues<T extends Uint32Array>(a: T): T } }
).crypto;

/** Random password for an account set up by an administrator. */
export function randomPassword(length = 12): string {
  const bytes = webCrypto.getRandomValues(new Uint32Array(length));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}
