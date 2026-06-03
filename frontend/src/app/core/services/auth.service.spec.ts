import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';

// Mock firebase/auth
const mockAuth = { currentUser: null as any };
let capturedNextCallback: ((user: any) => void) | null = null;
let capturedErrorCallback: ((err: any) => void) | null = null;

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => mockAuth),
  onAuthStateChanged: vi.fn((auth: any, next: (user: any) => void, error: (err: any) => void) => {
    capturedNextCallback = next;
    capturedErrorCallback = error;
    return () => {};
  }),
  signInWithPopup: vi.fn(),
  GoogleAuthProvider: vi.fn(),
  signOut: vi.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    capturedNextCallback = null;
    capturedErrorCallback = null;
    TestBed.configureTestingModule({});
    service = TestBed.inject(AuthService);
  });

  it('starts with loading=true and user=null', () => {
    expect(service.loading()).toBe(true);
    expect(service.user()).toBeNull();
    expect(service.authenticated()).toBe(false);
  });

  it('sets user and loading=false when auth state resolves with user', () => {
    const mockUser = { uid: 'test-uid', email: 'test@example.com' };
    capturedNextCallback!(mockUser);
    expect(service.user()).toEqual(mockUser);
    expect(service.loading()).toBe(false);
    expect(service.authenticated()).toBe(true);
  });

  it('sets user=null and loading=false when auth state resolves with null', () => {
    capturedNextCallback!(null);
    expect(service.user()).toBeNull();
    expect(service.loading()).toBe(false);
    expect(service.authenticated()).toBe(false);
  });

  it('sets user=null and loading=false on auth error', () => {
    capturedErrorCallback!(new Error('auth failed'));
    expect(service.user()).toBeNull();
    expect(service.loading()).toBe(false);
  });
});
