import {z} from 'zod';

/**
 * Creates a schema for a UUID id (e.g. a route param), normalized to lowercase to match the database
 *
 * @param {string} field - Name of the field as shown to the user (e.g. `userId`)
 * @returns {z.ZodPipe} Schema that validates and lowercases a UUID
 */
export function zId(field: string) {
    return z.uuid({
        error: (issue) => {
            if (issue.input === undefined) {
                return `${field} is required.`;
            }
            if (typeof issue.input !== 'string') {
                return `${field} must be a string.`;
            }
            return `${field} must be a valid UUID (e.g. 0194f3a2-7c1e-7b3d-9a5f-2e8c4d6b1a90).`;
        }
    })
    .transform((data) => data.toLowerCase());
}
