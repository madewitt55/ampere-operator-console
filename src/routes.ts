import express from 'express';
import { createUserHandler, getUserHandler } from './controller/user.controller';
import validateResource from './middleware/validate_resource';
import { createUserSchema, getUserSchema } from './schema/user.schema';
import {
    createSessionSchema,
    invalidateSessionSchema,
    getUserSessionsSchema,
    invalidateUserSessionsSchema
} from './schema/session.schema';
import {
    createSessionHandler,
    invalidateSessionHandler,
    getUserSessionsHandler,
    invalidateUserSessionsHandler
} from './controller/session.controller';
import { requireUser } from './middleware/require_user';
import { requireAdmin } from './middleware/require_admin';

const router = express.Router();

// User routes
router.post('/users', requireAdmin, validateResource(createUserSchema), createUserHandler); // Admin only, private application
router.get('/users/:userId', validateResource(getUserSchema), requireUser, getUserHandler);

// Session routes
router.post('/sessions', validateResource(createSessionSchema), createSessionHandler);
router.delete('/sessions/:sessionId', requireUser, validateResource(invalidateSessionSchema), invalidateSessionHandler);
router.get('/users/:userId/sessions', requireAdmin, validateResource(getUserSessionsSchema), getUserSessionsHandler);
router.delete('/users/:userId/sessions', requireAdmin, validateResource(invalidateUserSessionsSchema), invalidateUserSessionsHandler);

export default router;
