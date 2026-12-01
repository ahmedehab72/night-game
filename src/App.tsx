/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { RouterProvider } from 'react-router-dom';
import { router } from './routes/index.tsx';
import IntroLoader from './features/intro/components/IntroLoader';

export default function App() {
  return (
    <>
      {/* Logo intro on every full page load, whichever page it is */}
      <IntroLoader />
      <RouterProvider router={router} />
    </>
  );
}
