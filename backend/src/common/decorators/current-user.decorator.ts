import { createParamDecorator, ExecutionContext, InternalServerErrorException } from '@nestjs/common';
import type { Request } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): DecodedIdToken => {
    const request = ctx.switchToHttp().getRequest<Request & { user?: DecodedIdToken }>();
    if (!request.user) {
      throw new InternalServerErrorException('request.user not set — guard must run before this decorator');
    }
    return request.user;
  },
);
