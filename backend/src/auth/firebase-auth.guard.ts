import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { FirebaseAdminService } from './firebase-admin.service';

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  constructor(private readonly firebaseAdmin: FirebaseAdminService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const authHeader = request.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid Authorization header');
    }

    const token = authHeader.slice(7);

    try {
      const decoded: DecodedIdToken = await this.firebaseAdmin.verifyIdToken(token);
      (request as Request & { user?: DecodedIdToken }).user = decoded;
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new UnauthorizedException(`Invalid or expired Firebase token: ${message}`);
    }
  }
}
