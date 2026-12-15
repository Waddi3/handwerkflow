import symbol from '@/assets/brand/brand-symbol.svg'
import symbolDark from '@/assets/brand/brand-symbol-dark.svg'
import { env } from '@/shared/config/env'

export const brand = {
  name: env.appName,
  symbol,
  symbolDark,
} as const
