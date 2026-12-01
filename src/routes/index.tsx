import { createBrowserRouter } from 'react-router-dom';
import Home from './Home.tsx';
import NotFound from './NotFound.tsx';

// Shown for a moment when a page opens straight onto a lazy-loaded route.
const fallback = <div style={{ minHeight: '100vh', background: '#FDFBEF' }} />;

// The home page loads up front; checkout and game pages load on demand.
export const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  {
    path: '/checkout',
    lazy: async () => ({ Component: (await import('./Checkout.tsx')).default }),
    hydrateFallbackElement: fallback,
  },
  {
    path: '/bundles',
    lazy: async () => ({ Component: (await import('./BundlesPage.tsx')).default }),
    hydrateFallbackElement: fallback,
  },
  {
    path: '/rules',
    lazy: async () => ({ Component: (await import('./RulesPage.tsx')).default }),
    hydrateFallbackElement: fallback,
  },
  {
    path: '/game/:slug',
    lazy: async () => ({ Component: (await import('./GamePage.tsx')).default }),
    hydrateFallbackElement: fallback,
  },
  { path: '*', element: <NotFound /> },
]);
