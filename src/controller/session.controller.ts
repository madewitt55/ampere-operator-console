import {Response} from 'express';
import { TypedRequest } from '../utils/typed_request';
import {
    CreateSessionRequest,
    InvalidateSessionRequest,
    GetUserSessionsRequest,
    InvalidateUserSessionsRequest
} from '../schema/session.schema';
import { Prisma, Role, Session, User } from '../../prisma/generated/prisma/client';
import {
    createSession,
    signJwt,
    getSessionById,
    getUserSessions,
    invalidateSession,
    invalidateUserSessions
} from '../service/session.service';
import { getUserById } from '../service/user.service';
import config from 'config';
import {Algorithm} from 'jsonwebtoken';
import { omit } from 'lodash';

/**
 * Handler for creating a session (logging in)
 *
 * @async
 * @function createSessionHandler
 * @param {TypedRequest<CreateSessionRequest>} req - Request containing validated login information in body
 * @param {Response} res - Response to be returned
 * @returns {Promise<Response>} Returns an HTTP response:
 * - `201` (with accessToken and refreshToken) if the session is created successfully
 * - `401` if the login is invalid
 * - `500` if the tokens could not be signed
 */
export async function createSessionHandler(
    req: TypedRequest<CreateSessionRequest>,
    res: Response
): Promise<Response> {
    const newSession: Session | null = await createSession(req.body, req.headers['user-agent']);
    if (!newSession) {
        return res.status(401).send({
            message: 'Invalid login'
        });
    }

    // Get user
    const user: User | null = await getUserById(newSession.user);

    // Sign access token
    const payload: object = {
        ...omit(user, 'password'),
        session: newSession.id
    };
    const accessToken: string | null = signJwt(
        payload,
        {
            algorithm: config.get<Algorithm>('jwtAlgorithm'),
            expiresIn: config.get<number>('accessTokenTtl')
        }
    );
    const refreshToken: string | null = signJwt(
        payload,
        {
            algorithm: config.get<Algorithm>('jwtAlgorithm'),
            expiresIn: config.get<number>('refreshTokenTtl')
        }
    );

    if (!accessToken || !refreshToken) {
        return res.status(500).send({
            message: 'Internal server error occured'
        });
    }

    return res.status(201).send({
        accessToken,
        refreshToken
    });
}

/**
 * Handles invalidating a session (logging out)
 *
 * Admins can invalidate any session, other users can only invalidate their own
 *
 * @async
 * @function invalidateSessionHandler
 * @param {TypedRequest<InvalidateSessionRequest>} req - Request containing validated sessionId in params
 * @param {Response} res - Response to be sent
 * @returns {Promise<Response>} Returns an HTTP response:
 * - `204` if the session is invalidated
 * - `403` if a non-admin invalidates a session that is not their own
 * - `404` if no session is found
 * - `400` for Prisma client errors
 * - `500` for unknown errors
 */
export async function invalidateSessionHandler(
    req: TypedRequest<InvalidateSessionRequest>,
    res: Response
): Promise<Response> {
    try {
        const session: Session | null = await getSessionById(req.params.sessionId);
        if (!session) {
            return res.status(404).send({
                message: 'Session not found'
            });
        }

        const isAdmin: boolean = res.locals.user.role === Role.admin;
        if (!isAdmin && session.user !== res.locals.user.id) {
            // If non-admin requested session does not belong to them
            return res.status(403).send({
                message: 'You do not have permission to modify this resource'
            });
        }

        await invalidateSession(session.id);
        return res.status(204).send();
    }
    catch (err: unknown) {
        // Client database error
        if (err instanceof Prisma.PrismaClientKnownRequestError) {
            return res.status(400).send({
                message: 'Database error occured'
            });
        }

        // Unknown error
        return res.status(500).send({
            message: 'Internal server error occured'
        });
    }
}

/**
 * Handles fetching all sessions of a user (admin only)
 *
 * @async
 * @function getUserSessionsHandler
 * @param {TypedRequest<GetUserSessionsRequest>} req - Request containing validated userId in params
 * @param {Response} res - Response to be sent
 * @returns {Promise<Response>} Returns an HTTP response:
 * - `200` with the user's sessions, newest first
 * - `404` if no user is found
 * - `400` for Prisma client errors
 * - `500` for unknown errors
 */
export async function getUserSessionsHandler(
    req: TypedRequest<GetUserSessionsRequest>,
    res: Response
): Promise<Response> {
    try {
        const user: User | null = await getUserById(req.params.userId);
        if (!user) {
            return res.status(404).send({
                message: 'User not found'
            });
        }

        const sessions: Session[] = await getUserSessions(user.id);
        return res.status(200).send(sessions);
    }
    catch (err: unknown) {
        // Client database error
        if (err instanceof Prisma.PrismaClientKnownRequestError) {
            return res.status(400).send({
                message: 'Database error occured'
            });
        }

        // Unknown error
        return res.status(500).send({
            message: 'Internal server error occured'
        });
    }
}

/**
 * Handles invalidating all sessions of a user, logging them out everywhere (admin only)
 *
 * @async
 * @function invalidateUserSessionsHandler
 * @param {TypedRequest<InvalidateUserSessionsRequest>} req - Request containing validated userId in params
 * @param {Response} res - Response to be sent
 * @returns {Promise<Response>} Returns an HTTP response:
 * - `204` if the sessions are invalidated
 * - `404` if no user is found
 * - `400` for Prisma client errors
 * - `500` for unknown errors
 */
export async function invalidateUserSessionsHandler(
    req: TypedRequest<InvalidateUserSessionsRequest>,
    res: Response
): Promise<Response> {
    try {
        const user: User | null = await getUserById(req.params.userId);
        if (!user) {
            return res.status(404).send({
                message: 'User not found'
            });
        }

        await invalidateUserSessions(user.id);
        return res.status(204).send();
    }
    catch (err: unknown) {
        // Client database error
        if (err instanceof Prisma.PrismaClientKnownRequestError) {
            return res.status(400).send({
                message: 'Database error occured'
            });
        }

        // Unknown error
        return res.status(500).send({
            message: 'Internal server error occured'
        });
    }
}
