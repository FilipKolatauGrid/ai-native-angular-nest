import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';
import { User } from '../../generated/prisma/client';

const mockUser: User = {
  id: 'test-id-123',
  firebaseUid: 'firebase-uid-abc',
  email: 'test@example.com',
  displayName: 'Test User',
  photoUrl: 'https://example.com/photo.jpg',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

const mockPrismaService = {
  user: {
    upsert: jest.fn(),
  },
};

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOrSync', () => {
    it('should upsert and return the user', async () => {
      mockPrismaService.user.upsert.mockResolvedValue(mockUser);

      const result = await service.findOrSync(
        'firebase-uid-abc',
        'test@example.com',
        'Test User',
        'https://example.com/photo.jpg',
      );

      expect(result).toEqual(mockUser);
      expect(mockPrismaService.user.upsert).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.user.upsert).toHaveBeenCalledWith({
        where: { firebaseUid: 'firebase-uid-abc' },
        create: {
          firebaseUid: 'firebase-uid-abc',
          email: 'test@example.com',
          displayName: 'Test User',
          photoUrl: 'https://example.com/photo.jpg',
        },
        update: {
          email: 'test@example.com',
          displayName: 'Test User',
          photoUrl: 'https://example.com/photo.jpg',
        },
      });
    });

    it('should handle null displayName and photoUrl', async () => {
      const userWithNulls: User = { ...mockUser, displayName: null, photoUrl: null };
      mockPrismaService.user.upsert.mockResolvedValue(userWithNulls);

      const result = await service.findOrSync(
        'firebase-uid-abc',
        'test@example.com',
        null,
        null,
      );

      expect(result).toEqual(userWithNulls);
      expect(mockPrismaService.user.upsert).toHaveBeenCalledWith({
        where: { firebaseUid: 'firebase-uid-abc' },
        create: {
          firebaseUid: 'firebase-uid-abc',
          email: 'test@example.com',
          displayName: null,
          photoUrl: null,
        },
        update: {
          email: 'test@example.com',
          displayName: null,
          photoUrl: null,
        },
      });
    });

    it('should always mirror Firebase claims (upsert on every call)', async () => {
      mockPrismaService.user.upsert.mockResolvedValue(mockUser);

      await service.findOrSync('firebase-uid-abc', 'test@example.com', 'Test User', null);
      await service.findOrSync('firebase-uid-abc', 'updated@example.com', 'Updated Name', null);

      expect(mockPrismaService.user.upsert).toHaveBeenCalledTimes(2);
    });
  });
});
