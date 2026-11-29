import { get } from 'lodash';
import { Prisma } from '../../prisma/generated/prisma/client';

/**
 * Gets the name of the column that caused a unique constraint (`P2002`) failure
 *
 * Driver adapters report the failed constraint as either a list of fields or an index name
 * (e.g. `users_email_key`), so both formats are handled
 *
 * @param {Prisma.PrismaClientKnownRequestError} err - Error thrown by Prisma
 * @returns {string | null} The column name (snake_case) or `null` if it could not be determined
 */
export function getUniqueConstraintField(
    err: Prisma.PrismaClientKnownRequestError
): string | null {
    const fields: string[] | undefined = get(err.meta, 'driverAdapterError.cause.constraint.fields') as string[] | undefined;
    if (fields && fields.length > 0) return fields[0];

    const index: string | undefined = get(err.meta, 'driverAdapterError.cause.constraint.index') as string | undefined;
    if (!index) return null;

    // Index name format is `<table>_<column>_key`
    const table: string | undefined = get(err.meta, 'table') as string | undefined;
    const field: string = table && index.startsWith(`${table}_`)
        ? index.slice(table.length + 1)
        : index.replace(/^[^_]+_/, '');

    return field.replace(/_key$/, '');
}
