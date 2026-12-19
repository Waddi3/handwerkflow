/** New credential links use a fragment; previously issued query links remain valid. */
export function credentialLinkParams(search: string, hash: string): URLSearchParams {
  return new URLSearchParams(hash ? hash.slice(1) : search)
}
