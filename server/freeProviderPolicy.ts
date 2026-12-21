// Free-tier credentials are deliberately separate from general-purpose keys.
// Operators must verify the free-tier account has paid billing disabled.
export function freeTextCredential(id: string, env: NodeJS.ProcessEnv) {
  if (id === 'openrouter') return { key: env.OPENROUTER_API_KEY?.trim(), model: 'openrouter/free' };
  if (id !== 'groq' && id !== 'gemini') return null;
  const prefix = id.toUpperCase();
  return { key: env[prefix + '_FREE_API_KEY']?.trim(), model: env[prefix + '_FREE_MODEL']?.trim() };
}

export class FreeProviderQuotaError extends Error {
  readonly retryAt: number;
  constructor(value: string | null, now = Date.now()) {
    super('The provider is out of quota or has rate-limited the request.');
    const raw = value?.trim() ?? '';
    const serverTime = /^\d+$/.test(raw) ? now + Number(raw) * 1000 : Date.parse(raw);
    this.retryAt = Math.max(now + 15_000, Number.isFinite(serverTime) ? serverTime : now + 60_000);
  }
}
