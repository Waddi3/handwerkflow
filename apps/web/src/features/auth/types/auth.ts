import type { Locale, ThemePreference } from '@/app/providers/PreferencesContext'

export interface AccountPreferences {
  locale: Locale | null
  theme: ThemePreference | null
}

export interface AuthUser {
  id: string
  first_name: string
  last_name: string
  full_name: string
  email: string
  email_verified: boolean
  is_super_admin: boolean
  has_password: boolean
  google_linked: boolean
  preferences?: AccountPreferences
}

export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput extends LoginInput {
  first_name: string
  last_name: string
  password_confirmation: string
}

export interface ForgotPasswordInput {
  email: string
}

export interface ResetPasswordInput {
  email: string
  token: string
  password: string
  password_confirmation: string
}

export interface GoogleLinkInput {
  password: string
}

export interface GoogleLinkData {
  redirect_url: string
}
