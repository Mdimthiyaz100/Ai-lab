/**
 * Validates that state-changing requests originate from the same host
 * when an Origin header is present (CSRF protection).
 */
export function validateSameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true; // non-browser or same-origin without Origin header

  const host = req.headers.get('host');
  if (!host) return false;

  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}
