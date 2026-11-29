import {Request, Response, NextFunction} from 'express';
import {ZodObject} from 'zod';

function validateResource(schema: ZodObject) {
    return function (req: Request, res: Response, next: NextFunction) {
        try {
            const parsed = schema.parse({
                body: req.body,
                query: req.query,
                params: req.params
            });

            // Apply transformed values (e.g. title case names, lowercase ids)
            // req.query is read-only in Express 5, so query transforms are not applied
            req.body = parsed.body;
            req.params = parsed.params as Request['params'];

            // Request passed validation, proceed
            return next();
        }
        catch (e: any) {
            // Request failed validation
            return res.status(400).send(e.issues);
        }
    };
}

export default validateResource;
