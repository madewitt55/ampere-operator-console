import { z } from 'zod';

/**
 * Creates a zod error function for a required field, distinguishing a missing value from a wrong type
 *
 * @param {string} field - Name of the field as shown to the user (e.g. `First name`)
 * @param {string} type - Expected type as shown to the user (e.g. `a string`)
 * @returns {(issue: z.core.$ZodRawIssue) => string} Error function to pass as a zod `error` param
 */
export function requiredFieldError(field: string, type: string) {
    return (issue: z.core.$ZodRawIssue): string => {
        if (issue.input === undefined) {
            return `${field} is required.`;
        }
        return `${field} must be ${type}.`;
    };
}

/**
 * Zod error function for strict objects that lists the fields that are not allowed
 *
 * @param {z.core.$ZodRawIssue} issue - Issue raised by zod
 * @returns {string | undefined} Error message, or `undefined` to use zod's default for other issues
 */
export function unrecognizedFieldsError(issue: z.core.$ZodRawIssue): string | undefined {
    if (issue.code !== 'unrecognized_keys') return undefined; // Use default message

    const keys: string[] = issue.keys;
    if (keys.length === 1) {
        return `${keys[0]} is not an allowed field.`;
    }
    return `${keys.join(', ')} are not allowed fields.`;
}
