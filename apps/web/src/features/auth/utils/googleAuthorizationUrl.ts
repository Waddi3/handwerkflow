export function googleAuthorizationUrl(value: string): string {
  const url = new URL(value)

  if (
    url.origin !== 'https://accounts.google.com' ||
    url.username ||
    url.password ||
    !['/o/oauth2/auth', '/o/oauth2/v2/auth'].includes(url.pathname)
  ) {
    throw new Error('Unexpected Google authorization URL.')
  }

  return url.href
}
