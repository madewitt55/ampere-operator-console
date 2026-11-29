import * as userService from '../src/service/user.service';
import * as sessionService from '../src/service/session.service';
import { Role, Prisma } from '../prisma/generated/prisma/client';
import supertest from 'supertest';
import { CreateUserRequest } from '../src/schema/user.schema';
import createServer from '../src/utils/create_server';

jest.mock('../src/middleware/require_user');
import { requireUser } from '../src/middleware/require_user';
jest.mock('../src/middleware/require_admin');
import { requireAdmin } from '../src/middleware/require_admin';

// Deterministic UUIDv7 for test ids (e.g. uuid(1) -> 00000000-0000-7000-8000-000000000001)
const uuid = (n: number): string => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;

const app = createServer();

describe('USER CONTROLLER', () => {
    describe('ROUTE POST /api/users', () => {
        // ARRANGE
        const ENDPOINT: string = '/api/users';
        const userInput: CreateUserRequest['body'] = {
            email: 'test@test.com',
            password: 'password',
            firstName: 'test',
            lastName: 'test',
        };

        describe('given the user is not logged in', () => {
            // ARRANGE
            beforeEach(() => {
                // Use real requireAdmin
                const actual = jest.requireActual('../src/middleware/require_admin');
                (requireAdmin as jest.Mock).mockImplementation(actual.requireAdmin);
            });

            it('should return status 401', async () => {
                // ACT
                const result: number = (await supertest(app).post(ENDPOINT).send(userInput))
                .statusCode;

                // ASSERT
                expect(result).toBe(401);
            });
        });

        describe('given the user is logged in but not an admin', () => {
            // ARRANGE
            beforeEach(() => {
                // Use real requireAdmin with a logged in non-admin user
                const actual = jest.requireActual('../src/middleware/require_admin');
                (requireAdmin as jest.Mock).mockImplementation((req, res, next) => {
                    res.locals.user = {id: uuid(1), role: Role.user, session: uuid(1)};
                    return actual.requireAdmin(req, res, next);
                });
                jest.spyOn(sessionService, 'getSessionUser').mockResolvedValue({
                    ...userInput,
                    id: uuid(1),
                    role: Role.user,
                    createdAt: new Date(),
                    updatedAt: new Date()
                });
            });

            it('should return status 403 and NOT create the user', async () => {
                // ARRANGE
                const createUserSpy = jest.spyOn(userService, 'createUser');

                // ACT
                const result: number = (await supertest(app).post(ENDPOINT).send(userInput))
                .statusCode;

                // ASSERT
                expect(result).toBe(403);
                expect(createUserSpy).not.toHaveBeenCalled();
            });
        });

        describe('given the user is an admin', () => {
            // Bypass requireAdmin
            beforeEach(() => {
                (requireAdmin as jest.Mock).mockImplementation((req, res, next) => next());
            });

            describe('given a unique email', () => {
                // ARRANGE
                beforeEach(() => {
                    jest.spyOn(userService, 'createUser').mockResolvedValue({
                        ...userInput,
                        id: uuid(1),
                        role: Role.user,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    });
                });

                it('should return status 201 without the password', async () => {
                    // ACT
                    const result = await supertest(app).post(ENDPOINT).send(userInput);

                    // ASSERT
                    expect(result.statusCode).toBe(201);
                    expect(result.body.password).toBeUndefined();
                });

                it('should create the user with title case names', async () => {
                    // ARRANGE
                    const createUserSpy = jest.spyOn(userService, 'createUser');

                    // ACT
                    await supertest(app).post(ENDPOINT).send(userInput);

                    // ASSERT
                    expect(createUserSpy).toHaveBeenCalledWith(expect.objectContaining({
                        firstName: 'Test',
                        lastName: 'Test'
                    }));
                });
            });
            describe('given a duplicate email', () => {
                // ARRANGE
                beforeEach(() => {
                    // Error format thrown by the pg driver adapter
                    jest.spyOn(userService, 'createUser').mockRejectedValue(new Prisma.PrismaClientKnownRequestError(
                        '',
                        {
                            code: 'P2002',
                            meta: {
                                driverAdapterError: {
                                    cause: {
                                        kind: 'UniqueConstraintViolation',
                                        constraint: {index: 'users_email_key'}
                                    }
                                },
                                table: 'users'
                            },
                            clientVersion: '',
                        }
                    ));
                });

                it('should return status 409 with the duplicate field', async () => {
                    // ACT
                    const result = await supertest(app).post(ENDPOINT).send(userInput);

                    // ASSERT
                    expect(result.statusCode).toBe(409);
                    expect(result.body.message).toBe('email already taken');
                });
            });
            describe('given invalid user data', () => {
                it('should return status 400 with a descriptive message', async () => {
                    // ACT
                    const result = await supertest(app).post(ENDPOINT).send({
                        ...userInput, email: 'notanemail'
                    });

                    // ASSERT
                    expect(result.statusCode).toBe(400);
                    expect(result.body[0].message).toBe('Email must be a valid email address (e.g. name@example.com).');
                });
            });
            describe('given a field that is not allowed', () => {
                it('should return status 400 naming the field', async () => {
                    // ACT
                    const result = await supertest(app).post(ENDPOINT).send({
                        ...userInput, role: 'admin'
                    });

                    // ASSERT
                    expect(result.statusCode).toBe(400);
                    expect(result.body[0].message).toBe('role is not an allowed field.');
                });
            });
        });
    });
    describe('ROUTE GET /api/users/:userId', () => {
        const ENDPOINT = (userId: string): string => `/api/users/${userId}`;

        describe('given the user is logged in', () => {
            // Bypass requireUser
            beforeEach(() => {
                (requireUser as jest.Mock).mockImplementation((req, res, next) => {
                    res.locals.user = {
                        id: uuid(1),
                        email: 'test@test.com',
                        firstName: 'test',
                        lastName: 'test',
                        role: Role.user,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        session: uuid(1)
                    };
                    next();
                });
            });

            describe('given an existing userId', () => {
                // ARRANGE
                beforeEach(() => {
                    jest.spyOn(userService, 'getUserById').mockResolvedValueOnce({
                        email: 'test@test.com',
                        password: 'password',
                        firstName: 'test',
                        lastName: 'test',
                        id: uuid(1),
                        role: Role.user,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    });
                });

                it('should return status 200', async () => {
                    // ACT
                    const result: number = (await supertest(app).get(ENDPOINT(uuid(1))))
                    .statusCode;

                    // ASSERT
                    expect(result).toBe(200);
                });
            });
            describe('given a nonexistent userId', () => {
                // ARRANGE
                beforeEach(() => {
                    jest.spyOn(userService, 'getUserById').mockResolvedValueOnce(null);
                });

                it('should return status 404', async () => {
                    // ACT
                    const result: number = (await supertest(app).get(ENDPOINT(uuid(1))))
                    .statusCode;

                    // ASSERT
                    expect(result).toBe(404);
                });
            });
            describe('given a userId that is not the logged in user', () => {
                it('should return status 403', async () => {
                    // ARRANGE
                    const getUserByIdSpy = jest.spyOn(userService, 'getUserById');

                    // ACT
                    const result: number = (await supertest(app).get(ENDPOINT(uuid(2))))
                    .statusCode;

                    // ASSERT
                    expect(result).toBe(403);
                    expect(getUserByIdSpy).not.toHaveBeenCalled();
                });
            });
            describe('given their own userId in uppercase', () => {
                // ARRANGE
                beforeEach(() => {
                    jest.spyOn(userService, 'getUserById').mockResolvedValueOnce({
                        email: 'test@test.com',
                        password: 'password',
                        firstName: 'test',
                        lastName: 'test',
                        id: uuid(1),
                        role: Role.user,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    });
                });

                it('should return status 200', async () => {
                    // ACT
                    const result: number = (await supertest(app).get(ENDPOINT(uuid(1).toUpperCase())))
                    .statusCode;

                    // ASSERT
                    expect(result).toBe(200);
                });
            });
            describe('given a userId that is not a UUID', () => {
                it('should return status 400 with a descriptive message', async () => {
                    // ACT
                    const result = await supertest(app).get(ENDPOINT('1'));

                    // ASSERT
                    expect(result.statusCode).toBe(400);
                    expect(result.body[0].message).toBe('userId must be a valid UUID (e.g. 0194f3a2-7c1e-7b3d-9a5f-2e8c4d6b1a90).');
                });
            });
        });

        describe('given the user is logged in as an admin', () => {
            // Bypass requireUser
            beforeEach(() => {
                (requireUser as jest.Mock).mockImplementation((req, res, next) => {
                    res.locals.user = {
                        id: uuid(1),
                        email: 'admin@test.com',
                        firstName: 'test',
                        lastName: 'test',
                        role: Role.admin,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        session: uuid(1)
                    };
                    next();
                });
            });

            describe('given an existing userId that is not the logged in user', () => {
                // ARRANGE
                beforeEach(() => {
                    jest.spyOn(userService, 'getUserById').mockResolvedValueOnce({
                        email: 'test@test.com',
                        password: 'password',
                        firstName: 'test',
                        lastName: 'test',
                        id: uuid(2),
                        role: Role.user,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    });
                });

                it('should return status 200 with the user', async () => {
                    // ACT
                    const result = await supertest(app).get(ENDPOINT(uuid(2)));

                    // ASSERT
                    expect(result.statusCode).toBe(200);
                    expect(result.body.id).toBe(uuid(2));
                    expect(result.body.password).toBeUndefined();
                });
            });
            describe('given a nonexistent userId', () => {
                // ARRANGE
                beforeEach(() => {
                    jest.spyOn(userService, 'getUserById').mockResolvedValueOnce(null);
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
});
