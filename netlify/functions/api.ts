import serverless from 'serverless-http';
import { createApiExpressApp } from '../../server/express-app';

const app = createApiExpressApp();

export const handler = serverless(app);
