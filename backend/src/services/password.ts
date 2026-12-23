import bcrypt from "bcryptjs";

export const BCRYPT_ROUNDS = 12;

export function passwordDigest(plain: string): string {
  return bcrypt.hashSync(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(plain: string, digest: string): Promise<boolean> {
  return bcrypt.compare(plain, digest);
}
