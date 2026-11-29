import * as sessionService from '../src/service/session.service';
import { Role } from '../prisma/generated/prisma/client';
import { Request, Response, NextFunction } from 'express';
import { requireAdmin } from '../src/middleware/require_admin';

// Deterministic UUIDv7 for test ids (e.g. uuid(1) -> 00000000-0000-7000-8000-000000000001)
const uuid = (n: number): string => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;

describe('REQUIRE ADMIN MIDDLEWARE', () => {
    // ARRANGE
    const user = {
        id: uuid(1),
        email: 'test@test.com',
        password: 'password',
        firstName: 'test',
        lastName: 'test',
        createdAt: new Date(),
        updatedAt: new Date()
    };
    let res: Response;
    let next: NextFunction;

    beforeEach(() => {
        res = {
            locals: {user: {id: uuid(1), session: uuid(1)}},
            status: jest.fn().mockReturnThis(),
            send: jest.fn().mockReturnThis()
        } as unknown as Response;
        next = jest.fn();
    });

    describe('given no logged in user', () => {
        it('should return status 401', async () => {
            // ARRANGE
            res.locals = {};

            // ACT
            await requireAdmin({} as Request, res, next);

            // ASSERT
            expect(res.status).toHaveBeenCalledWith(401);
            expect(next).not.toHaveBeenCalled();
        });
    });

    describe('given an access token without a session', () => {
        it('should return status 401', async () => {
            // ARRANGE
            res.locals = {user: {id: uuid(1)}};

            // ACT
            await requireAdmin({} as Request, res, next);

            // ASSERT
            expect(res.status).toHaveBeenCalledWith(401);
            expect(next).not.toHaveBeenCalled();
        });
    });

    describe('given an invalidated session or a user that no longer exists', () => {
        // ARRANGE
        let getSessionUserSpy: jest.SpyInstance;
        beforeEach(() => {
            getSessionUserSpy = jest.spyOn(sessionService, 'getSessionUser').mockResolvedValue(null);
        });

        it('should return status 401', async () => {
            // ACT
            await requireAdmin({} as Request, res, next);

            // ASSERT
            expect(getSessionUserSpy).toHaveBeenCalledWith(uuid(1), uuid(1));
            expect(res.status).toHaveBeenCalledWith(401);
            expect(next).not.toHaveBeenCalled();
        });
    });

    describe('given a non-admin user', () => {
        // ARRANGE
        beforeEach(() => {
            jest.spyOn(sessionService, 'getSessionUser').mockResolvedValue({...user, role: Role.user});
        });

        it('should return status 403', async () => {
            // ACT
            await requireAdmin({} as Request, res, next);

            // ASSERT
            expect(res.status).toHaveBeenCalledWith(403);
            expect(next).not.toHaveBeenCalled();
        });
    });

    describe('given an admin user', () => {
        // ARRANGE
        beforeEach(() => {
            jest.spyOn(sessionService, 'getSessionUser').mockResolvedValue({...user, role: Role.admin});
        });

        it('should call next', async () => {
            // ACT
            await requireAdmin({} as Request, res, next);

            // ASSERT
            expect(next).toHaveBeenCalled();
            expect(res.status).not.toHaveBeenCalled();
            expect(res.locals.user.role).toBe(Role.admin);
            expect(res.locals.user.session).toBe(uuid(1));
            expect(res.locals.user.password).toBeUndefined();
        });
    });
});
