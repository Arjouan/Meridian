import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { SignedInUser } from './access';
import { Attempts } from './attempts';
import { hashPassword, isPassword } from './password';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** A session ends after a week without use, and after 30 days in any case. */
export const MAX_IDLE = 7 * DAY;
export const MAX_AGE = 30 * DAY;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  private readonly attempts = new Attempts();
  /** Checked when an email is unknown, so the answer takes as long as for a real account. */
  private readonly decoy = hashPassword(randomBytes(16).toString('hex'));

  constructor(private readonly prisma: PrismaService) {}

  /** Checks an email and password, and gives back the secret to put in the cookie. */
  async signIn(email: string, password: string) {
    this.countAttempt(email);
    const user = await this.prisma.user.findUnique({ where: { email } });
    const isRight = await isPassword(password, user?.passwordHash ?? (await this.decoy));
    // One message for every case: it must not reveal who has an account.
    const refused = new UnauthorizedException('Wrong email or password');
    if (!user || !isRight || !user.isActive) throw refused;

    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    await this.prisma.session.deleteMany({
      where: {
        OR: [
          { lastSeenAt: { lt: new Date(now.getTime() - MAX_IDLE) } },
          { createdAt: { lt: new Date(now.getTime() - MAX_AGE) } },
        ],
      },
    });
    try {
      // Only if the account did not change while the password was being checked.
      await this.prisma.user.update({
        where: { id: user.id, passwordHash: user.passwordHash, isActive: true },
        data: { lastSignInAt: now, sessions: { create: { id: hashToken(token) } } },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025')
        throw refused;
      throw error;
    }
    this.attempts.succeed(email);
    return token;
  }

  /** Who a cookie belongs to, or null when its session is over. */
  async findUser(token?: string): Promise<SignedInUser | null> {
    if (!token) return null;
    const session = await this.prisma.session.findUnique({
      where: { id: hashToken(token) },
      include: { user: true },
    });
    if (!session?.user.isActive) return null;

    const now = Date.now();
    const idle = now - session.lastSeenAt.getTime();
    if (idle > MAX_IDLE || now - session.createdAt.getTime() > MAX_AGE) return null;
    if (idle > HOUR) {
      await this.prisma.session.updateMany({
        where: { id: session.id },
        data: { lastSeenAt: new Date() },
      });
    }
    const { id, email, name, role, mustChangePassword } = session.user;
    return { id, email, name, role, mustChangePassword };
  }

  async signOut(token?: string) {
    if (token) await this.prisma.session.deleteMany({ where: { id: hashToken(token) } });
  }

  /** Changes someone's own password, and signs them out everywhere else. */
  async changePassword({ id, email }: SignedInUser, current: string, next: string, token?: string) {
    this.countAttempt(email);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id } });
    if (!(await isPassword(current, user.passwordHash))) {
      throw new BadRequestException('The current password is wrong');
    }
    this.attempts.succeed(email);
    if (current === next)
      throw new BadRequestException('Choose a password you did not have before');
    if (next.toLowerCase().includes(email.split('@')[0])) {
      throw new BadRequestException('Choose a password that does not contain your email address');
    }
    const passwordHash = await hashPassword(next);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id }, data: { passwordHash, mustChangePassword: false } }),
      this.prisma.session.deleteMany({
        where: { userId: id, id: { not: hashToken(token ?? '') } },
      }),
    ]);
  }

  private countAttempt(email: string) {
    if (!this.attempts.start(email)) {
      throw new HttpException(
        'Too many wrong passwords. Wait 15 minutes and try again',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
