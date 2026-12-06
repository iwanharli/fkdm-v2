import { randomInt } from "node:crypto";

// Crockford base32: no I, L, O, U, so codes survive being read aloud or typed from paper.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** Public report code such as 'FK-7Q4M-X2PA' (40 random bits, not guessable). */
export function generateReportCode(): string {
  const chars = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]);
  return `FK-${chars.slice(0, 4).join("")}-${chars.slice(4).join("")}`;
}
