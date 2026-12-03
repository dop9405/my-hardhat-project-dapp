import { getRequestListener } from '@hono/node-server';
import { createApi } from '../server/app.js';

const app = createApi(process.env);
export default getRequestListener(app.fetch);
