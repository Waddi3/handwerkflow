import '@fontsource-variable/inter/index.css'

import { RouterProvider } from 'react-router/dom'

import { AuthProvider } from '@/features/auth/context/AuthProvider'

import { PreferencesProvider } from './providers/PreferencesProvider'
import { router } from './router'

export default function App() {
  return (
    <PreferencesProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </PreferencesProvider>
  )
}
