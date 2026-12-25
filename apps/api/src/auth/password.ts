import { randomBytes, randomInt, scrypt, timingSafeEqual } from 'crypto';

// scrypt is built into Node.js and slow on purpose: 32 MB of memory and three passes for each guess.
const COST = { N: 2 ** 15, r: 8, p: 3 };
const LENGTH = 32;

function derive(password: string, salt: Buffer, { N, r, p }: typeof COST) {
  return new Promise<Buffer>((resolve, reject) =>
    // The same accented letter can be typed as one character or two, depending on the keyboard.
    scrypt(
      password.normalize('NFKC'),
      salt,
      LENGTH,
      { N, r, p, maxmem: 256 * N * r },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
}

/** The cost is stored with the hash, so it can be raised later without breaking old passwords. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64'), key.toString('base64')].join(
    '$',
  );
}

export async function isPassword(password: string, hash: string) {
  const [, N, r, p, salt, key] = hash.split('$');
  const expected = Buffer.from(key, 'base64');
  const cost = { N: Number(N), r: Number(r), p: Number(p) };
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'base64'), cost), expected);
}

/** Without letters and digits that look alike, since it may be read out over the phone. */
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

/** "k7mq-x2pd-9hfw-cn4t": used once, then replaced by the person it was made for. */
export const temporaryPassword = () =>
  Array.from({ length: 4 }, () =>
    Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''),
  ).join('-');
