import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { FirebaseAuthGuard } from './firebase-auth.guard';
import { FirebaseAdminService } from './firebase-admin.service';
import type { DecodedIdToken } from 'firebase-admin/auth';

const mockDecodedToken: DecodedIdToken = {
  uid: 'test-uid-123',
  email: 'test@example.com',
  name: 'Test User',
  picture: 'https://example.com/photo.jpg',
  aud: 'test-project',
  auth_time: 1234567890,
  exp: 9999999999,
  firebase: { identities: {}, sign_in_provider: 'google.com' },
  iat: 1234567890,
  iss: 'https://securetoken.google.com/test-project',
  sub: 'test-uid-123',
};

const mockFirebaseAdminService = {
  verifyIdToken: jest.fn(),
};

function createMockExecutionContext(headers: Record<string, string>): ExecutionContext {
  const request = { headers };
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('FirebaseAuthGuard', () => {
  let guard: FirebaseAuthGuard;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FirebaseAuthGuard,
        {
          provide: FirebaseAdminService,
          useValue: mockFirebaseAdminService,
        },
      ],
    }).compile();

    guard = module.get<FirebaseAuthGuard>(FirebaseAuthGuard);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  describe('canActivate', () => {
    it('should return true and attach user when token is valid', async () => {
      mockFirebaseAdminService.verifyIdToken.mockResolvedValue(mockDecodedToken);

      const ctx = createMockExecutionContext({
        authorization: 'Bearer valid-firebase-token',
      });

      const result = await guard.canActivate(ctx);

      expect(result).toBe(true);
      expect(mockFirebaseAdminService.verifyIdToken).toHaveBeenCalledWith('valid-firebase-token');

      const request = ctx.switchToHttp().getRequest() as { user?: DecodedIdToken };
      expect(request.user).toEqual(mockDecodedToken);
    });

    it('should throw UnauthorizedException when Authorization header is missing', async () => {
      const ctx = createMockExecutionContext({});

      await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
      expect(mockFirebaseAdminService.verifyIdToken).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedException when Authorization header has wrong format', async () => {
      const ctx = createMockExecutionContext({
        authorization: 'Basic some-credentials',
      });

      await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
      expect(mockFirebaseAdminService.verifyIdToken).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedException when verifyIdToken fails', async () => {
      mockFirebaseAdminService.verifyIdToken.mockRejectedValue(new Error('Token expired'));

      const ctx = createMockExecutionContext({
        authorization: 'Bearer expired-token',
      });

      await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
    });

    it('should extract token correctly from Bearer scheme', async () => {
      mockFirebaseAdminService.verifyIdToken.mockResolvedValue(mockDecodedToken);

      const ctx = createMockExecutionContext({
        authorization: 'Bearer my-specific-token-value',
      });

      await guard.canActivate(ctx);

      expect(mockFirebaseAdminService.verifyIdToken).toHaveBeenCalledWith('my-specific-token-value');
    });
  });
});
