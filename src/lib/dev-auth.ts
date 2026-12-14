// TEMPORARY DEV LOGIN - REMOVE
import 'server-only';

export function isDevPasswordLoginEnabled(): boolean {
  return (
    process.env.ENABLE_DEV_PASSWORD_LOGIN === 'true' &&
    process.env.NODE_ENV !== 'production' &&
    !process.env.VERCEL
  );
}
