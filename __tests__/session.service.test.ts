import { CreateSessionRequest } from '../src/schema/session.schema';
import prisma from '../src/utils/prisma';
import { Role, Session, User } from '../prisma/generated/prisma/client';

import * as sessionService from '../src/service/session.service';
import * as userService from '../src/service/user.service';
import { hashPassword } from '../src/service/user.service';

// Deterministic UUIDv7 for test ids (e.g. uuid(1) -> 00000000-0000-7000-8000-000000000001)
const uuid = (n: number): string => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;

describe('SESSION SERVICE', () => {
    describe('FUNCTION createSession', () => {
        // ARRANGE
        const plainTextPassword: string = 'password';
        let hashedPassword: string;
        let createSpy: jest.SpyInstance;

        beforeAll(async () => {
            hashedPassword = await hashPassword(plainTextPassword);
        });

        beforeEach(() => {
            createSpy = jest.spyOn(prisma.session, 'create').mockResolvedValue({
                id: uuid(1),
                user: uuid(1),
                userClient: null,
                isValid: true,
                createdAt: new Date(),
                updatedAt: new Date()
            });
        });

        describe('given valid login', () => {
            // ARRANGE
            const login: CreateSessionRequest['body'] = {
                email: 'test@test.com',
                password: plainTextPassword
            };
            beforeEach(() => {
                jest.spyOn(prisma.user, 'findUnique').mockResolvedValue({
                    id: uuid(1),
                    email: 'test@test.com',
                    role: Role.user,
                    password: hashedPassword,
                    firstName: 'test',
                    lastName: 'test',
                    createdAt: new Date(),
                    updatedAt: new Date()
                });
            });

            it('should call create', async () => {
                // ACT
                await sessionService.createSession(login);

                // ASSERT
                expect(createSpy).toHaveBeenCalled();
            });

            it('should return the session', async () => {
                // ACT
                const session: Session | null = await sessionService.createSession(login);

                // ASSERT
                expect(session?.id).toBe(uuid(1));
            });
        });

        describe('given invalid login', () => {
            // ARRANGE
            const login: CreateSessionRequest['body'] = {
                email: 'fakeemail@test.com',
                password: plainTextPassword
            };
            beforeEach(() => {
                jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(null);
            });

            it('should NOT call create', async () => {
                // ACT
                await sessionService.createSession(login);

                // ASSERT
                expect(createSpy).not.toHaveBeenCalled();
            });

            it('should return null', async () => {
                // ACT
                const session: Session | null = await sessionService.createSession(login);

                // ASSERT
                expect(session).toBeNull();
            });
        });
    });

    describe('FUNCTION signJwt / verifyJwt', () => {
        describe('given a valid token', () => {
            it('should decode the payload', () => {
                // ARRANGE
                const token: string | null = sessionService.signJwt({id: uuid(1)}, {expiresIn: 60});

                // ACT
                const result = sessionService.verifyJwt(token as string);

                // ASSERT
                expect(result?.isValid).toBe(true);
                expect(result?.decoded.id).toBe(uuid(1));
            });
        });

        describe('given an expired token', () => {
            it('should be invalid and expired', () => {
                // ARRANGE
                const token: string | null = sessionService.signJwt({id: uuid(1)}, {expiresIn: -1});

                // ACT
                const result = sessionService.verifyJwt(token as string);

                // ASSERT
                expect(result?.isValid).toBe(false);
                expect(result?.expired).toBe(true);
            });
        });
    });

    describe('FUNCTION getSessionUser', () => {
        // ARRANGE
        const user = {
            id: uuid(1),
            email: 'test@test.com',
            role: Role.user,
            password: 'password',
            firstName: 'test',
            lastName: 'test',
            createdAt: new Date(),
            updatedAt: new Date()
        };
        const session = {
            id: uuid(1),
            user: uuid(1),
            userClient: null,
            isValid: true,
            createdAt: new Date(),
            updatedAt: new Date()
        };

        beforeEach(() => {
            jest.spyOn(userService, 'getUserById').mockResolvedValue(user);
        });

        describe('given a valid session belonging to the user', () => {
            // ARRANGE
            beforeEach(() => {
                jest.spyOn(prisma.session, 'findUnique').mockResolvedValue(session);
            });

            it('should return the user', async () => {
                // ACT
                const result: User | null = await sessionService.getSessionUser(uuid(1), uuid(1));

                // ASSERT
                expect(result?.id).toBe(uuid(1));
            });
        });

        describe('given an invalidated session', () => {
            // ARRANGE
            beforeEach(() => {
                jest.spyOn(prisma.session, 'findUnique').mockResolvedValue({...session, isValid: false});
            });

            it('should return null', async () => {
                // ACT
                const result: User | null = await sessionService.getSessionUser(uuid(1), uuid(1));

                // ASSERT
                expect(result).toBeNull();
            });
        });

        describe('given a nonexistent session', () => {
            // ARRANGE
            beforeEach(() => {
                jest.spyOn(prisma.session, 'findUnique').mockResolvedValue(null);
            });

            it('should return null', async () => {
                // ACT
                const result: User | null = await sessionService.getSessionUser(uuid(1), uuid(1));

                // ASSERT
                expect(result).toBeNull();
            });
        });

        describe('given a session belonging to another user', () => {
            // ARRANGE
            beforeEach(() => {
                jest.spyOn(prisma.session, 'findUnique').mockResolvedValue({...session, user: uuid(2)});
            });

            it('should return null', async () => {
                // ACT
                const result: User | null = await sessionService.getSessionUser(uuid(1), uuid(1));

                // ASSERT
                expect(result).toBeNull();
            });
        });
    });

    describe('FUNCTION getUserSessions', () => {
        it('should call findMany for the user', async () => {
            // ARRANGE
            const findManySpy = jest.spyOn(prisma.session, 'findMany').mockResolvedValue([]);

            // ACT
            await sessionService.getUserSessions(uuid(1));

            // ASSERT
            expect(findManySpy).toHaveBeenCalledWith(expect.objectContaining({
                where: {user: uuid(1)}
            }));
        });
    });

    describe('FUNCTION invalidateSession', () => {
        it('should set isValid to false', async () => {
            // ARRANGE
            const updateSpy = jest.spyOn(prisma.session, 'update').mockResolvedValue({
                id: uuid(1),
                user: uuid(1),
                userClient: null,
                isValid: false,
                createdAt: new Date(),
                updatedAt: new Date()
            });

            // ACT
            await sessionService.invalidateSession(uuid(1));

            // ASSERT
            expect(updateSpy).toHaveBeenCalledWith({
                where: {id: uuid(1)},
                data: {isValid: false}
            });
        });
    });

    describe('FUNCTION invalidateUserSessions', () => {
        it('should invalidate all valid sessions of the user', async () => {
            // ARRANGE
            const updateManySpy = jest.spyOn(prisma.session, 'updateMany').mockResolvedValue({count: 2});

            // ACT
            const count: number = await sessionService.invalidateUserSessions(uuid(1));

            // ASSERT
            expect(count).toBe(2);
            expect(updateManySpy).toHaveBeenCalledWith({
                where: {user: uuid(1), isValid: true},
                data: {isValid: false}
            });
        });
    });
});
