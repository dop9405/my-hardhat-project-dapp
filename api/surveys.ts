import { createApi } from '../server/app';

const app = createApi(process.env);
export default { fetch: (request: Request) => app.fetch(request) };
