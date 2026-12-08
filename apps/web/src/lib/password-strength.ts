export type Strength = { score: 0 | 1 | 2 | 3 | 4; label: string };

const LABELS = ["Terlalu pendek", "Lemah", "Cukup", "Kuat", "Sangat kuat"];
const COMMON = /^(password|sandi|katasandi|qwerty|fkdm|jakarta|admin|12345)/i;

/**
 * A rough guide for people choosing a password, shown while typing. The server only enforces
 * the minimum length; this nudges toward longer, mixed passwords.
 */
export function passwordStrength(pw: string): Strength {
  if (pw.length < 8) return { score: 0, label: LABELS[0] ?? "" };
  let score = 1;
  if (pw.length >= 12) score++;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  if (kinds >= 3) score++;
  if (pw.length >= 16 || (kinds === 4 && pw.length >= 12)) score++;
  // Obvious words, or one character repeated, stay weak however long.
  if (COMMON.test(pw) || /^(.)\1+$/.test(pw)) score = 1;
  const s = Math.min(score, 4) as Strength["score"];
  return { score: s, label: LABELS[s] ?? "" };
}
