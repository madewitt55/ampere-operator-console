import config from 'config';
import { CreateSessionRequest } from '../schema/session.schema';
import { CreateUserRequest } from '../schema/user.schema';
import prisma from '../utils/prisma';
import { Prisma, User } from '../../prisma/generated/prisma/client';
import bcrypt from 'bcrypt';

/**
 * Gets a user given their `id`.
 *
 * @async
 * @param {string} userId - The `id` (UUID) of the user to be retrieved.
 * @returns {Promise<User | null>} The found user or `null` if no user exists.
 */
export async function getUserById(userId: string): Promise<User | null> {
    const select: Prisma.UserSelect = {
        id: true,
        email: true,
        password: true,
        firstName: true,
        lastName: true,
        role: true,
        createdAt: true,
        updatedAt: true,
    };
    const user: User | null = await prisma.user.findUnique({
        select,
        where: {id: userId}
    });

    return user;
}

/**
 * Creates a user given validated creation data
 *
 * @async
 * @param userData {Prisma.UserCreateInput} - Validated user creation data
 * @returns {Promise<User>} - Created user
 *
 * @throws {PrismaClientKnownRequestError} - if unique constraint (email) fails
 */
export async function createUser(
    userData: CreateUserRequest['body'] | Prisma.UserCreateInput
): Promise<User> {
    const user: User = await prisma.user.create({data: userData});
    return user;
}

/**
 * Hashes a password
 *
 * @async
 * @param password {string} - Plaintext password to be hashed
 * @returns {Promise<string>} - Hashed password
 */
export async function hashPassword(password: string): Promise<string> {
    const salt: string = await bcrypt.genSalt(config.get<number>('saltRounds'));
    const hashedPassword: string = await bcrypt.hash(password, salt);

    return hashedPassword;
}

/**
 * Validates an email password combination
 *
 * @async
 * @param {CreateSessionRequest['body']} loginData - Login data containing `email` and `password`
 * @returns {Promise<User | null>} - The User if login is valid, otherwise returns `null`
 */
export async function validateLogin(
    loginData: CreateSessionRequest['body']
): Promise<User | null> {
    const user: User | null = await prisma.user.findUnique({
        where: {email: loginData.email}
    });

    if (!user) return null;

    if (await bcrypt.compare(loginData.password, user.password as string)) {
        return user;
    }

    return null;
}
