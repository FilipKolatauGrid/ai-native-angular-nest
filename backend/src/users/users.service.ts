import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { User } from '../../generated/prisma/client';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findOrSync(
    firebaseUid: string,
    email: string,
    displayName: string | null,
    photoUrl: string | null,
  ): Promise<User> {
    return this.prisma.user.upsert({
      where: { firebaseUid },
      create: {
        firebaseUid,
        email,
        displayName: displayName ?? null,
        photoUrl: photoUrl ?? null,
      },
      update: {
        email,
        displayName: displayName ?? null,
        photoUrl: photoUrl ?? null,
      },
    });
  }
}
