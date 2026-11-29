import { Response } from 'express';
import { createUser, getUserById, hashPassword } from '../service/user.service';
import { Prisma, Role, User } from '../../prisma/generated/prisma/client';
import { snakeToCamelCase } from '../utils/string_conversion';
import { getUniqueConstraintField } from '../utils/prisma_error';
import { CreateUserRequest, GetUserRequest } from '../schema/user.schema';
import { TypedRequest } from '../utils/typed_request';
import { omit } from 'lodash';

/**
 * Handles the creation of a new user (registration)
 *
 * @async
 * @function createUserHandler
 * @param {TypedRequest<CreateUserRequest>} req - Request containing validated user creation data in body
 * @param {Response} res - Response to be sent
 * @returns {Promise<Response>} Returns an HTTP response:
 * - `201` with the newly created user object on success
 * - `409` if a unique constraint (email) fails
 * - `400` for other Prisma client errors
 * - `500` for unknown errors
 */
export async function createUserHandler(
    req: TypedRequest<CreateUserRequest>,
    res: Response
): Promise<Response> {
    try {
        // Create user
        const hashedPassword: string = await hashPassword(req.body.password);
        const newUser: User = await createUser({
            ...req.body, password: hashedPassword
        });
        return res.status(201).send(omit(newUser, 'password')); // Omit password
    }
    catch (err: unknown) {
        if (err instanceof Prisma.PrismaClientKnownRequestError) {
            // Duplicate key with unique constraint
            if (err.code === 'P2002') {
                const duplicate: string | null = getUniqueConstraintField(err);
                return res.status(409).send({
                    message: duplicate
                        ? `${snakeToCamelCase(duplicate)} already taken`
                        : 'User already exists'
                });
            }

            // Other client database error
            return res.status(400).send({
                message: 'Database error occurred'
            });
        }

        // Unknown error
        return res.status(500).send({
            message: 'Internal server error occured'
        });
    }
}

/**
 * Handles fetching a user with given userId
 *
 * Admins can fetch any user, other users can only fetch themselves
 *
 * @async
 * @function getUserHandler
 * @param {TypedRequest<GetUserRequest>} req - Request containing validated userId in params
 * @param {Response} res - Response to be sent
 * @returns {Promise<Response>} Returns an HTTP response:
 * - `200` with the user matching userId
 * - `403` if a non-admin requests a user other than themselves
 * - `404` if no user is found
 * - `400` for Prisma client errors
 * - `500` for unknown errors
 */
export async function getUserHandler(
    req: TypedRequest<GetUserRequest>,
    res: Response,
): Promise<Response> {
    try {
        const isAdmin: boolean = res.locals.user.role === Role.admin;
        if (!isAdmin && req.params.userId !== res.locals.user.id) {
            // If non-admin requested user does not match accessToken
            return res.status(403).send({
                message: 'You do not have permission to view this resource'
            });
        }

        const user: User | null = await getUserById(req.params.userId);

        if (!user) {
            return res.status(404).send({
                message: 'User not found'
            });
        }
        return res.status(200).send(omit(user, 'password'));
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
