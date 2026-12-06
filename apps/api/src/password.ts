import bcrypt from "bcryptjs";
import { hashPassword, verifyPassword } from "better-auth/crypto";

/**
 * New passwords use Better Auth's scrypt. Accounts migrated from v1 (Laravel)
 * still hold bcrypt hashes ($2y$...), which are verified with bcrypt.
 */
export const passwordHasher = {
  hash: hashPassword,
  verify: async ({ hash, password }: { hash: string; password: string }) =>
    /^\$2[aby]\$/.test(hash) ? bcrypt.compare(password, hash) : verifyPassword({ hash, password }),
};
