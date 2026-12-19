import 'reflect-metadata';
import {
  type INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { AuthenticationModule, PasswordHasher } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Role as RoleEnum } from '../src/config/roles.enum.js';
import { AuthController } from '../src/modules/auth/controllers/auth.controller.js';
import { TokensController } from '../src/modules/auth/controllers/tokens.controller.js';
import type { AuthUserResponseDTO } from '../src/modules/auth/dto/auth-user-response.dto.js';
import type { AuthenticatedUserDTO } from '../src/modules/auth/dto/authenticated-user.dto.js';
import { Permission } from '../src/modules/auth/entities/permission.entity.js';
import { Role } from '../src/modules/auth/entities/role.entity.js';
import { RbacGuard } from '../src/modules/auth/guards/rbac.guard.js';
import { JwtAuthProvider } from '../src/modules/auth/providers/jwt-auth.provider.js';
import { SessionAuthProvider } from '../src/modules/auth/providers/session-auth.provider.js';
import { AuthService } from '../src/modules/auth/services/auth.service.js';
import { CredentialsService } from '../src/modules/auth/services/credentials.service.js';
import { TokensService } from '../src/modules/auth/services/tokens.service.js';
import { User } from '../src/modules/user.entity.js';

const TEST_JWT_SECRET = 'test-only-hs256-secret-key-at-least-32-bytes-long!';

const studentUser: AuthUserResponseDTO = {
  id: 'student-user-1',
  username: 'selam.tadesse',
  firstName: 'Selam',
  fathersName: 'Tadesse',
  grandFathersname: 'Bekele',
  role: RoleEnum.STUDENT,
  email: 'selam@example.edu.et',
  isActive: true,
};

const studentAuthUser: AuthenticatedUserDTO = {
  id: studentUser.id,
  isActive: true,
  role: RoleEnum.STUDENT,
};

describe('Auth HTTP integration (e2e)', () => {
  let app: INestApplication<App>;

  const credentialsMock = {
    verifyCredentials: vi.fn((username: string, password: string) => {
      if (username === 'selam.tadesse' && password === 'Password1!') {
        return Promise.resolve(studentUser);
      }
      return Promise.reject(
        new UnauthorizedException('Invalid username or password'),
      );
    }),
    findActiveUserById: vi.fn((id: string) =>
      Promise.resolve(id === studentUser.id ? studentAuthUser : null),
    ),
    registerUser: vi.fn(() => Promise.resolve(studentUser)),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        AuthenticationModule.forRoot({
          session: {
            idleTtl: '15m',
            absoluteTtl: '7d',
            cookie: { secure: false },
          },
          accessToken: {
            key: TEST_JWT_SECRET,
            ttl: '15m',
          },
        }),
      ],
      controllers: [AuthController, TokensController],
      providers: [
        AuthService,
        TokensService,
        SessionAuthProvider,
        JwtAuthProvider,
        RbacGuard,
        { provide: CredentialsService, useValue: credentialsMock },
        { provide: getRepositoryToken(User), useValue: {} },
        { provide: getRepositoryToken(Role), useValue: {} },
        { provide: getRepositoryToken(Permission), useValue: {} },
      ],
    })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects unauthenticated access to /auth/me with 401', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
  });

  it('returns generic 401 message for invalid login credentials', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'selam.tadesse', password: 'wrong' })
      .expect(401);

    expect(res.body).toMatchObject({
      message: 'Invalid username or password',
    });
  });

  it('completes session login -> /auth/me -> RBAC 403 -> logout -> 401 flow', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'selam.tadesse', password: 'Password1!' })
      .expect(200);

    expect(loginRes.body).toEqual({ user: studentUser });
    const setCookieHeader = loginRes.headers['set-cookie'];
    const cookie = Array.isArray(setCookieHeader)
      ? setCookieHeader[0]
      : setCookieHeader;
    expect(cookie).toBeDefined();

    const meRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie!)
      .expect(200);
    expect(meRes.body).toEqual(studentAuthUser);

    // Student lacks users:create, so /auth/register must return 403 Forbidden
    await request(app.getHttpServer())
      .post('/auth/register')
      .set('Cookie', cookie!)
      .send({})
      .expect(403);

    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', cookie!)
      .expect(204);

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie!)
      .expect(401);
  });

  it('issues, authenticates, rotates, and detects reuse of Bearer JWT refresh tokens', async () => {
    const issueRes = await request(app.getHttpServer())
      .post('/auth/token')
      .send({ username: 'selam.tadesse', password: 'Password1!' })
      .expect(200);

    const { accessToken, refreshToken } = issueRes.body as {
      accessToken: string;
      refreshToken: string;
    };
    expect(accessToken).toBeTruthy();
    expect(refreshToken).toBeTruthy();

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    const refreshRes = await request(app.getHttpServer())
      .post('/auth/token/refresh')
      .send({ refreshToken })
      .expect(200);

    const rotated = refreshRes.body as { refreshToken: string };
    expect(rotated.refreshToken).not.toBe(refreshToken);

    // Reusing the already-rotated refresh token must fail with 401
    await request(app.getHttpServer())
      .post('/auth/token/refresh')
      .send({ refreshToken })
      .expect(401);
  });
});
