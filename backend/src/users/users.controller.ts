import { BadRequestException, Controller, Get, Logger, UseGuards } from '@nestjs/common';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { FirebaseAuthGuard } from '../auth/firebase-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserResponseDto } from './dto/user-response.dto';
import { UsersService } from './users.service';

@Controller('api/users')
export class UsersController {
  private readonly logger = new Logger(UsersController.name);

  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @UseGuards(FirebaseAuthGuard)
  async getMe(@CurrentUser() user: DecodedIdToken): Promise<UserResponseDto> {
    if (!user.email) {
      throw new BadRequestException('Firebase token missing email claim — email required for provisioning');
    }
    try {
      const result = await this.usersService.findOrSync(
        user.uid,
        user.email,
        user.name ?? null,
        user.picture ?? null,
      );
      return result as UserResponseDto;
    } catch (err) {
      this.logger.error('findOrSync failed', err);
      throw err;
    }
  }
}
