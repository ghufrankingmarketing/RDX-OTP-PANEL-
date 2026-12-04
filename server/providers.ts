import net from 'net';

export interface ProviderStatus {
  sms: boolean;
  tempmail: boolean;
  paymentGateway: boolean;
}

function isAllowedExternalUrl(rawUrl: string | undefined): URL | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.endsWith('.local')
    ) {
      return null;
    }
    if (net.isIP(host)) {
      if (
        host.startsWith('10.') ||
        host.startsWith('192.168.') ||
        host.startsWith('127.') ||
        host.startsWith('169.254.') ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(host)
      ) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getProviderStatus(): ProviderStatus {
  const smsUrl = isAllowedExternalUrl(process.env.SMS_PROVIDER_BASE_URL);
  const smsKey = (process.env.SMS_PROVIDER_API_KEY || '').trim();
  const mailUrl = isAllowedExternalUrl(process.env.TEMPMAIL_PROVIDER_BASE_URL);
  const mailKey = (process.env.TEMPMAIL_PROVIDER_API_KEY || '').trim();
  const payKey = (process.env.PAYMENT_GATEWAY_SECRET || '').trim();

  return {
    sms: Boolean(smsUrl && smsKey.length > 0),
    tempmail: Boolean(mailUrl && mailKey.length > 0),
    paymentGateway: payKey.length > 0,
  };
}

export async function provisionLiveSmsNumber(params: {
  countryCode: string;
  serviceSlug: string;
}): Promise<
  | {ok: true; phoneNumber: string; providerRef: string}
  | {ok: false; code: 'PROVIDER_NOT_CONFIGURED' | 'PROVIDER_ERROR'; message: string}
> {
  const baseUrl = isAllowedExternalUrl(process.env.SMS_PROVIDER_BASE_URL);
  const apiKey = (process.env.SMS_PROVIDER_API_KEY || '').trim();

  if (!baseUrl || !apiKey) {
    return {
      ok: false,
      code: 'PROVIDER_NOT_CONFIGURED',
      message:
        'Live SMS provider API is not connected yet. Configure SMS_PROVIDER_BASE_URL and SMS_PROVIDER_API_KEY on the server to issue real virtual numbers.',
    };
  }

  try {
    const endpoint = new URL('/v1/numbers/order', baseUrl);
    const resp = await fetch(endpoint.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        country: params.countryCode,
        service: params.serviceSlug,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!resp.ok) {
      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        message: 'Authorized SMS provider returned an error or has no live stock for this route.',
      };
    }

    const data = (await resp.json()) as {phoneNumber?: string; id?: string};
    if (!data.phoneNumber || !data.id) {
      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        message: 'SMS provider response did not include a provisioned number.',
      };
    }

    return {
      ok: true,
      phoneNumber: String(data.phoneNumber),
      providerRef: String(data.id),
    };
  } catch {
    return {
      ok: false,
      code: 'PROVIDER_ERROR',
      message: 'Unable to reach authorized SMS provider endpoint.',
    };
  }
}

export async function fetchLiveSmsCode(providerRef: string): Promise<{otpCode: string | null}> {
  const baseUrl = isAllowedExternalUrl(process.env.SMS_PROVIDER_BASE_URL);
  const apiKey = (process.env.SMS_PROVIDER_API_KEY || '').trim();
  if (!baseUrl || !apiKey || !providerRef) {
    return {otpCode: null};
  }

  try {
    const endpoint = new URL(`/v1/numbers/${encodeURIComponent(providerRef)}`, baseUrl);
    const resp = await fetch(endpoint.toString(), {
      headers: {Authorization: `Bearer ${apiKey}`},
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) return {otpCode: null};
    const data = (await resp.json()) as {otpCode?: string | null};
    return {otpCode: data.otpCode ? String(data.otpCode) : null};
  } catch {
    return {otpCode: null};
  }
}

export async function provisionLiveTempMailInbox(domain: string): Promise<
  | {ok: true; emailAddress: string; providerRef: string}
  | {ok: false; code: 'PROVIDER_NOT_CONFIGURED' | 'PROVIDER_ERROR'; message: string}
> {
  const baseUrl = isAllowedExternalUrl(process.env.TEMPMAIL_PROVIDER_BASE_URL);
  const apiKey = (process.env.TEMPMAIL_PROVIDER_API_KEY || '').trim();

  if (!baseUrl || !apiKey) {
    return {
      ok: false,
      code: 'PROVIDER_NOT_CONFIGURED',
      message:
        'Live Temp Mail provider API is not connected yet. Configure TEMPMAIL_PROVIDER_BASE_URL and TEMPMAIL_PROVIDER_API_KEY on the server to provision active inboxes.',
    };
  }

  try {
    const endpoint = new URL('/v1/inboxes', baseUrl);
    const resp = await fetch(endpoint.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({domain}),
      signal: AbortSignal.timeout(10000),
    });

    if (!resp.ok) {
      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        message: 'Authorized Temp Mail provider rejected inbox creation.',
      };
    }

    const data = (await resp.json()) as {emailAddress?: string; id?: string};
    if (!data.emailAddress || !data.id) {
      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        message: 'Temp Mail provider response did not include an email address.',
      };
    }

    return {
      ok: true,
      emailAddress: String(data.emailAddress),
      providerRef: String(data.id),
    };
  } catch {
    return {
      ok: false,
      code: 'PROVIDER_ERROR',
      message: 'Unable to reach authorized Temp Mail provider endpoint.',
    };
  }
}

export async function fetchLiveTempMailMessages(
  providerRef: string,
): Promise<Array<{sender: string; subject: string; bodyText: string; receivedAt: string}>> {
  const baseUrl = isAllowedExternalUrl(process.env.TEMPMAIL_PROVIDER_BASE_URL);
  const apiKey = (process.env.TEMPMAIL_PROVIDER_API_KEY || '').trim();
  if (!baseUrl || !apiKey || !providerRef) {
    return [];
  }

  try {
    const endpoint = new URL(`/v1/inboxes/${encodeURIComponent(providerRef)}/messages`, baseUrl);
    const resp = await fetch(endpoint.toString(), {
      headers: {Authorization: `Bearer ${apiKey}`},
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      messages?: Array<{sender: string; subject: string; bodyText: string; receivedAt: string}>;
    };
    return Array.isArray(data.messages) ? data.messages : [];
  } catch {
    return [];
  }
}
