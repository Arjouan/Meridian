import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hashPassword, temporaryPassword } from '../auth/password';
import { explainDuplicate } from '../common/database-errors';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';

/** What leaves the API about an account. Never the password hash. */
const VISIBLE = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  mustChangePassword: true,
  lastSignInAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.user.findMany({ select: VISIBLE, orderBy: { name: 'asc' } });
  }

  /** The temporary password is in this answer only: the database keeps its hash. */
  async create(dto: CreateUserDto) {
    const password = temporaryPassword();
    const user = await this.prisma.user
      .create({ data: { ...dto, passwordHash: await hashPassword(password) }, select: VISIBLE })
      .catch(explainDuplicate(`An account for ${dto.email} already exists`));
    return { user, temporaryPassword: password };
  }

  async update(id: string, dto: UpdateUserDto, ownId: string) {
    if (id === ownId && (dto.role !== undefined || dto.isActive !== undefined)) {
      throw new BadRequestException('Ask another administrator to change your own role or access');
    }
    return this.prisma
      .$transaction(async (tx) => {
        // Two administrators removing each other at the same moment would leave nobody in charge.
        const admins = await tx.$queryRaw<{ id: string }[]>`
          SELECT "id" FROM "User" WHERE "role" = 'ADMIN' AND "isActive" ORDER BY "id" FOR UPDATE`;
        if (!(await tx.user.findUnique({ where: { id } }))) {
          throw new NotFoundException(`Account ${id} not found`);
        }
        const leaves = dto.isActive === false || (dto.role !== undefined && dto.role !== 'ADMIN');
        if (leaves && admins.every((admin) => admin.id === id)) {
          throw new ConflictException('This is the last administrator');
        }
        const user = await tx.user.update({ where: { id }, data: dto, select: VISIBLE });
        if (dto.isActive === false) await tx.session.deleteMany({ where: { userId: id } });
        return user;
      })
      .catch(explainDuplicate(`An account for ${dto.email} already exists`));
  }

  /** For a forgotten password: a new temporary one, and every open session ends. */
  async resetPassword(id: string, ownId: string) {
    if (id === ownId)
      throw new BadRequestException('Change your own password on your account page');
    if (!(await this.prisma.user.findUnique({ where: { id } }))) {
      throw new NotFoundException(`Account ${id} not found`);
    }
    const password = temporaryPassword();
    const [user] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: { passwordHash: await hashPassword(password), mustChangePassword: true },
        select: VISIBLE,
      }),
      this.prisma.session.deleteMany({ where: { userId: id } }),
    ]);
    return { user, temporaryPassword: password };
  }
}
