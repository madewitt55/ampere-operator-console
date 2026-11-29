import express, {Express} from 'express';
import cors from 'cors';
import deserializeUser from '../middleware/deserialize_user';
import router from '../routes';

export default function createServer() {
    const app: Express = express();
    app.use(cors());
    app.use(express.json());
    app.use('/api', deserializeUser);
    app.use('/api', router);

    return app;
}
