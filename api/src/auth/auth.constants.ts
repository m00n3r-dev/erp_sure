/** Name of the http-only cookie carrying the session token. */
export const SESSION_COOKIE = 'erp_session';

/** Session lifetime in seconds (7 days). */
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

/** Redis key prefix for cached sessions: `session:<token>`. */
export const SESSION_KEY_PREFIX = 'session:';
