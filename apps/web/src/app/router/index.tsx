import { createBrowserRouter } from 'react-router'

import HomePage from '../../features/public-portal/pages/HomePage'
import NotFoundPage from '../../shared/components/pages/NotFoundPage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <HomePage />,
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
])
