import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { router } from './routes';
import './styles.css';

declare global { interface Window { __baze?: { routes?: typeof router.routes } } }
window.__baze = { ...window.__baze, routes: router.routes };
createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />);
