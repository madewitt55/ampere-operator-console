import {z} from 'zod';
import { zEmail } from './user.schema';
import { zId } from './common.schema';
import { requiredFieldError, unrecognizedFieldsError } from '../utils/schema_error';

export const createSessionSchema = z.object({
    body: z.object({
        email: zEmail,
        password: z.string({
            error: requiredFieldError('Password', 'a string')
        })
    }),
    params: z.any(),
    query: z.any()
});

export const invalidateSessionSchema = z.object({
    params: z.strictObject({
        sessionId: zId('sessionId')
    }, {
        error: unrecognizedFieldsError
    }),
    body: z.any(),
    query: z.any()
});

export const getUserSessionsSchema = z.object({
    params: z.strictObject({
        userId: zId('userId')
    }, {
        error: unrecognizedFieldsError
    }),
    body: z.any(),
    query: z.any()
});

export const invalidateUserSessionsSchema = getUserSessionsSchema;

export type CreateSessionRequest = z.infer<typeof createSessionSchema>;
export type InvalidateSessionRequest = z.infer<typeof invalidateSessionSchema>;
export type GetUserSessionsRequest = z.infer<typeof getUserSessionsSchema>;
export type InvalidateUserSessionsRequest = z.infer<typeof invalidateUserSessionsSchema>;
