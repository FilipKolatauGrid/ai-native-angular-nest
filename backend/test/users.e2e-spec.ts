import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { FirebaseAuthGuard } from './../src/auth/firebase-auth.guard';
import { FirebaseAdminService } from './../src/auth/firebase-admin.service';
import { PrismaService } from './../src/prisma/prisma.service';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { CanActivate, ExecutionContext } from '@nestjs/common';
import { User } from './../generated/prisma/client';

const mockDecodedToken: DecodedIdToken = {
  uid: 'e2e-test-uid',
  email: 'e2e@example.com',
  name: 'E2E Test User',
  picture: 'https://example.com/photo.jpg',
  aud: 'test-project',
  auth_time: 1234567890,
  exp: 9999999999,
  firebase: { identities: {}, sign_in_provider: 'google.com' },
  iat: 1234567890,
  iss: 'https://securetoken.google.com/test-project',
  sub: 'e2e-test-uid',
};

const mockUser: User = {
  id: 'db-id-e2e',
  firebaseUid: 'e2e-test-uid',
  email: 'e2e@example.com',
  displayName: 'E2E Test User',
  photoUrl: 'https://example.com/photo.jpg',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

class MockFirebaseAuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ user?: DecodedIdToken }>();
    request.user = mockDecodedToken;
    return true;
  }
}

const mockFirebaseAdminService = {
  verifyIdToken: jest.fn().mockResolvedValue(mockDecodedToken),
};

const mockPrismaService = {
  user: {
    upsert: jest.fn().mockResolvedValue(mockUser),
  },
};

describe('UsersController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(FirebaseAuthGuard)
      .useClass(MockFirebaseAuthGuard)
      .overrideProvider(FirebaseAdminService)
      .useValue(mockFirebaseAdminService)
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    jest.clearAllMocks();
    mockPrismaService.user.upsert.mockResolvedValue(mockUser);
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/users/me returns 200 with user data', () => {
    return request(app.getHttpServer())
      .get('/api/users/me')
      .expect(200)
      .expect((res) => {
        expect(res.body.firebaseUid).toBe('e2e-test-uid');
        expect(res.body.email).toBe('e2e@example.com');
        expect(res.body.displayName).toBe('E2E Test User');
        expect(res.body.id).toBe('db-id-e2e');
      });
  });

  it('GET /api/users/me calls findOrSync with correct Firebase claims', async () => {
    await request(app.getHttpServer())
      .get('/api/users/me')
      .expect(200);

    expect(mockPrismaService.user.upsert).toHaveBeenCalledWith({
      where: { firebaseUid: 'e2e-test-uid' },
      create: {
        firebaseUid: 'e2e-test-uid',
        email: 'e2e@example.com',
        displayName: 'E2E Test User',
        photoUrl: 'https://example.com/photo.jpg',
      },
      update: {
        email: 'e2e@example.com',
        displayName: 'E2E Test User',
        photoUrl: 'https://example.com/photo.jpg',
      },
    });
  });
});
