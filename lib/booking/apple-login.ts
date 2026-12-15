// Presentation policy only. User-agent information is not proof of identity.
export function appleLoginAvailable(userAgent: string | null) {
  return (
    process.env.APPLE_LOGIN_ENABLED === 'true' &&
    process.env.SITE_URL?.startsWith('https://') === true &&
    /\b(iPhone|iPad|iPod|Macintosh)\b/i.test(userAgent ?? '')
  );
}
