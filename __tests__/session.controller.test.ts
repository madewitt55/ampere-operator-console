import * as sessionService from '../src/service/session.service';
import * as userService from '../src/service/user.service';
import { Role, Session, User } from '../prisma/generated/prisma/client';
import supertest from 'supertest';
import createServer from '../src/utils/create_server';
import { CreateSessionRequest } from '../src/schema/session.schema';

jest.mock('../src/middleware/require_user');
import { requireUser } from '../src/middleware/require_user';
jest.mock('../src/middleware/require_admin');
import { requireAdmin } from '../src/middleware/require_admin';

// Deterministic UUIDv7 for test ids (e.g. uuid(1) -> 00000000-0000-7000-8000-000000000001)
const uuid = (n: number): string => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;

const app = createServer();

// Bypass requireUser / requireAdmin with a logged in user of given role
const loginAs = (role: Role) => (req: any, res: any, next: any) => {
    res.locals.user = {
        id: uuid(1),
        email: 'test@test.com',
        firstName: 'test',
        lastName: 'test',
        role,
        createdAt: new Date(),
        updatedAt: new Date(),
        session: uuid(1)
    };
    next();
};

const testUser: User = {
    email: 'test@test.com',
    password: 'password',
    firstName: 'test',
    lastName: 'test',
    id: uuid(2),
    role: Role.user,
    createdAt: new Date(),
    updatedAt: new Date()
};

const testSession = (id: string, user: string): Session => ({
    id,
    user,
    isValid: true,
    userClient: null,
    createdAt: new Date(),
    updatedAt: new Date()
});

describe('SESSION CONTROLLER', () => {
    describe('ROUTE POST /api/sessions', () => {
        // ARRANGE
        const ENDPOINT: string = '/api/sessions';
        const sessionInput: CreateSessionRequest['body'] = {
            email: 'test@test.com',
            password: 'password',
        };

        describe('given a valid login', () => {
            // ARRANGE
            beforeEach(() => {
                jest.spyOn(userService, 'getUserById').mockResolvedValue({
                    email: 'test@test.com',
                    password: 'password',
                    firstName: 'test',
                    lastName: 'test',
                    id: uuid(1),
                    role: Role.user,
                    createdAt: new Date(),
                    updatedAt: new Date()
                });
                jest.spyOn(sessionService, 'createSession').mockResolvedValue({
                    id: uuid(1),
                    user: uuid(1),
                    isValid: true,
                    userClient: null,
                    createdAt: new Date(),
                    updatedAt: new Date()
                });
            });

            it('should return status 201 with an access and refresh token', async () => {
                // ACT
                const result = (await supertest(app).post(ENDPOINT).send(sessionInput));

                // ASSERT
                expect(result.statusCode).toBe(201);
                expect(typeof result.body?.accessToken).toBe('string');
                expect(typeof result.body?.refreshToken).toBe('string');
            });
        });
        describe('given an invalid login', () => {
            // ARRANGE
            beforeEach(() => {
                jest.spyOn(sessionService, 'createSession').mockResolvedValue(null);
            });

            it('should return status 401', async () => {
                // ACT
                const result: number = (await supertest(app).post(ENDPOINT).send(sessionInput))
                .statusCode;

                // ASSERT
                expect(result).toBe(401);
            });
        });
        describe('given no email', () => {
            it('should return status 400', async () => {
                // ACT
                const result: number = (await supertest(app).post(ENDPOINT).send({password: 'password'}))
                .statusCode;

                // ASSERT
                expect(result).toBe(400);
            });
        });
    });

    describe('ROUTE DELETE /api/sessions/:sessionId', () => {
        // ARRANGE
        const ENDPOINT = (sessionId: string): string => `/api/sessions/${sessionId}`;
        let invalidateSessionSpy: jest.SpyInstance;

        beforeEach(() => {
            invalidateSessionSpy = jest.spyOn(sessionService, 'invalidateSession')
                .mockResolvedValue({...testSession(uuid(5), uuid(1)), isValid: false});
        });

        describe('given the user is logged in', () => {
            // ARRANGE
            beforeEach(() => {
                (requireUser as jest.Mock).mockImplementation(loginAs(Role.user));
            });

            describe('given their own session', () => {
                // ARRANGE
                beforeEach(() => {
                    jest.spyOn(sessionService, 'getSessionById').mockResolvedValue(testSession(uuid(5), uuid(1)));
                });

                it('should return status 204 and invalidate the session', async () => {
                    // ACT
                    const result: number = (await supertest(app).delete(ENDPOINT(uuid(5))))
                    .statusCode;

                    // ASSERT
                    expect(result).toBe(204);
                    expect(invalidateSessionSpy).toHaveBeenCalledWith(uuid(5));
                });
            });
            describe('given another user\'s session', () => {
                // ARRANGE
                beforeEach(() => {
                    jest.spyOn(sessionService, 'getSessionById').mockResolvedValue(testSession(uuid(6), uuid(2)));
                });

                it('should return status 403 and NOT invalidate the session', async () => {
                    // ACT
                    const result: number = (await supertest(app).delete(ENDPOINT(uuid(6))))
                    .statusCode;

                    // ASSERT
                    expect(result).toBe(403);
                    expect(invalidateSessionSpy).not.toHaveBeenCalled();
                });
            });
            describe('given a nonexistent session', () => {
                // ARRANGE
                beforeEach(() => {
                    jest.spyOn(sessionService, 'getSessionById').mockResolvedValue(null);
                });

                it('should return status 404', async () => {
                    // ACT
                    const result: number = (await supertest(app).delete(ENDPOINT(uuid(99))))
                    .statusCode;

                    // ASSERT
                    expect(result).toBe(404);
                });
            });
        });

        describe('given the user is logged in as an admin', () => {
            // ARRANGE
            beforeEach(() => {
                (requireUser as jest.Mock).mockImplementation(loginAs(Role.admin));
                jest.spyOn(sessionService, 'getSessionById').mockResolvedValue(testSession(uuid(6), uuid(2)));
            });

            it('should return status 204 for another user\'s session', async () => {
                // ACT
                const result: number = (await supertest(app).delete(ENDPOINT(uuid(6))))
                .statusCode;

                // ASSERT
                expect(result).toBe(204);
                expect(invalidateSessionSpy).toHaveBeenCalledWith(uuid(6));
            });
        });
    });

    describe('ROUTE GET /api/users/:userId/sessions', () => {
        // ARRANGE
        const ENDPOINT = (userId: string): string => `/api/users/${userId}/sessions`;

        describe('given the user is logged in as an admin', () => {
            // ARRANGE
            beforeEach(() => {
                (requireAdmin as jest.Mock).mockImplementation(loginAs(Role.admin));
            });

            describe('given an existing userId', () => {
                // ARRANGE
                beforeEach(() => {
                    jest.spyOn(userService, 'getUserById').mockResolvedValue(testUser);
                    jest.spyOn(sessionService, 'getUserSessions').mockResolvedValue([testSession(uuid(6), uuid(2))]);
                });

                it('should return status 200 with the sessions', async () => {
                    // ACT
                    const result = await supertest(app).get(ENDPOINT(uuid(2)));

                    // ASSERT
                    expect(result.statusCode).toBe(200);
                    expect(result.body).toHaveLength(1);
                });
            });
            describe('given a nonexistent userId', () => {
                // ARRANGE
                beforeEach(() => {
                    jest.spyOn(userService, 'getUserById').mockResolvedValue(null);
                });

                it('should return status 404', async () => {
                    // ACT
                    const result: number = (await supertest(app).get(ENDPOINT(uuid(99))))
                    .statusCode;

                    // ASSERT
                    expect(result).toBe(404);
                });
            });
        });
    });

    describe('ROUTE DELETE /api/users/:userId/sessions', () => {
        // ARRANGE
        const ENDPOINT = (userId: string): string => `/api/users/${userId}/sessions`;

        describe('given the user is logged in as an admin', () => {
            // ARRANGE
            let invalidateUserSessionsSpy: jest.SpyInstance;
            beforeEach(() => {
                (requireAdmin as jest.Mock).mockImplementation(loginAs(Role.admin));
                invalidateUserSessionsSpy = jest.spyOn(sessionService, 'invalidateUserSessions').mockResolvedValue(2);
            });

            describe('given an existing userId', () => {
                // ARRANGE
                beforeEach(() => {
                    jest.spyOn(userService, 'getUserById').mockResolvedValue(testUser);
                });

                it('should return status 204 and invalidate the sessions', async () => {
                    // ACT
                    const result: number = (await supertest(app).delete(ENDPOINT(uuid(2))))
                    .statusCode;

                    // ASSERT
                    expect(result).toBe(204);
                    expect(invalidateUserSessionsSpy).toHaveBeenCalledWith(uuid(2));
                });
            });
            describe('given a nonexistent userId', () => {
                // ARRANGE
                beforeEach(() => {
                    jest.spyOn(userService, 'getUserById').mockResolvedValue(null);
                });

                it('should return status 404 and NOT invalidate any sessions', async () => {
                    // ACT
                    const result: number = (await supertest(app).delete(ENDPOINT(uuid(99))))
                    .statusCode;

                    // ASSERT
                    expect(result).toBe(404);
                    expect(invalidateUserSessionsSpy).not.toHaveBeenCalled();
                });
            });
        });
    });
});
