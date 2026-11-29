import {z} from 'zod';
import { stringToTitleCase } from '../utils/string_conversion';
import { requiredFieldError, unrecognizedFieldsError } from '../utils/schema_error';
import { zId } from './common.schema';

export const zEmail = z.email({
    error: (issue) => {
        if (issue.input === undefined) {
            return 'Email is required.';
        }
        if (typeof issue.input !== 'string') {
            return 'Email must be a string.';
        }
        return 'Email must be a valid email address (e.g. name@example.com).';
    }
});

export const createUserSchema = z.object({
    body: z.strictObject({
        email: zEmail
            .min(5, {
                error: 'Email must be at least 5 characters.'
            })
            .max(320, {
                error: 'Email must be at most 320 characters.'
            }),
        password: z.string({
            error: requiredFieldError('Password', 'a string')
        })
            .min(8, {
                error: 'Password must be at least 8 characters.'
            })
            .max(72, {
                error: 'Password must be at most 72 characters.' // bcrypt only uses the first 72 bytes
            }),
        firstName: z.string({
            error: requiredFieldError('First name', 'a string')
        })
            .min(2, {
                error: 'First name must be at least 2 characters.'
            })
            .max(30, {
                error: 'First name must be at most 30 characters.'
            })
            .transform((data) => stringToTitleCase(data)),
        lastName: z.string({
            error: requiredFieldError('Last name', 'a string')
        })
            .min(2, {
                error: 'Last name must be at least 2 characters.'
            })
            .max(30, {
                error: 'Last name must be at most 30 characters.'
            })
            .transform((data) => stringToTitleCase(data))
    }, {
        error: unrecognizedFieldsError
    }),
    params: z.any(),
    query: z.any()
});

export const getUserSchema = z.object({
    params: z.strictObject({
        userId: zId('userId')
    }, {
        error: unrecognizedFieldsError
    }),
    body: z.any(),
    query: z.any()
});

export type CreateUserRequest = z.infer<typeof createUserSchema>;
export type GetUserRequest = z.infer<typeof getUserSchema>;
