import { createAdminSupabase } from '@/lib/supabase/admin';

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
  remaining: number;
}

export interface RateLimitOptions {
  failClosed?: boolean;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);

  return 'unknown';
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  options: RateLimitOptions = {}
): Promise<RateLimitResult> {
  const { failClosed = false } = options;

  try {
    const admin = createAdminSupabase();
    const { data, error } = await admin.rpc('check_rate_limit', {
      p_key: key,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });

    if (error || !data || typeof data !== 'object') {
      console.error('check_rate_limit RPC error:', error);
      return failClosed
        ? { allowed: false, retryAfterSec: 60, remaining: 0 }
        : { allowed: true, retryAfterSec: 0, remaining: limit };
    }

    const row = data as {
      allowed?: unknown;
      retryAfterSec?: unknown;
      remaining?: unknown;
    };

    return {
      allowed: row.allowed !== false,
      retryAfterSec: Math.max(0, Number(row.retryAfterSec || 0)),
      remaining: Math.max(0, Number(row.remaining || 0)),
    };
  } catch (err) {
    console.error('checkRateLimit error:', err);
    return failClosed
      ? { allowed: false, retryAfterSec: 60, remaining: 0 }
      : { allowed: true, retryAfterSec: 0, remaining: limit };
  }
}