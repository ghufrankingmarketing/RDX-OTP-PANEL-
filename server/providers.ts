import net from 'net';
import {db} from './db.ts';

export interface ProviderStatus {
  sms: boolean;
  tempmail: boolean;
  paymentGateway: boolean;
}

export type ProviderAuthMode = 'rest_bearer' | 'query_api';

interface ProviderRow {
  provider_type: 'sms' | 'tempmail';
  provider_name: string;
  base_url: string;
  api_key: string;
  auth_mode: string;
  profit_margin_percent: number;
  enabled: number;
}

interface PaymentGatewayRow {
  gateway_name: string;
  checkout_url: string;
  api_key: string;
  webhook_secret: string;
  min_amount_cents: number;
  enabled: number;
}

export function isAllowedExternalUrl(rawUrl: string | undefined): URL | null {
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

function resolveProviderConfig(type: 'sms' | 'tempmail'): {
  baseUrl: URL | null;
  apiKey: string;
  authMode: ProviderAuthMode;
} {
  const envUrl =
    type === 'sms' ? process.env.SMS_PROVIDER_BASE_URL : process.env.TEMPMAIL_PROVIDER_BASE_URL;
  const envKey =
    type === 'sms' ? process.env.SMS_PROVIDER_API_KEY : process.env.TEMPMAIL_PROVIDER_API_KEY;
  const envMode =
    type === 'sms' ? process.env.SMS_PROVIDER_AUTH_MODE : process.env.TEMPMAIL_PROVIDER_AUTH_MODE;

  const cleanEnvUrl = isAllowedExternalUrl(envUrl);
  const cleanEnvKey = (envKey || '').trim();
  if (cleanEnvUrl && cleanEnvKey.length > 0) {
    return {
      baseUrl: cleanEnvUrl,
      apiKey: cleanEnvKey,
      authMode: envMode === 'query_api' ? 'query_api' : 'rest_bearer',
    };
  }

  const dbRow = db
    .prepare('SELECT base_url, api_key, auth_mode, enabled FROM provider_configs WHERE provider_type = ? LIMIT 1')
    .get(type) as Pick<ProviderRow, 'base_url' | 'api_key' | 'auth_mode' | 'enabled'> | undefined;

  if (dbRow && dbRow.enabled === 1) {
    const dbUrl = isAllowedExternalUrl(dbRow.base_url);
    const dbKey = (dbRow.api_key || '').trim();
    if (dbUrl && dbKey.length > 0) {
      return {
        baseUrl: dbUrl,
        apiKey: dbKey,
        authMode: dbRow.auth_mode === 'query_api' ? 'query_api' : 'rest_bearer',
      };
    }
  }

  return {baseUrl: null, apiKey: '', authMode: 'rest_bearer'};
}

export function getPaymentGatewayRuntimeConfig(): {
  configured: boolean;
  gatewayName: string;
  checkoutUrl: URL | null;
  apiKey: string;
  webhookSecret: string;
  minAmountCents: number;
} {
  const envSecret = (process.env.PAYMENT_GATEWAY_SECRET || '').trim();
  const envCheckout = isAllowedExternalUrl(process.env.PAYMENT_GATEWAY_CHECKOUT_URL);
  const envKey = (process.env.PAYMENT_GATEWAY_API_KEY || '').trim();

  if (envSecret && envCheckout && envKey) {
    return {
      configured: true,
      gatewayName: 'Environment Payment Gateway',
      checkoutUrl: envCheckout,
      apiKey: envKey,
      webhookSecret: envSecret,
      minAmountCents: 200,
    };
  }

  const row = db
    .prepare('SELECT gateway_name, checkout_url, api_key, webhook_secret, min_amount_cents, enabled FROM payment_gateway_config WHERE id = 1')
    .get() as PaymentGatewayRow | undefined;

  if (row && row.enabled === 1) {
    const cleanUrl = isAllowedExternalUrl(row.checkout_url);
    const key = (row.api_key || '').trim();
    const secret = (row.webhook_secret || '').trim();
    if (cleanUrl && key.length > 0 && secret.length > 0) {
      return {
        configured: true,
        gatewayName: row.gateway_name || 'Automated Payment Gateway',
        checkoutUrl: cleanUrl,
        apiKey: key,
        webhookSecret: secret,
        minAmountCents: row.min_amount_cents || 200,
      };
    }
  }

  return {
    configured: false,
    gatewayName: row?.gateway_name || 'Automated Payment Gateway',
    checkoutUrl: null,
    apiKey: '',
    webhookSecret: envSecret || (row?.webhook_secret || '').trim(),
    minAmountCents: row?.min_amount_cents || 200,
  };
}

export function getProviderStatus(): ProviderStatus {
  const sms = resolveProviderConfig('sms');
  const mail = resolveProviderConfig('tempmail');
  const gateway = getPaymentGatewayRuntimeConfig();

  return {
    sms: Boolean(sms.baseUrl && sms.apiKey),
    tempmail: Boolean(mail.baseUrl && mail.apiKey),
    paymentGateway: gateway.configured,
  };
}

export async function provisionLiveSmsNumber(params: {
  countryCode: string;
  serviceSlug: string;
}): Promise<
  | {ok: true; phoneNumber: string; providerRef: string}
  | {ok: false; code: 'PROVIDER_NOT_CONFIGURED' | 'PROVIDER_ERROR'; message: string}
> {
  const {baseUrl, apiKey, authMode} = resolveProviderConfig('sms');

  if (!baseUrl || !apiKey) {
    return {
      ok: false,
      code: 'PROVIDER_NOT_CONFIGURED',
      message:
        'Live SMS provider API is not connected yet. Configure it in the Super Admin Panel or via server environment variables to issue real virtual numbers.',
    };
  }

  try {
    if (authMode === 'query_api') {
      const endpoint = new URL(baseUrl.toString());
      endpoint.searchParams.set('api_key', apiKey);
      endpoint.searchParams.set('action', 'getNumber');
      endpoint.searchParams.set('service', params.serviceSlug);
      endpoint.searchParams.set('country', params.countryCode);

      const resp = await fetch(endpoint.toString(), {
        method: 'GET',
        signal: AbortSignal.timeout(10000),
      });
      if (!resp.ok) {
        return {
          ok: false,
          code: 'PROVIDER_ERROR',
          message: 'Authorized SMS provider returned an error for this route.',
        };
      }
      const rawText = (await resp.text()).trim();
      if (rawText.startsWith('ACCESS_NUMBER:')) {
        const parts = rawText.split(':');
        if (parts.length >= 3 && parts[1] && parts[2]) {
          return {ok: true, providerRef: parts[1].trim(), phoneNumber: parts[2].trim()};
        }
      }
      try {
        const json = JSON.parse(rawText) as {id?: string; activationId?: string; phoneNumber?: string; phone?: string};
        const ref = json.id || json.activationId;
        const phone = json.phoneNumber || json.phone;
        if (ref && phone) {
          return {ok: true, providerRef: String(ref), phoneNumber: String(phone)};
        }
      } catch {
        // fall through
      }
      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        message: 'SMS provider currently has no live number available for this selection.',
      };
    }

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
  const {baseUrl, apiKey, authMode} = resolveProviderConfig('sms');
  if (!baseUrl || !apiKey || !providerRef) {
    return {otpCode: null};
  }

  try {
    if (authMode === 'query_api') {
      const endpoint = new URL(baseUrl.toString());
      endpoint.searchParams.set('api_key', apiKey);
      endpoint.searchParams.set('action', 'getStatus');
      endpoint.searchParams.set('id', providerRef);

      const resp = await fetch(endpoint.toString(), {signal: AbortSignal.timeout(8000)});
      if (!resp.ok) return {otpCode: null};
      const rawText = (await resp.text()).trim();
      if (rawText.startsWith('STATUS_OK:')) {
        const code = rawText.slice('STATUS_OK:'.length).trim();
        return {otpCode: code || null};
      }
      try {
        const json = JSON.parse(rawText) as {otpCode?: string | null; code?: string | null};
        const c = json.otpCode || json.code;
        return {otpCode: c ? String(c) : null};
      } catch {
        return {otpCode: null};
      }
    }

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
  const {baseUrl, apiKey} = resolveProviderConfig('tempmail');

  if (!baseUrl || !apiKey) {
    return {
      ok: false,
      code: 'PROVIDER_NOT_CONFIGURED',
      message:
        'Live Temp Mail provider API is not connected yet. Configure it in the Super Admin Panel or via server environment variables to provision active inboxes.',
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
  const {baseUrl, apiKey} = resolveProviderConfig('tempmail');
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

export async function createLivePaymentCheckout(params: {
  depositId: string;
  amountCents: number;
  userEmail: string;
  callbackUrl: string;
  returnUrl: string;
}): Promise<
  | {ok: true; checkoutUrl: string; gatewayRef: string}
  | {ok: false; code: 'PROVIDER_NOT_CONFIGURED' | 'PROVIDER_ERROR'; message: string}
> {
  const gw = getPaymentGatewayRuntimeConfig();
  if (!gw.configured || !gw.checkoutUrl || !gw.apiKey) {
    return {
      ok: false,
      code: 'PROVIDER_NOT_CONFIGURED',
      message: 'Automated payment gateway is not configured yet. Please use an available manual payment method.',
    };
  }

  try {
    const resp = await fetch(gw.checkoutUrl.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${gw.apiKey}`,
      },
      body: JSON.stringify({
        orderId: params.depositId,
        amountUsd: Number((params.amountCents / 100).toFixed(2)),
        currency: 'USD',
        customerEmail: params.userEmail,
        webhookUrl: params.callbackUrl,
        returnUrl: params.returnUrl,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!resp.ok) {
      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        message: 'Payment gateway could not create an instant checkout session.',
      };
    }

    const data = (await resp.json()) as {checkoutUrl?: string; url?: string; paymentUrl?: string; id?: string};
    const rawTarget = data.checkoutUrl || data.url || data.paymentUrl;
    const validTarget = isAllowedExternalUrl(rawTarget);
    if (!validTarget) {
      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        message: 'Payment gateway did not return a valid HTTPS checkout URL.',
      };
    }

    return {
      ok: true,
      checkoutUrl: validTarget.toString(),
      gatewayRef: String(data.id || params.depositId),
    };
  } catch {
    return {
      ok: false,
      code: 'PROVIDER_ERROR',
      message: 'Unable to reach automated payment gateway endpoint.',
    };
  }
}
