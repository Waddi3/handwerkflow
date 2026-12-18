import '@fontsource-variable/inter/index.css'

import { RouterProvider } from 'react-router/dom'

import { AuthProvider } from '@/features/auth/context/AuthProvider'
import { AccountPreferenceSync } from '@/features/settings/components/AccountPreferenceSync'

import { PreferencesProvider } from './providers/PreferencesProvider'
import { router } from './router'

export default function App() {
  return (
    <PreferencesProvider>
      <AuthProvider>
        <AccountPreferenceSync />
        <RouterProvider router={router} />
      </AuthProvider>
    </PreferencesProvider>
  )
}
