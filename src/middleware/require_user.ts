import {Request, Response, NextFunction} from 'express';
import { getSessionUser } from '../service/session.service';
import { User } from '../../prisma/generated/prisma/client';
import { omit } from 'lodash';

/**
 * Requires a valid, logged in user stored in `res.locals.user`
 *
 * The access token's session must still be valid, so invalidating a session revokes access immediately.
 * On success, `res.locals.user` is replaced with the current user from the database (without password)
 *
 * @async
 * @param {Request} req - Express request
 * @param {Response} res - Express response
 * @param {NextFunction} next - Function to call after completion
 * @returns Returns `401` if no valid user or session, otherwise calls `next`
 */
export async function requireUser(req: Request, res: Response, next: NextFunction) {
    if (
        !res.locals.user ||
        typeof res.locals.user!.id !== 'string' ||
        typeof res.locals.user!.session !== 'string'
    ) {
        return res.status(401).send({
            message: 'Valid access token required'
        });
    }

    const user: User | null = await getSessionUser(res.locals.user.session, res.locals.user.id);
    if (!user) {
        // Session invalidated or user no longer exists
        return res.status(401).send({
            message: 'Valid access token required'
        });
    }

    // Replace token data with current user data (e.g. role changes)
    res.locals.user = {
        ...omit(user, 'password'),
        session: res.locals.user.session
    };

    return next();
}
