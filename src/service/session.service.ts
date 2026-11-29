import { Prisma, Session, User } from '../../prisma/generated/prisma/client';
import { CreateSessionRequest } from '../schema/session.schema';
import prisma from '../utils/prisma';
import { getUserById, validateLogin } from './user.service';
import jwt, { Algorithm } from 'jsonwebtoken';
import { omit } from 'lodash';
import config from 'config';

/**
 * Creates a new session (login)
 *
 * @async
 * @param loginData {CreateSessionRequest['body']} - Login data containing `email` and `password`
 * @param userClient {string} - Client from which the login request was made (optional)
 * @returns Promise<Session | null> - The created session if login was valid, null otherwise
 */
export async function createSession(
    loginData: CreateSessionRequest['body'],
    userClient?: string
): Promise<Session | null> {
    const user: User | null = await validateLogin(loginData);
    if (!user) return null; // Invalid login

    const newSession: Session = await prisma.session.create({
        data: {
            user: user.id,
            userClient,
        }
    });
    return newSession;
}

/**
 * Get a session given its id
 *
 * @async
 * @param {string} sessionId - Id (UUID) of the session
 * @returns {Promise<Session | null>} - The found session or null if not found
 */
export async function getSessionById(
    sessionId: string
): Promise<Session | null> {
    const select: Prisma.SessionSelect = {
        id: true,
        user: true,
        isValid: true,
        userClient: true,
        createdAt: true,
        updatedAt: true
    };

    const session: Session | null = await prisma.session.findUnique({
        select,
        where: {id: sessionId}
    });
    return session;
}

/**
 * Gets the user of a session, if the session is valid and belongs to that user
 *
 * @async
 * @param {string} sessionId - Id (UUID) of the session (from the access token)
 * @param {string} userId - Id (UUID) of the user (from the access token)
 * @returns {Promise<User | null>} - The session's user, or null if the session is invalid or the user no longer exists
 */
export async function getSessionUser(
    sessionId: string,
    userId: string
): Promise<User | null> {
    const session: Session | null = await getSessionById(sessionId);
    if (!session || !session.isValid) return null; // Invalid session
    if (session.user !== userId) return null; // Session belongs to another user

    const user: User | null = await getUserById(session.user);
    return user;
}

/**
 * Gets all sessions belonging to a user, newest first
 *
 * @async
 * @param {string} userId - Id (UUID) of the user
 * @returns {Promise<Session[]>} - The user's sessions
 */
export async function getUserSessions(
    userId: string
): Promise<Session[]> {
    const select: Prisma.SessionSelect = {
        id: true,
        user: true,
        isValid: true,
        userClient: true,
        createdAt: true,
        updatedAt: true
    };

    const sessions: Session[] = await prisma.session.findMany({
        select,
        where: {user: userId},
        orderBy: {createdAt: 'desc'}
    });
    return sessions;
}

/**
 * Invalidates a session, revoking its access and refresh tokens
 *
 * @async
 * @param {string} sessionId - Id (UUID) of the session
 * @returns {Promise<Session>} - The invalidated session
 *
 * @throws {PrismaClientKnownRequestError} - if no session exists with given id (`P2025`)
 */
export async function invalidateSession(
    sessionId: string
): Promise<Session> {
    const session: Session = await prisma.session.update({
        where: {id: sessionId},
        data: {isValid: false}
    });
    return session;
}

/**
 * Invalidates all valid sessions belonging to a user
 *
 * @async
 * @param {string} userId - Id (UUID) of the user
 * @returns {Promise<number>} - Number of sessions invalidated
 */
export async function invalidateUserSessions(
    userId: string
): Promise<number> {
    const result: Prisma.BatchPayload = await prisma.session.updateMany({
        where: {user: userId, isValid: true},
        data: {isValid: false}
    });
    return result.count;
}

/**
 * Signs a JsonWebToken
 *
 * @param payload {object} - Payload to be signed
 * @param options {jwt.SignOptions} - Options for signing behavior
 * @returns {string | null} - Signed JWT or null if an error occured
 */
export function signJwt(payload: object, options: jwt.SignOptions): string | null {
    const secret: string | undefined = process.env.JWT_SECRET;
    if (!secret) return null;

    try {
        const token: string = jwt.sign(
            payload,
            secret,
            options
        );
        return token;
    }
    catch (err: unknown) {
        return null;
    }
}

export type VerifyJwtResult = {
    isValid: boolean,
    expired: boolean,
    decoded: any
};

/**
 * Verifies and decodes a JsonWebToken
 *
 * @param {string} token - JWT to be verified and decoded
 * @returns {VerifyJwtResult | null} Verification result if successful or null if error occured
 */
export function verifyJwt(token: string): VerifyJwtResult | null {
    const secret: string | undefined = process.env.JWT_SECRET;
    if (!secret) return null;

    try {
        const decoded = jwt.verify(token, secret, {
            algorithms: [config.get<Algorithm>('jwtAlgorithm')]
        });
        return {
            isValid: true,
            expired: false,
            decoded
        }
    } catch(error: any) {
        return {
            isValid: false,
            expired: error.message === 'jwt expired',
            decoded: null
        }
    }
}

/**
 * Issues a new access token given a valid refresh token
 *
 * @async
 * @param {string} refreshToken - Refresh token issued at login
 * @returns {Promise<string | null>} New access token or null if the refresh token, session, or user is invalid
 */
export async function reissueAccessToken(refreshToken: string): Promise<string | null> {
    const verified: VerifyJwtResult | null = verifyJwt(refreshToken);
    if (!verified) return null;
    const {decoded} = verified;

    // Invalid token
    if (!decoded) return null;
    if (typeof decoded.session !== 'string') return null;

    // Find session
    const session: Session | null = await getSessionById(decoded.session as string);
    if (!session || !session.isValid) return null; // Invalid session

    // Find user
    const user: User | null = await getUserById(session.user);
    if (!user) return null; // Invalid user

    const payload: object = {
        ...omit(user, 'password'),
        session: session.id
    };
    const accessToken: string | null = signJwt(
        payload,
        {
            algorithm: config.get<Algorithm>('jwtAlgorithm'),
            expiresIn: config.get<number>('accessTokenTtl')
        }
    );

    return accessToken;
}
