import { User, Role } from '../prisma/generated/prisma/client';
import { CreateSessionRequest } from '../src/schema/session.schema';
import prisma from '../src/utils/prisma';
import * as userService from '../src/service/user.service';

// Deterministic UUIDv7 for test ids (e.g. uuid(1) -> 00000000-0000-7000-8000-000000000001)
const uuid = (n: number): string => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;

describe('USER SERVICE', () => {
    describe('FUNCTION getUserById', () => {
        // ARRANGE
        let findUniqueSpy: jest.SpyInstance;
        beforeEach(() => {
            findUniqueSpy = jest.spyOn(prisma.user, 'findUnique').mockResolvedValueOnce({
                id: uuid(1),
                email: 'test@test.com',
                role: Role.user,
                password: 'password',
                firstName: 'test',
                lastName: 'test',
                createdAt: new Date(),
                updatedAt: new Date()
            });
        });

        it('should call findUnique', async () => {
            // ACT
            await userService.getUserById(uuid(1));

            // ASSERT
            expect(findUniqueSpy).toHaveBeenCalled();
        });
    });

    describe('FUNCTION createUser', () => {
        it('should call create', async () => {
            // ARRANGE
            const createSpy = jest.spyOn(prisma.user, 'create').mockResolvedValueOnce({
                id: uuid(1),
                email: 'test@test.com',
                role: Role.user,
                password: 'password',
                firstName: 'test',
                lastName: 'test',
                createdAt: new Date(),
                updatedAt: new Date()
            });

            // ACT
            await userService.createUser({
                email: 'test@test.com',
                role: Role.user,
                password: 'password',
                firstName: 'test',
                lastName: 'test',
            });

            // ASSERT
            expect(createSpy).toHaveBeenCalled();
        });
    });

    describe('FUNCTION hashPassword', () => {
        it('should return a hash that is not the plaintext password', async () => {
            // ACT
            const hashedPassword: string = await userService.hashPassword('password');

            // ASSERT
            expect(hashedPassword).not.toBe('password');
            expect(hashedPassword).toHaveLength(60);
        });
    });

    describe('FUNCTION validateLogin', () => {
        // ARRANGE
        const plainTextPassword: string = 'password';
        let hashedPassword: string;
        let findUniqueSpy: jest.SpyInstance;

        beforeAll(async () => {
            hashedPassword = await userService.hashPassword(plainTextPassword);
        });

        beforeEach(() => {
            findUniqueSpy = jest.spyOn(prisma.user, 'findUnique').mockResolvedValue({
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

        it('should call findUnique', async () => {
            // ARRANGE
            const login: CreateSessionRequest['body'] = {
                email: 'test@test.com',
                password: plainTextPassword
            };

            // ACT
            await userService.validateLogin(login);

            // ASSERT
            expect(findUniqueSpy).toHaveBeenCalled();
        });

        describe('given valid email and password', () => {
            // ARRANGE
            const login: CreateSessionRequest['body'] = {
                email: 'test@test.com',
                password: plainTextPassword
            };

            it('should return the user', async () => {
                // ACT
                const user: User | null = await userService.validateLogin(login);

                // ASSERT
                expect(user?.id).toBe(uuid(1));
            });
        });

        describe('given valid email and invalid password', () => {
            // ARRANGE
            const login: CreateSessionRequest['body'] = {
                email: 'test@test.com',
                password: 'wrongpassword'
            };

            it('should return null', async () => {
                // ACT
                const user: User | null = await userService.validateLogin(login);

                // ASSERT
                expect(user).toBeNull();
            });
        });

        describe('given invalid email', () => {
            // ARRANGE
            const login: CreateSessionRequest['body'] = {
                email: 'fakeemail@test.com',
                password: plainTextPassword
            };
            beforeEach(() => {
                jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(null);
            });

            it('should return null', async () => {
                // ACT
                const user: User | null = await userService.validateLogin(login);

                // ASSERT
                expect(user).toBeNull();
            });
        });
    });
});
