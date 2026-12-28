export function getQrSecret(env?: NodeJS.ProcessEnv): string;
export function createQrToken(
  eventId: string,
  secret: string,
  nowMs?: number
): { token: string; expiresInSeconds: number };
export function verifyQrToken(
  eventId: string,
  token: string,
  secret: string,
  nowMs?: number
): boolean;
