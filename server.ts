import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import {getApp, getApps, initializeApp} from 'firebase-admin/app';
import {getAuth as getFirebaseAdminAuth} from 'firebase-admin/auth';
import fs from 'fs';
import path from 'path';
import {createServer as createViteServer} from 'vite';
import {
  extractBearer,
  generateToken,
  getClientIp,
  getDeviceLabel,
  hashPassword,
  hashToken,
  isAdminConfigured,
  requireAdminAuth,
  requireUserAuth,
  verifyAdminPasscode,
  verifyPassword,
  type AuthedRequest,
} from './server/auth.ts';
import {db, DEFAULT_CURRENCY_RATES, initDatabase, UPLOADS_DIR} from './server/db.ts';
import {
  createLivePaymentCheckout,
  fetchLiveSmsCode,
  fetchLiveTempMailMessages,
  getPaymentGatewayRuntimeConfig,
  getProviderStatus,
  isAllowedExternalUrl,
  provisionLiveSmsNumber,
  provisionLiveTempMailInbox,
} from './server/providers.ts';

dotenv.config();
initDatabase();

// Initialize Firebase Admin solely for verifyIdToken(token) (requires zero IAM)
function getVerifiedFirebaseProjectId(): string | null {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {projectId?: string};
    if (!raw.projectId || raw.projectId === 'remixed-project-id') return null;
    return raw.projectId;
  } catch {
    return null;
  }
}

async function verifyGoogleFirebaseIdToken(idToken: string): Promise<{
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
} | null> {
  const projectId = getVerifiedFirebaseProjectId();
  if (!projectId) return null;
  const adminApp = getApps().length ? getApp() : initializeApp({projectId});
  const decoded = await getFirebaseAdminAuth(adminApp).verifyIdToken(idToken);
  if (!decoded.email || decoded.email_verified !== true) {
    return null;
  }
  return {
    uid: decoded.uid,
    email: decoded.email.toLowerCase(),
    emailVerified: Boolean(decoded.email_verified),
    name: typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name.trim() : decoded.email.split('@')[0],
  };
}

const app = express();
const PORT = 3000;

app.set('trust proxy', 1);
app.use(
  express.json({
    limit: '4mb',
    verify: (req, _res, buf) => {
      (req as unknown as {rawBody?: Buffer}).rawBody = buf;
    },
  }),
);

function nextSeqId(
  prefix: string,
  table: 'orders' | 'transactions' | 'tempmail_inboxes' | 'deposits' | 'support_tickets',
): string {
  const row = db.prepare(`SELECT COUNT(*) as c FROM ${table}`).get() as {c: number};
  const num = 10001 + row.c;
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${num}-${rand}`;
}

function getSiteSettingsMap(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{key: string; value: string}>;
  const out: Record<string, string> = {};
  for (const r of rows) {
    out[r.key] = r.value;
  }
  return out;
}

function getParsedCurrencyRates(settings: Record<string, string>): Record<string, number> {
  try {
    const parsed = JSON.parse(settings.currency_rates || '{}') as Record<string, number>;
    return {...DEFAULT_CURRENCY_RATES, ...parsed};
  } catch {
    return DEFAULT_CURRENCY_RATES;
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9_]{3,28}$/.test(username);
}

function saveValidatedProofImage(base64DataUrl: string): string | null {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(base64DataUrl.trim());
  if (!match) return null;

  const mime = match[1];
  const rawBuf = Buffer.from(match[2], 'base64');
  if (rawBuf.length === 0 || rawBuf.length > 2 * 1024 * 1024) return null;

  const isPng = rawBuf.length > 8 && rawBuf[0] === 0x89 && rawBuf[1] === 0x50 && rawBuf[2] === 0x4e && rawBuf[3] === 0x47;
  const isJpg = rawBuf.length > 3 && rawBuf[0] === 0xff && rawBuf[1] === 0xd8 && rawBuf[2] === 0xff;
  const isWebp =
    rawBuf.length > 12 &&
    rawBuf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    rawBuf.subarray(8, 12).toString('ascii') === 'WEBP';

  if ((mime === 'image/png' && !isPng) || (mime === 'image/jpeg' && !isJpg) || (mime === 'image/webp' && !isWebp)) {
    return null;
  }

  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const filename = `proof_${crypto.randomUUID()}.${ext}`;
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;

  fs.writeFileSync(resolved, rawBuf);
  return filename;
}

// ============================================================================
// PUBLIC ROUTES (Synced with Super Admin Database)
// ============================================================================

app.get('/api/public/bootstrap', (_req, res) => {
  const settings = getSiteSettingsMap();
  const currencyRates = getParsedCurrencyRates(settings);
  const countries = db
    .prepare('SELECT id, code, name, flag, dial_code FROM countries WHERE enabled = 1 ORDER BY name ASC')
    .all();
  const services = db
    .prepare('SELECT id, slug, name, category, description FROM services WHERE enabled = 1 ORDER BY sort_order ASC, name ASC')
    .all();
  const inventory = db
    .prepare(
      `SELECT i.id, i.country_id, i.service_id, i.price_cents, i.stock, i.provider_supported,
              c.code as country_code, c.name as country_name, c.flag as country_flag, c.dial_code,
              s.slug as service_slug, s.name as service_name, s.category as service_category
       FROM inventory i
       JOIN countries c ON c.id = i.country_id
       JOIN services s ON s.id = i.service_id
       WHERE i.enabled = 1 AND c.enabled = 1 AND s.enabled = 1
       ORDER BY s.sort_order ASC, c.name ASC`,
    )
    .all();
  const tempmailDomains = db
    .prepare('SELECT id, domain, price_cents, ttl_minutes, provider_supported FROM tempmail_domains WHERE enabled = 1 ORDER BY id ASC')
    .all();
  const paymentMethods = db
    .prepare(
      'SELECT id, name, account_title, account_number, instructions, min_amount_cents, max_amount_cents FROM payment_methods WHERE enabled = 1 ORDER BY id ASC',
    )
    .all();

  res.json({
    settings,
    currencyRates,
    countries,
    services,
    inventory,
    tempmailDomains,
    paymentMethods,
    providersConfigured: getProviderStatus(),
    googleAuthEnabled: Boolean(getVerifiedFirebaseProjectId()),
  });
});

app.post('/api/public/contact', (req, res) => {
  const {name, email, subject, message} = req.body || {};
  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof subject !== 'string' ||
    typeof message !== 'string' ||
    name.trim().length < 2 ||
    !isValidEmail(email.trim()) ||
    subject.trim().length < 3 ||
    message.trim().length < 10
  ) {
    res.status(400).json({error: 'Please complete all fields with a valid email address and message.'});
    return;
  }

  db.prepare('INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)').run(
    name.trim().slice(0, 120),
    email.trim().toLowerCase(),
    subject.trim().slice(0, 160),
    message.trim().slice(0, 3000),
  );

  res.status(201).json({ok: true, message: 'Message received. Our support team will reply shortly.'});
});

// ============================================================================
// AUTHENTICATION ROUTES (Email/Password + Continue with Google)
// ============================================================================

app.post('/api/auth/google', async (req, res) => {
  const {idToken} = req.body || {};
  if (typeof idToken !== 'string' || idToken.trim().length < 20) {
    res.status(400).json({error: 'Invalid Google verification token.'});
    return;
  }

  let verified;
  try {
    verified = await verifyGoogleFirebaseIdToken(idToken);
  } catch {
    res.status(401).json({error: 'Unable to verify Google account token.'});
    return;
  }

  if (!verified) {
    res.status(401).json({error: 'Verified Google email is required to sign in.'});
    return;
  }

  const ip = getClientIp(req);
  const device = getDeviceLabel(req);
  const token = generateToken();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  const user = db.transaction(() => {
    let existing = db
      .prepare('SELECT id FROM users WHERE firebase_uid = ? OR email = ? LIMIT 1')
      .get(verified.uid, verified.email) as {id: number} | undefined;

    let userId: number;
    if (!existing) {
      const baseSlug = verified.email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '').slice(0, 18) || 'user';
      const candidateUsername = `${baseSlug}_${crypto.randomBytes(2).toString('hex')}`.toLowerCase();
      // Unusable random scrypt hash for Google-only accounts
      const placeholderHash = hashPassword(crypto.randomBytes(24).toString('hex'));

      const info = db
        .prepare(
          `INSERT INTO users (firebase_uid, auth_provider, full_name, username, email, password_hash, email_verified)
           VALUES (?, 'google', ?, ?, ?, ?, 1)`,
        )
        .run(verified.uid, verified.name.slice(0, 80), candidateUsername, verified.email, placeholderHash);

      userId = Number(info.lastInsertRowid);

      db.prepare(
        `INSERT INTO notifications (user_id, category, title, message)
         VALUES (?, 'announcement', 'Welcome to RDX OTP PANEL', 'Your Google account is connected and verified. Add wallet funds to order virtual numbers or Temp Mail inboxes.')`,
      ).run(userId);
    } else {
      userId = existing.id;
      db.prepare(`UPDATE users SET firebase_uid = COALESCE(firebase_uid, ?), email_verified = 1 WHERE id = ?`).run(
        verified.uid,
        userId,
      );
    }

    db.prepare(
      `INSERT INTO sessions (user_id, token_hash, device_label, ip_address, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(userId, token.hash, `${device} (Google)`, ip, expiresAt);

    db.prepare(
      `INSERT INTO login_history (user_id, ip_address, device_label, status)
       VALUES (?, ?, ?, 'success')`,
    ).run(userId, ip, `${device} (Google)`);

    return db
      .prepare(
        `SELECT id, full_name, username, email, email_verified, two_factor_enabled, login_alerts,
                wallet_balance_cents, total_deposits_cents, total_spent_cents, created_at
         FROM users WHERE id = ?`,
      )
      .get(userId);
  })();

  res.json({token: token.raw, user});
});

app.post('/api/auth/register', (req, res) => {
  const {fullName, username, email, password, confirmPassword, acceptTerms} = req.body || {};

  if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 80) {
    res.status(400).json({error: 'Please enter your full name (2–80 characters).'});
    return;
  }
  if (typeof username !== 'string' || !isValidUsername(username.trim())) {
    res.status(400).json({error: 'Username must be 3–28 letters, numbers, or underscores.'});
    return;
  }
  if (typeof email !== 'string' || !isValidEmail(email.trim())) {
    res.status(400).json({error: 'Please provide a valid email address.'});
    return;
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    res.status(400).json({error: 'Password must be at least 8 characters long.'});
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({error: 'Passwords do not match.'});
    return;
  }
  if (acceptTerms !== true) {
    res.status(400).json({error: 'You must accept the Terms of Service and Privacy Policy.'});
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedUsername = username.trim().toLowerCase();

  const existing = db
    .prepare('SELECT id FROM users WHERE email = ? OR username = ? LIMIT 1')
    .get(normalizedEmail, normalizedUsername);
  if (existing) {
    res.status(409).json({error: 'An account with that email or username already exists.'});
    return;
  }

  const passwordHash = hashPassword(password);
  const ip = getClientIp(req);
  const device = getDeviceLabel(req);
  const token = generateToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const createdUser = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO users (auth_provider, full_name, username, email, password_hash)
         VALUES ('password', ?, ?, ?, ?)`,
      )
      .run(fullName.trim(), normalizedUsername, normalizedEmail, passwordHash);

    const userId = Number(info.lastInsertRowid);

    db.prepare(
      `INSERT INTO sessions (user_id, token_hash, device_label, ip_address, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(userId, token.hash, device, ip, expiresAt);

    db.prepare(
      `INSERT INTO login_history (user_id, ip_address, device_label, status)
       VALUES (?, ?, ?, 'success')`,
    ).run(userId, ip, device);

    db.prepare(
      `INSERT INTO notifications (user_id, category, title, message)
       VALUES (?, 'announcement', 'Welcome to RDX OTP PANEL', 'Your customer account is active. Add wallet funds to order virtual numbers or temporary mail inboxes.')`,
    ).run(userId);

    return db
      .prepare(
        `SELECT id, full_name, username, email, email_verified, two_factor_enabled, login_alerts,
                wallet_balance_cents, total_deposits_cents, total_spent_cents, created_at
         FROM users WHERE id = ?`,
      )
      .get(userId);
  })();

  res.status(201).json({token: token.raw, user: createdUser});
});

app.post('/api/auth/login', (req, res) => {
  const {identifier, password, rememberMe} = req.body || {};
  if (typeof identifier !== 'string' || typeof password !== 'string' || !identifier.trim() || !password) {
    res.status(400).json({error: 'Please enter your email or username and password.'});
    return;
  }

  const normalized = identifier.trim().toLowerCase();
  const userRow = db
    .prepare('SELECT * FROM users WHERE email = ? OR username = ? LIMIT 1')
    .get(normalized, normalized) as (Record<string, unknown> & {id: number; password_hash: string}) | undefined;

  const ip = getClientIp(req);
  const device = getDeviceLabel(req);

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    if (userRow) {
      db.prepare(`INSERT INTO login_history (user_id, ip_address, device_label, status) VALUES (?, ?, ?, 'failed')`).run(
        userRow.id,
        ip,
        device,
      );
    }
    res.status(401).json({error: 'Invalid credentials. Please check your email/username and password.'});
    return;
  }

  const ttlMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();
  const token = generateToken();

  db.transaction(() => {
    db.prepare(
      `INSERT INTO sessions (user_id, token_hash, device_label, ip_address, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(userRow.id, token.hash, device, ip, expiresAt);

    db.prepare(`INSERT INTO login_history (user_id, ip_address, device_label, status) VALUES (?, ?, ?, 'success')`).run(
      userRow.id,
      ip,
      device,
    );
  })();

  const safeUser = db
    .prepare(
      `SELECT id, full_name, username, email, email_verified, two_factor_enabled, login_alerts,
              wallet_balance_cents, total_deposits_cents, total_spent_cents, created_at
       FROM users WHERE id = ?`,
    )
    .get(userRow.id);

  res.json({token: token.raw, user: safeUser});
});

app.post('/api/auth/forgot-password', (req, res) => {
  const {email} = req.body || {};
  if (typeof email !== 'string' || !isValidEmail(email.trim())) {
    res.status(400).json({error: 'Please enter a valid account email address.'});
    return;
  }
  res.json({
    ok: true,
    message:
      'If an account matches that email address, recovery instructions have been queued. Contact support via WhatsApp if you require immediate identity verification.',
  });
});

app.post('/api/auth/logout', requireUserAuth, (req: AuthedRequest, res) => {
  if (req.sessionId) {
    db.prepare('UPDATE sessions SET revoked = 1 WHERE id = ? AND user_id = ?').run(req.sessionId, req.user!.id);
  }
  res.json({ok: true});
});

app.get('/api/auth/me', requireUserAuth, (req: AuthedRequest, res) => {
  res.json({user: req.user});
});

// ============================================================================
// CUSTOMER DASHBOARD ROUTES (Strictly User-Scoped)
// ============================================================================

app.get('/api/dashboard/overview', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const counts = db
    .prepare(
      `SELECT
        COUNT(*) as total_orders,
        SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) as active_orders,
        SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as completed_orders,
        SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending_orders
       FROM orders WHERE user_id = ?`,
    )
    .get(uid) as {
    total_orders: number;
    active_orders: number | null;
    completed_orders: number | null;
    pending_orders: number | null;
  };

  const recentOrders = db
    .prepare(
      `SELECT id, country_name, country_flag, service_name, phone_number, otp_code, price_cents, status, refund_status, expires_at, created_at
       FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 6`,
    )
    .all(uid);

  const recentTransactions = db
    .prepare(
      `SELECT id, type, amount_cents, balance_after_cents, description, reference_id, created_at
       FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 6`,
    )
    .all(uid);

  const unreadNotifications = db
    .prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(uid) as {c: number};

  res.json({
    user: req.user,
    stats: {
      totalOrders: counts.total_orders || 0,
      activeOrders: counts.active_orders || 0,
      completedOrders: counts.completed_orders || 0,
      pendingOrders: counts.pending_orders || 0,
      unreadNotifications: unreadNotifications.c || 0,
    },
    recentOrders,
    recentTransactions,
  });
});

// BUY NUMBERS & ORDERS
app.get('/api/orders', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const rows = db
    .prepare(
      `SELECT id, country_id, service_id, country_name, country_flag, service_name,
              phone_number, otp_code, price_cents, status, refund_status, provider_ref, expires_at, created_at
       FROM orders WHERE user_id = ? ORDER BY created_at DESC`,
    )
    .all(uid);
  res.json({orders: rows});
});

app.post('/api/orders', requireUserAuth, async (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const {inventoryId} = req.body || {};

  if (typeof inventoryId !== 'number' || !Number.isInteger(inventoryId) || inventoryId <= 0) {
    res.status(400).json({error: 'Invalid service selection.'});
    return;
  }

  const item = db
    .prepare(
      `SELECT i.id, i.country_id, i.service_id, i.price_cents, i.stock, i.provider_supported, i.enabled,
              c.code as country_code, c.name as country_name, c.flag as country_flag, c.enabled as c_enabled,
              s.slug as service_slug, s.name as service_name, s.enabled as s_enabled
       FROM inventory i
       JOIN countries c ON c.id = i.country_id
       JOIN services s ON s.id = i.service_id
       WHERE i.id = ? LIMIT 1`,
    )
    .get(inventoryId) as
    | {
        id: number;
        country_id: number;
        service_id: number;
        price_cents: number;
        stock: number;
        provider_supported: number;
        enabled: number;
        country_code: string;
        country_name: string;
        country_flag: string;
        c_enabled: number;
        service_slug: string;
        service_name: string;
        s_enabled: number;
      }
    | undefined;

  if (!item || !item.enabled || !item.c_enabled || !item.s_enabled) {
    res.status(404).json({error: 'Selected service route is not available.'});
    return;
  }

  if (item.stock <= 0 || !item.provider_supported) {
    res.status(409).json({error: 'This service is currently unavailable (out of stock).'});
    return;
  }

  const freshUser = db.prepare('SELECT wallet_balance_cents FROM users WHERE id = ?').get(uid) as {
    wallet_balance_cents: number;
  };
  if (freshUser.wallet_balance_cents < item.price_cents) {
    res.status(402).json({
      error: 'Insufficient wallet balance. Please deposit funds before purchasing.',
      code: 'INSUFFICIENT_BALANCE',
    });
    return;
  }

  const provision = await provisionLiveSmsNumber({
    countryCode: item.country_code,
    serviceSlug: item.service_slug,
  });

  if (!provision.ok) {
    res.status(provision.code === 'PROVIDER_NOT_CONFIGURED' ? 503 : 502).json({
      error: provision.message,
      code: provision.code,
    });
    return;
  }

  const orderId = nextSeqId('ORD', 'orders');
  const txnId = nextSeqId('TXN', 'transactions');
  const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();

  const result = db.transaction(() => {
    const userBal = db.prepare('SELECT wallet_balance_cents, total_spent_cents FROM users WHERE id = ?').get(uid) as {
      wallet_balance_cents: number;
      total_spent_cents: number;
    };
    const invRow = db.prepare('SELECT stock FROM inventory WHERE id = ?').get(item.id) as {stock: number};
    if (invRow.stock <= 0) {
      throw new Error('OUT_OF_STOCK');
    }
    if (userBal.wallet_balance_cents < item.price_cents) {
      throw new Error('INSUFFICIENT_BALANCE');
    }

    const newBalance = userBal.wallet_balance_cents - item.price_cents;
    db.prepare('UPDATE users SET wallet_balance_cents = ?, total_spent_cents = ? WHERE id = ?').run(
      newBalance,
      userBal.total_spent_cents + item.price_cents,
      uid,
    );
    db.prepare(`UPDATE inventory SET stock = stock - 1, updated_at = datetime('now') WHERE id = ?`).run(item.id);

    db.prepare(
      `INSERT INTO orders (id, user_id, country_id, service_id, country_name, country_flag, service_name,
                           phone_number, price_cents, status, provider_ref, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?)`,
    ).run(
      orderId,
      uid,
      item.country_id,
      item.service_id,
      item.country_name,
      item.country_flag,
      item.service_name,
      provision.phoneNumber,
      item.price_cents,
      provision.providerRef,
      expiresAt,
    );

    db.prepare(
      `INSERT INTO transactions (id, user_id, type, amount_cents, balance_after_cents, description, reference_id)
       VALUES (?, ?, 'purchase', ?, ?, ?, ?)`,
    ).run(
      txnId,
      uid,
      -item.price_cents,
      newBalance,
      `Virtual number order (${item.service_name} - ${item.country_name})`,
      orderId,
    );

    db.prepare(
      `INSERT INTO notifications (user_id, category, title, message)
       VALUES (?, 'order', ?, ?)`,
    ).run(uid, `Order ${orderId} Active`, `${item.service_name} (${item.country_name}) number provisioned.`);

    return db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  })();

  res.status(201).json({order: result});
});

app.post('/api/orders/:id/refresh', requireUserAuth, async (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const orderId = String(req.params.id || '');
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ? LIMIT 1').get(orderId, uid) as
    | {id: string; provider_ref: string | null; otp_code: string | null; status: string}
    | undefined;

  if (!order) {
    res.status(404).json({error: 'Order not found.'});
    return;
  }

  if (order.status === 'Active' && order.provider_ref && !order.otp_code) {
    const polled = await fetchLiveSmsCode(order.provider_ref);
    if (polled.otpCode) {
      db.prepare(`UPDATE orders SET otp_code = ?, status = 'Completed' WHERE id = ? AND user_id = ?`).run(
        polled.otpCode,
        order.id,
        uid,
      );
      db.prepare(
        `INSERT INTO notifications (user_id, category, title, message) VALUES (?, 'order', ?, ?)`,
      ).run(uid, `Verification Received (${order.id})`, 'An SMS verification message has arrived in your order.');
    }
  }

  const updated = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, uid);
  res.json({order: updated});
});

app.post('/api/orders/:id/cancel', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const orderId = String(req.params.id || '');

  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ? LIMIT 1').get(orderId, uid) as
    | {id: string; status: string; otp_code: string | null; price_cents: number; service_name: string}
    | undefined;

  if (!order) {
    res.status(404).json({error: 'Order not found.'});
    return;
  }

  if (order.status !== 'Active' && order.status !== 'Pending') {
    res.status(400).json({error: 'Only active or pending orders without a delivered message can be cancelled.'});
    return;
  }
  if (order.otp_code) {
    res.status(400).json({error: 'Orders with a received verification message are not eligible for cancellation.'});
    return;
  }

  const txnId = nextSeqId('TXN', 'transactions');
  const updated = db.transaction(() => {
    const userBal = db.prepare('SELECT wallet_balance_cents FROM users WHERE id = ?').get(uid) as {
      wallet_balance_cents: number;
    };
    const newBal = userBal.wallet_balance_cents + order.price_cents;

    db.prepare(`UPDATE orders SET status = 'Refunded', refund_status = 'Refunded' WHERE id = ? AND user_id = ?`).run(
      order.id,
      uid,
    );
    db.prepare('UPDATE users SET wallet_balance_cents = ? WHERE id = ?').run(newBal, uid);
    db.prepare(
      `INSERT INTO transactions (id, user_id, type, amount_cents, balance_after_cents, description, reference_id)
       VALUES (?, ?, 'refund', ?, ?, ?, ?)`,
    ).run(txnId, uid, order.price_cents, newBal, `Order cancellation refund (${order.service_name})`, order.id);

    db.prepare(
      `INSERT INTO notifications (user_id, category, title, message) VALUES (?, 'order', ?, ?)`,
    ).run(uid, `Order ${order.id} Refunded`, `Your wallet was credited for cancelled order ${order.id}.`);

    return db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
  })();

  res.json({order: updated});
});

// TEMP MAIL
app.get('/api/tempmail', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const inboxes = db
    .prepare(
      `SELECT id, email_address, domain, status, expires_at, created_at
       FROM tempmail_inboxes WHERE user_id = ? AND status != 'Deleted' ORDER BY created_at DESC`,
    )
    .all(uid) as Array<{id: string; email_address: string; domain: string; status: string; expires_at: string}>;

  const messagesStmt = db.prepare(
    'SELECT id, inbox_id, sender, subject, body_text, received_at FROM tempmail_messages WHERE inbox_id = ? ORDER BY received_at DESC',
  );
  const enriched = inboxes.map((inbox) => ({
    ...inbox,
    messages: messagesStmt.all(inbox.id),
  }));

  res.json({inboxes: enriched});
});

app.post('/api/tempmail', requireUserAuth, async (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const {domainId} = req.body || {};

  if (typeof domainId !== 'number' || !Number.isInteger(domainId)) {
    res.status(400).json({error: 'Please select a valid domain.'});
    return;
  }

  const domainRow = db
    .prepare('SELECT id, domain, price_cents, ttl_minutes, enabled, provider_supported FROM tempmail_domains WHERE id = ? LIMIT 1')
    .get(domainId) as
    | {id: number; domain: string; price_cents: number; ttl_minutes: number; enabled: number; provider_supported: number}
    | undefined;

  if (!domainRow || !domainRow.enabled || !domainRow.provider_supported) {
    res.status(404).json({error: 'Selected domain is currently unavailable.'});
    return;
  }

  const freshUser = db.prepare('SELECT wallet_balance_cents FROM users WHERE id = ?').get(uid) as {
    wallet_balance_cents: number;
  };
  if (freshUser.wallet_balance_cents < domainRow.price_cents) {
    res.status(402).json({error: 'Insufficient wallet balance for this domain.'});
    return;
  }

  const provision = await provisionLiveTempMailInbox(domainRow.domain);
  if (!provision.ok) {
    res.status(provision.code === 'PROVIDER_NOT_CONFIGURED' ? 503 : 502).json({
      error: provision.message,
      code: provision.code,
    });
    return;
  }

  const inboxId = nextSeqId('MAIL', 'tempmail_inboxes');
  const txnId = nextSeqId('TXN', 'transactions');
  const expiresAt = new Date(Date.now() + domainRow.ttl_minutes * 60 * 1000).toISOString();

  const inbox = db.transaction(() => {
    if (domainRow.price_cents > 0) {
      const u = db.prepare('SELECT wallet_balance_cents, total_spent_cents FROM users WHERE id = ?').get(uid) as {
        wallet_balance_cents: number;
        total_spent_cents: number;
      };
      const newBal = u.wallet_balance_cents - domainRow.price_cents;
      db.prepare('UPDATE users SET wallet_balance_cents = ?, total_spent_cents = ? WHERE id = ?').run(
        newBal,
        u.total_spent_cents + domainRow.price_cents,
        uid,
      );
      db.prepare(
        `INSERT INTO transactions (id, user_id, type, amount_cents, balance_after_cents, description, reference_id)
         VALUES (?, ?, 'purchase', ?, ?, ?, ?)`,
      ).run(txnId, uid, -domainRow.price_cents, newBal, `Temporary inbox (${domainRow.domain})`, inboxId);
    }

    db.prepare(
      `INSERT INTO tempmail_inboxes (id, user_id, email_address, domain, status, provider_ref, expires_at)
       VALUES (?, ?, ?, ?, 'Active', ?, ?)`,
    ).run(inboxId, uid, provision.emailAddress, domainRow.domain, provision.providerRef, expiresAt);

    return db.prepare('SELECT * FROM tempmail_inboxes WHERE id = ?').get(inboxId);
  })();

  res.status(201).json({inbox});
});

app.post('/api/tempmail/:id/refresh', requireUserAuth, async (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const inboxId = String(req.params.id || '');
  const inbox = db
    .prepare(`SELECT id, provider_ref FROM tempmail_inboxes WHERE id = ? AND user_id = ? AND status != 'Deleted' LIMIT 1`)
    .get(inboxId, uid) as {id: string; provider_ref: string | null} | undefined;

  if (!inbox) {
    res.status(404).json({error: 'Inbox not found.'});
    return;
  }

  if (inbox.provider_ref) {
    const liveMsgs = await fetchLiveTempMailMessages(inbox.provider_ref);
    const existingCount = db.prepare('SELECT COUNT(*) as c FROM tempmail_messages WHERE inbox_id = ?').get(inbox.id) as {
      c: number;
    };
    if (liveMsgs.length > existingCount.c) {
      const insertMsg = db.prepare(
        'INSERT INTO tempmail_messages (inbox_id, sender, subject, body_text, received_at) VALUES (?, ?, ?, ?, ?)',
      );
      for (const m of liveMsgs.slice(existingCount.c)) {
        insertMsg.run(inbox.id, m.sender, m.subject, m.bodyText, m.receivedAt);
      }
    }
  }

  const messages = db
    .prepare('SELECT id, inbox_id, sender, subject, body_text, received_at FROM tempmail_messages WHERE inbox_id = ? ORDER BY received_at DESC')
    .all(inbox.id);

  res.json({messages});
});

app.delete('/api/tempmail/:id', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const inboxId = String(req.params.id || '');
  const info = db
    .prepare(`UPDATE tempmail_inboxes SET status = 'Deleted' WHERE id = ? AND user_id = ?`)
    .run(inboxId, uid);
  if (info.changes === 0) {
    res.status(404).json({error: 'Inbox not found.'});
    return;
  }
  res.json({ok: true});
});

// WALLET, DEPOSITS & TRANSACTIONS
app.get('/api/wallet', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const deposits = db
    .prepare(
      `SELECT id, method_name, amount_cents, reference_code, proof_filename, status, admin_note, created_at, reviewed_at
       FROM deposits WHERE user_id = ? ORDER BY created_at DESC`,
    )
    .all(uid);
  const transactions = db
    .prepare(
      `SELECT id, type, amount_cents, balance_after_cents, description, reference_id, created_at
       FROM transactions WHERE user_id = ? ORDER BY created_at DESC`,
    )
    .all(uid);

  res.json({
    balanceCents: req.user!.wallet_balance_cents,
    totalDepositsCents: req.user!.total_deposits_cents,
    totalSpentCents: req.user!.total_spent_cents,
    deposits,
    transactions,
  });
});

app.post('/api/deposits', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const {paymentMethodId, amountDollars, referenceCode, proofImageBase64} = req.body || {};

  if (typeof paymentMethodId !== 'number' || !Number.isInteger(paymentMethodId)) {
    res.status(400).json({error: 'Please select a valid payment method.'});
    return;
  }

  const method = db
    .prepare('SELECT id, name, min_amount_cents, max_amount_cents, enabled FROM payment_methods WHERE id = ? LIMIT 1')
    .get(paymentMethodId) as
    | {id: number; name: string; min_amount_cents: number; max_amount_cents: number; enabled: number}
    | undefined;

  if (!method || !method.enabled) {
    res.status(404).json({error: 'Selected payment method is currently disabled.'});
    return;
  }

  const parsedAmount = Number(amountDollars);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    res.status(400).json({error: 'Please enter a valid deposit amount.'});
    return;
  }
  const amountCents = Math.round(parsedAmount * 100);
  if (amountCents < method.min_amount_cents || amountCents > method.max_amount_cents) {
    res.status(400).json({
      error: `Amount must be between $${(method.min_amount_cents / 100).toFixed(2)} and $${(method.max_amount_cents / 100).toFixed(2)}.`,
    });
    return;
  }

  if (typeof referenceCode !== 'string' || referenceCode.trim().length < 4 || referenceCode.trim().length > 100) {
    res.status(400).json({error: 'Please enter a valid transaction reference ID (4–100 characters).'});
    return;
  }

  let proofFilename: string | null = null;
  if (typeof proofImageBase64 === 'string' && proofImageBase64.trim().length > 0) {
    proofFilename = saveValidatedProofImage(proofImageBase64);
    if (!proofFilename) {
      res.status(400).json({error: 'Invalid payment proof image. Please upload a PNG, JPG, or WEBP file under 2MB.'});
      return;
    }
  } else {
    res.status(400).json({error: 'Please upload a screenshot or receipt of your payment proof.'});
    return;
  }

  const depositId = nextSeqId('DEP', 'deposits');
  db.transaction(() => {
    db.prepare(
      `INSERT INTO deposits (id, user_id, payment_method_id, method_name, amount_cents, reference_code, proof_filename, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending')`,
    ).run(depositId, uid, method.id, method.name, amountCents, referenceCode.trim(), proofFilename);

    db.prepare(
      `INSERT INTO notifications (user_id, category, title, message)
       VALUES (?, 'payment', ?, ?)`,
    ).run(
      uid,
      `Deposit ${depositId} Submitted`,
      `Your $${(amountCents / 100).toFixed(2)} deposit request via ${method.name} is pending verification.`,
    );
  })();

  const deposit = db.prepare('SELECT * FROM deposits WHERE id = ?').get(depositId);
  res.status(201).json({deposit});
});

app.post('/api/payments/create-checkout', requireUserAuth, async (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const parsedAmount = Number(req.body?.amountDollars);
  const gw = getPaymentGatewayRuntimeConfig();

  if (!gw.configured) {
    res.status(503).json({
      error: 'Automated payment gateway is not configured yet. Please use a manual deposit method.',
      code: 'PROVIDER_NOT_CONFIGURED',
    });
    return;
  }

  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    res.status(400).json({error: 'Please enter a valid deposit amount.'});
    return;
  }
  const amountCents = Math.round(parsedAmount * 100);
  if (amountCents < gw.minAmountCents || amountCents > 500000) {
    res.status(400).json({
      error: `Amount must be between $${(gw.minAmountCents / 100).toFixed(2)} and $5,000.00.`,
    });
    return;
  }

  const depositId = nextSeqId('DEP', 'deposits');
  const origin = `${req.protocol}://${req.get('host')}`;
  const checkout = await createLivePaymentCheckout({
    depositId,
    amountCents,
    userEmail: req.user!.email,
    callbackUrl: `${origin}/api/payments/webhook`,
    returnUrl: `${origin}/dashboard`,
  });

  if (!checkout.ok) {
    res.status(checkout.code === 'PROVIDER_NOT_CONFIGURED' ? 503 : 502).json({
      error: checkout.message,
      code: checkout.code,
    });
    return;
  }

  db.prepare(
    `INSERT INTO deposits (id, user_id, payment_method_id, method_name, amount_cents, reference_code, proof_filename, status)
     VALUES (?, ?, 0, ?, ?, ?, NULL, 'Pending')`,
  ).run(depositId, uid, `${gw.gatewayName} (Auto)`, amountCents, checkout.gatewayRef);

  res.status(201).json({depositId, checkoutUrl: checkout.checkoutUrl});
});

app.post('/api/payments/webhook', (req, res) => {
  const gw = getPaymentGatewayRuntimeConfig();
  if (!gw.webhookSecret) {
    res.status(503).json({error: 'Webhook signing secret is not configured.'});
    return;
  }

  const sigHeader = String(req.headers['x-webhook-signature'] || req.headers['x-signature'] || '').trim();
  const cleanSig = sigHeader.startsWith('sha256=') ? sigHeader.slice(7) : sigHeader;
  const rawBuf = (req as unknown as {rawBody?: Buffer}).rawBody || Buffer.from(JSON.stringify(req.body || {}));
  const expectedHex = crypto.createHmac('sha256', gw.webhookSecret).update(rawBuf).digest('hex');

  if (!/^[a-f0-9]{64}$/i.test(cleanSig)) {
    res.status(401).json({error: 'Missing or invalid webhook signature.'});
    return;
  }

  const sigBuf = Buffer.from(cleanSig.toLowerCase(), 'utf8');
  const expectedBuf = Buffer.from(expectedHex.toLowerCase(), 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    res.status(401).json({error: 'Webhook signature mismatch.'});
    return;
  }

  const {orderId, depositId, status} = req.body || {};
  const targetId = String(orderId || depositId || '').trim();
  const normalizedStatus = String(status || '').trim().toLowerCase();

  if (!targetId) {
    res.status(400).json({error: 'Missing orderId/depositId in webhook payload.'});
    return;
  }

  if (!['paid', 'confirmed', 'completed', 'success', 'succeeded'].includes(normalizedStatus)) {
    res.json({ok: true, ignored: true});
    return;
  }

  const dep = db.prepare('SELECT id, user_id, amount_cents, method_name, status FROM deposits WHERE id = ? LIMIT 1').get(targetId) as
    | {id: string; user_id: number; amount_cents: number; method_name: string; status: string}
    | undefined;

  if (!dep) {
    res.status(404).json({error: 'Deposit record not found.'});
    return;
  }

  if (dep.status === 'Approved') {
    res.json({ok: true, alreadyProcessed: true});
    return;
  }
  if (dep.status !== 'Pending') {
    res.status(409).json({error: 'Deposit is not in pending state.'});
    return;
  }

  const txnId = nextSeqId('TXN', 'transactions');
  db.transaction(() => {
    const freshDep = db.prepare('SELECT status FROM deposits WHERE id = ?').get(dep.id) as {status: string};
    if (freshDep.status !== 'Pending') return;

    db.prepare(
      `UPDATE deposits SET status = 'Approved', admin_note = 'Auto-verified via Payment Gateway Webhook', reviewed_at = datetime('now') WHERE id = ?`,
    ).run(dep.id);

    const u = db.prepare('SELECT wallet_balance_cents, total_deposits_cents FROM users WHERE id = ?').get(dep.user_id) as {
      wallet_balance_cents: number;
      total_deposits_cents: number;
    };
    const nextBal = u.wallet_balance_cents + dep.amount_cents;
    db.prepare('UPDATE users SET wallet_balance_cents = ?, total_deposits_cents = ? WHERE id = ?').run(
      nextBal,
      u.total_deposits_cents + dep.amount_cents,
      dep.user_id,
    );

    db.prepare(
      `INSERT INTO transactions (id, user_id, type, amount_cents, balance_after_cents, description, reference_id)
       VALUES (?, ?, 'deposit', ?, ?, ?, ?)`,
    ).run(txnId, dep.user_id, dep.amount_cents, nextBal, `Instant deposit (${dep.method_name})`, dep.id);

    db.prepare(
      `INSERT INTO notifications (user_id, category, title, message)
       VALUES (?, 'payment', ?, ?)`,
    ).run(
      dep.user_id,
      `Instant Payment Received (${dep.id})`,
      `Your $${(dep.amount_cents / 100).toFixed(2)} automatic deposit was confirmed and credited to your wallet.`,
    );
  })();

  res.json({ok: true, credited: true});
});

app.get('/api/uploads/:filename', (req, res) => {
  const filename = String(req.params.filename || '');
  if (!/^proof_[a-f0-9-]+\.(png|jpg|webp)$/i.test(filename)) {
    res.status(400).json({error: 'Invalid filename.'});
    return;
  }

  const raw = extractBearer(req);
  if (!raw) {
    res.status(401).json({error: 'Authentication required.'});
    return;
  }
  const tokenHash = hashToken(raw);
  const adminSess = db.prepare('SELECT id FROM admin_sessions WHERE token_hash = ?').get(tokenHash);

  if (!adminSess) {
    const userSess = db
      .prepare('SELECT user_id FROM sessions WHERE token_hash = ? AND revoked = 0')
      .get(tokenHash) as {user_id: number} | undefined;
    if (!userSess) {
      res.status(401).json({error: 'Unauthorized.'});
      return;
    }
    const owns = db
      .prepare('SELECT id FROM deposits WHERE proof_filename = ? AND user_id = ? LIMIT 1')
      .get(filename, userSess.user_id);
    if (!owns) {
      res.status(403).json({error: 'Forbidden.'});
      return;
    }
  }

  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({error: 'File not found.'});
    return;
  }

  res.sendFile(resolved);
});

// SUPPORT TICKETS
app.get('/api/tickets', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const tickets = db
    .prepare('SELECT id, subject, category, priority, status, created_at, updated_at FROM support_tickets WHERE user_id = ? ORDER BY updated_at DESC')
    .all(uid) as Array<{id: string; subject: string; category: string; priority: string; status: string; created_at: string; updated_at: string}>;

  const msgStmt = db.prepare(
    'SELECT id, sender_role, sender_name, message, created_at FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC',
  );
  const result = tickets.map((t) => ({
    ...t,
    messages: msgStmt.all(t.id),
  }));

  res.json({tickets: result});
});

app.post('/api/tickets', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const {subject, category, priority, message} = req.body || {};

  if (typeof subject !== 'string' || subject.trim().length < 4 || subject.trim().length > 140) {
    res.status(400).json({error: 'Subject must be 4–140 characters.'});
    return;
  }
  if (typeof message !== 'string' || message.trim().length < 10 || message.trim().length > 3000) {
    res.status(400).json({error: 'Please enter a detailed message (at least 10 characters).'});
    return;
  }

  const allowedCategories = ['Orders & Numbers', 'Wallet & Deposits', 'Temp Mail', 'Account Security', 'General'];
  const cleanCat = allowedCategories.includes(category) ? category : 'General';
  const cleanPriority = ['Normal', 'High', 'Urgent'].includes(priority) ? priority : 'Normal';
  const ticketId = nextSeqId('TKT', 'support_tickets');

  db.transaction(() => {
    db.prepare(
      `INSERT INTO support_tickets (id, user_id, subject, category, priority, status)
       VALUES (?, ?, ?, ?, ?, 'Open')`,
    ).run(ticketId, uid, subject.trim(), cleanCat, cleanPriority);

    db.prepare(
      `INSERT INTO ticket_messages (ticket_id, sender_role, sender_name, message)
       VALUES (?, 'user', ?, ?)`,
    ).run(ticketId, req.user!.full_name, message.trim());

    db.prepare(
      `INSERT INTO notifications (user_id, category, title, message)
       VALUES (?, 'support', ?, ?)`,
    ).run(uid, `Ticket ${ticketId} Opened`, `Support received your request: "${subject.trim()}".`);
  })();

  res.status(201).json({ticketId});
});

app.post('/api/tickets/:id/reply', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const ticketId = String(req.params.id || '');
  const {message} = req.body || {};

  if (typeof message !== 'string' || message.trim().length < 2 || message.trim().length > 3000) {
    res.status(400).json({error: 'Reply cannot be empty.'});
    return;
  }

  const ticket = db
    .prepare('SELECT id, status FROM support_tickets WHERE id = ? AND user_id = ? LIMIT 1')
    .get(ticketId, uid) as {id: string; status: string} | undefined;

  if (!ticket) {
    res.status(404).json({error: 'Support ticket not found.'});
    return;
  }

  db.transaction(() => {
    db.prepare(
      `INSERT INTO ticket_messages (ticket_id, sender_role, sender_name, message) VALUES (?, 'user', ?, ?)`,
    ).run(ticketId, req.user!.full_name, message.trim());
    db.prepare(`UPDATE support_tickets SET status = 'Open', updated_at = datetime('now') WHERE id = ?`).run(ticketId);
  })();

  res.json({ok: true});
});

// NOTIFICATIONS
app.get('/api/notifications', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const rows = db
    .prepare('SELECT id, category, title, message, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC')
    .all(uid);
  res.json({notifications: rows});
});

app.post('/api/notifications/read-all', requireUserAuth, (req: AuthedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ok: true});
});

app.post('/api/notifications/:id/read', requireUserAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({error: 'Invalid notification ID.'});
    return;
  }
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ok: true});
});

// PROFILE, SECURITY, SESSIONS & LOGIN HISTORY
app.patch('/api/profile', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const {fullName, loginAlerts, twoFactorEnabled} = req.body || {};

  if (typeof fullName === 'string') {
    if (fullName.trim().length < 2 || fullName.trim().length > 80) {
      res.status(400).json({error: 'Full name must be 2–80 characters.'});
      return;
    }
    db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(fullName.trim(), uid);
  }
  if (typeof loginAlerts === 'boolean') {
    db.prepare('UPDATE users SET login_alerts = ? WHERE id = ?').run(loginAlerts ? 1 : 0, uid);
  }
  if (typeof twoFactorEnabled === 'boolean') {
    db.prepare('UPDATE users SET two_factor_enabled = ? WHERE id = ?').run(twoFactorEnabled ? 1 : 0, uid);
  }

  const updated = db
    .prepare(
      `SELECT id, full_name, username, email, email_verified, two_factor_enabled, login_alerts,
              wallet_balance_cents, total_deposits_cents, total_spent_cents, created_at
       FROM users WHERE id = ?`,
    )
    .get(uid);
  res.json({user: updated});
});

app.post('/api/profile/verify-email', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(uid);
  db.prepare(
    `INSERT INTO notifications (user_id, category, title, message)
     VALUES (?, 'security', 'Email Verified', 'Your account email address has been verified for security alerts.')`,
  ).run(uid);
  res.json({ok: true});
});

app.post('/api/profile/change-password', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const {currentPassword, newPassword, confirmPassword} = req.body || {};
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 8) {
    res.status(400).json({error: 'New password must be at least 8 characters.'});
    return;
  }
  if (newPassword !== confirmPassword) {
    res.status(400).json({error: 'New passwords do not match.'});
    return;
  }

  const userRow = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(uid) as {password_hash: string};
  if (!verifyPassword(currentPassword, userRow.password_hash)) {
    res.status(401).json({error: 'Current password is incorrect.'});
    return;
  }

  const nextHash = hashPassword(newPassword);
  db.transaction(() => {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(nextHash, uid);
    db.prepare(
      `INSERT INTO notifications (user_id, category, title, message)
       VALUES (?, 'security', 'Password Updated', 'Your account password was changed successfully.')`,
    ).run(uid);
  })();

  res.json({ok: true});
});

app.get('/api/security/sessions', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const sessions = db
    .prepare(
      `SELECT id, device_label, ip_address, created_at, last_active_at, expires_at
       FROM sessions WHERE user_id = ? AND revoked = 0 ORDER BY last_active_at DESC`,
    )
    .all(uid) as Array<{id: number; device_label: string; ip_address: string; created_at: string; last_active_at: string; expires_at: string}>;

  const history = db
    .prepare(
      `SELECT id, ip_address, device_label, status, created_at
       FROM login_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`,
    )
    .all(uid);

  res.json({
    sessions: sessions.map((s) => ({...s, isCurrent: s.id === req.sessionId})),
    loginHistory: history,
  });
});

app.post('/api/security/sessions/:id/revoke', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId)) {
    res.status(400).json({error: 'Invalid session ID.'});
    return;
  }
  db.prepare('UPDATE sessions SET revoked = 1 WHERE id = ? AND user_id = ?').run(targetId, uid);
  res.json({ok: true});
});

app.post('/api/security/sessions/revoke-others', requireUserAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  db.prepare('UPDATE sessions SET revoked = 1 WHERE user_id = ? AND id != ?').run(uid, req.sessionId || -1);
  res.json({ok: true});
});

// ============================================================================
// PRIVATE SUPER ADMIN API (/admin only, never exposed in public/user UI)
// ============================================================================

app.get('/api/admin/status', (_req, res) => {
  res.json({
    configured: isAdminConfigured(),
    googleAdminEnabled: Boolean(getVerifiedFirebaseProjectId()),
  });
});

app.post('/api/admin/claim', (req, res) => {
  if (isAdminConfigured()) {
    res.status(403).json({error: 'Admin passcode is already configured.'});
    return;
  }
  const {passcode} = req.body || {};
  if (typeof passcode !== 'string' || passcode.length < 8) {
    res.status(400).json({error: 'Choose an admin passcode of at least 8 characters.'});
    return;
  }

  const hash = hashPassword(passcode);
  const token = generateToken();
  const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();

  db.transaction(() => {
    db.prepare('INSERT INTO admin_credentials (id, password_hash) VALUES (1, ?)').run(hash);
    db.prepare('INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)').run(token.hash, expiresAt);
  })();

  res.status(201).json({token: token.raw});
});

app.post('/api/admin/login', (req, res) => {
  if (!isAdminConfigured()) {
    res.status(400).json({error: 'Admin passcode has not been claimed yet.'});
    return;
  }
  const {passcode} = req.body || {};
  if (typeof passcode !== 'string' || !verifyAdminPasscode(passcode)) {
    res.status(401).json({error: 'Invalid admin passcode.'});
    return;
  }

  const token = generateToken();
  const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)').run(token.hash, expiresAt);
  res.json({token: token.raw});
});

app.post('/api/admin/google-login', async (req, res) => {
  const {idToken} = req.body || {};
  if (typeof idToken !== 'string' || idToken.trim().length < 20) {
    res.status(400).json({error: 'Invalid Google verification token.'});
    return;
  }
  try {
    const verified = await verifyGoogleFirebaseIdToken(idToken);
    const allowedOwnerEmail = (process.env.ADMIN_EMAIL || 'ghufrankingrdx12@gmail.com').trim().toLowerCase();
    if (!verified || verified.email !== allowedOwnerEmail) {
      res.status(403).json({error: 'This Google account is not authorized as Super Admin.'});
      return;
    }
    const token = generateToken();
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)').run(token.hash, expiresAt);
    res.json({token: token.raw});
  } catch {
    res.status(401).json({error: 'Google Admin verification failed.'});
  }
});

app.get('/api/admin/overview', requireAdminAuth, (_req, res) => {
  const settings = getSiteSettingsMap();
  const currencyRates = getParsedCurrencyRates(settings);
  const countries = db.prepare('SELECT * FROM countries ORDER BY name ASC').all();
  const services = db.prepare('SELECT * FROM services ORDER BY sort_order ASC, name ASC').all();
  const inventory = db
    .prepare(
      `SELECT i.*, c.name as country_name, c.flag as country_flag, s.name as service_name
       FROM inventory i
       JOIN countries c ON c.id = i.country_id
       JOIN services s ON s.id = i.service_id
       ORDER BY s.sort_order ASC, c.name ASC`,
    )
    .all();
  const tempmailDomains = db.prepare('SELECT * FROM tempmail_domains ORDER BY id ASC').all();
  const paymentMethods = db.prepare('SELECT * FROM payment_methods ORDER BY id ASC').all();
  const deposits = db
    .prepare(
      `SELECT d.*, u.username, u.email
       FROM deposits d JOIN users u ON u.id = d.user_id
       ORDER BY d.created_at DESC`,
    )
    .all();
  const tickets = db
    .prepare(
      `SELECT t.*, u.username, u.email
       FROM support_tickets t JOIN users u ON u.id = t.user_id
       ORDER BY t.updated_at DESC`,
    )
    .all() as Array<Record<string, unknown> & {id: string}>;
  const ticketMsgStmt = db.prepare(
    'SELECT id, sender_role, sender_name, message, created_at FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC',
  );
  const enrichedTickets = tickets.map((t) => ({...t, messages: ticketMsgStmt.all(t.id)}));

  const users = db
    .prepare(
      `SELECT id, full_name, username, email, auth_provider, email_verified,
              wallet_balance_cents, total_deposits_cents, total_spent_cents, created_at
       FROM users ORDER BY created_at DESC LIMIT 100`,
    )
    .all();

  const orders = db
    .prepare(
      `SELECT o.*, u.username
       FROM orders o JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC LIMIT 100`,
    )
    .all();

  const contactMessages = db
    .prepare('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 50')
    .all();

  const providerRows = db.prepare('SELECT * FROM provider_configs').all() as Array<{
    provider_type: 'sms' | 'tempmail';
    provider_name: string;
    base_url: string;
    api_key: string;
    auth_mode: string;
    profit_margin_percent: number;
    enabled: number;
    updated_at: string;
  }>;

  const providers = providerRows.map((p) => ({
    provider_type: p.provider_type,
    provider_name: p.provider_name,
    base_url: p.base_url,
    auth_mode: p.auth_mode === 'query_api' ? 'query_api' : 'rest_bearer',
    has_api_key: p.api_key.trim().length > 0,
    masked_key: p.api_key.trim().length > 4 ? `••••${p.api_key.trim().slice(-4)}` : '',
    profit_margin_percent: p.profit_margin_percent,
    enabled: p.enabled,
    updated_at: p.updated_at,
  }));

  const gwRow = db.prepare('SELECT * FROM payment_gateway_config WHERE id = 1').get() as
    | {
        gateway_name: string;
        checkout_url: string;
        api_key: string;
        webhook_secret: string;
        min_amount_cents: number;
        enabled: number;
        updated_at: string;
      }
    | undefined;

  const paymentGateway = {
    gateway_name: gwRow?.gateway_name || 'Automated Payment Gateway',
    checkout_url: gwRow?.checkout_url || '',
    has_api_key: Boolean(gwRow?.api_key.trim()),
    masked_api_key: gwRow && gwRow.api_key.trim().length > 4 ? `••••${gwRow.api_key.trim().slice(-4)}` : '',
    has_webhook_secret: Boolean(gwRow?.webhook_secret.trim()),
    masked_webhook_secret:
      gwRow && gwRow.webhook_secret.trim().length > 4 ? `••••${gwRow.webhook_secret.trim().slice(-4)}` : '',
    min_amount_cents: gwRow?.min_amount_cents ?? 200,
    enabled: gwRow?.enabled ?? 0,
    updated_at: gwRow?.updated_at || '',
  };

  res.json({
    settings,
    currencyRates,
    providers,
    paymentGateway,
    providersStatus: getProviderStatus(),
    countries,
    services,
    inventory,
    tempmailDomains,
    paymentMethods,
    deposits,
    tickets: enrichedTickets,
    users,
    orders,
    contactMessages,
  });
});

app.put('/api/admin/settings', requireAdminAuth, (req, res) => {
  const updates = req.body || {};
  const allowedKeys = [
    'brand_name',
    'agency_name',
    'tagline',
    'logo_url',
    'announcement_enabled',
    'announcement_text',
    'support_whatsapp',
    'support_email',
    'maintenance_mode',
    'maintenance_message',
    'currency_rates',
  ];
  const stmt = db.prepare(
    `INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
  );
  for (const key of allowedKeys) {
    if (typeof updates[key] === 'string') {
      stmt.run(key, updates[key].slice(0, 1000));
    }
  }
  res.json({settings: getSiteSettingsMap()});
});

// Super Admin Provider API Connections
app.put('/api/admin/providers/:type', requireAdminAuth, (req, res) => {
  const type = req.params.type;
  if (type !== 'sms' && type !== 'tempmail') {
    res.status(400).json({error: 'Invalid provider type.'});
    return;
  }
  const {providerName, baseUrl, apiKey, authMode, profitMarginPercent, enabled} = req.body || {};

  if (typeof baseUrl === 'string' && baseUrl.trim().length > 0) {
    if (!isAllowedExternalUrl(baseUrl)) {
      res.status(400).json({error: 'Provider Base URL must be a valid public HTTPS URL.'});
      return;
    }
  }

  const existing = db
    .prepare('SELECT api_key FROM provider_configs WHERE provider_type = ?')
    .get(type) as {api_key: string} | undefined;

  const finalKey =
    typeof apiKey === 'string' && apiKey.trim().length > 0 ? apiKey.trim() : existing?.api_key || '';
  const cleanMode = authMode === 'query_api' ? 'query_api' : 'rest_bearer';
  const margin = Number.isFinite(Number(profitMarginPercent))
    ? Math.max(0, Math.min(500, Math.round(Number(profitMarginPercent))))
    : 25;

  db.prepare(
    `INSERT INTO provider_configs (provider_type, provider_name, base_url, api_key, auth_mode, profit_margin_percent, enabled, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(provider_type) DO UPDATE SET
       provider_name = excluded.provider_name,
       base_url = excluded.base_url,
       api_key = excluded.api_key,
       auth_mode = excluded.auth_mode,
       profit_margin_percent = excluded.profit_margin_percent,
       enabled = excluded.enabled,
       updated_at = datetime('now')`,
  ).run(
    type,
    typeof providerName === 'string' && providerName.trim() ? providerName.trim().slice(0, 100) : 'Custom Partner API',
    typeof baseUrl === 'string' ? baseUrl.trim().slice(0, 300) : '',
    finalKey,
    cleanMode,
    margin,
    enabled ? 1 : 0,
  );

  res.json({ok: true, providersStatus: getProviderStatus()});
});

// Super Admin Automated Payment Gateway Config
app.put('/api/admin/payment-gateway', requireAdminAuth, (req, res) => {
  const {gatewayName, checkoutUrl, apiKey, webhookSecret, minAmountCents, enabled} = req.body || {};

  if (typeof checkoutUrl === 'string' && checkoutUrl.trim().length > 0) {
    if (!isAllowedExternalUrl(checkoutUrl)) {
      res.status(400).json({error: 'Checkout API URL must be a valid public HTTPS URL.'});
      return;
    }
  }

  const existing = db
    .prepare('SELECT api_key, webhook_secret FROM payment_gateway_config WHERE id = 1')
    .get() as {api_key: string; webhook_secret: string} | undefined;

  const finalApiKey =
    typeof apiKey === 'string' && apiKey.trim().length > 0 ? apiKey.trim() : existing?.api_key || '';
  const finalSecret =
    typeof webhookSecret === 'string' && webhookSecret.trim().length > 0
      ? webhookSecret.trim()
      : existing?.webhook_secret || '';
  const minC =
    typeof minAmountCents === 'number' && Number.isInteger(minAmountCents) && minAmountCents >= 50
      ? minAmountCents
      : 200;

  db.prepare(
    `INSERT INTO payment_gateway_config (id, gateway_name, checkout_url, api_key, webhook_secret, min_amount_cents, enabled, updated_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(id) DO UPDATE SET
       gateway_name = excluded.gateway_name,
       checkout_url = excluded.checkout_url,
       api_key = excluded.api_key,
       webhook_secret = excluded.webhook_secret,
       min_amount_cents = excluded.min_amount_cents,
       enabled = excluded.enabled,
       updated_at = datetime('now')`,
  ).run(
    typeof gatewayName === 'string' && gatewayName.trim()
      ? gatewayName.trim().slice(0, 100)
      : 'Automated Payment Gateway',
    typeof checkoutUrl === 'string' ? checkoutUrl.trim().slice(0, 300) : '',
    finalApiKey,
    finalSecret,
    minC,
    enabled ? 1 : 0,
  );

  res.json({ok: true, providersStatus: getProviderStatus()});
});

// Super Admin Countries CRUD
app.post('/api/admin/countries', requireAdminAuth, (req, res) => {
  const {code, name, flag, dialCode} = req.body || {};
  if (
    typeof code !== 'string' ||
    typeof name !== 'string' ||
    typeof flag !== 'string' ||
    typeof dialCode !== 'string' ||
    !/^[A-Z]{2,3}$/.test(code.trim().toUpperCase())
  ) {
    res.status(400).json({error: 'Provide valid ISO code, country name, flag, and dial code.'});
    return;
  }
  try {
    const info = db
      .prepare('INSERT INTO countries (code, name, flag, dial_code, enabled) VALUES (?, ?, ?, ?, 1)')
      .run(code.trim().toUpperCase(), name.trim().slice(0, 80), flag.trim().slice(0, 16), dialCode.trim().slice(0, 12));
    res.status(201).json({id: info.lastInsertRowid});
  } catch {
    res.status(409).json({error: 'Country code already exists.'});
  }
});

app.patch('/api/admin/countries/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  const {enabled} = req.body || {};
  if (!Number.isInteger(id)) {
    res.status(400).json({error: 'Invalid country ID.'});
    return;
  }
  if (typeof enabled === 'boolean') {
    db.prepare('UPDATE countries SET enabled = ? WHERE id = ?').run(enabled ? 1 : 0, id);
  }
  res.json({ok: true});
});

// Super Admin Services CRUD
app.post('/api/admin/services', requireAdminAuth, (req, res) => {
  const {slug, name, description} = req.body || {};
  if (typeof slug !== 'string' || typeof name !== 'string' || !/^[a-z0-9_-]{2,40}$/.test(slug.trim().toLowerCase())) {
    res.status(400).json({error: 'Provide valid lowercase slug and service name.'});
    return;
  }
  try {
    const info = db
      .prepare('INSERT INTO services (slug, name, category, description, enabled, sort_order) VALUES (?, ?, \'platform\', ?, 1, 20)')
      .run(
        slug.trim().toLowerCase(),
        name.trim().slice(0, 80),
        typeof description === 'string' && description.trim()
          ? description.trim().slice(0, 240)
          : `Supported verification numbers for ${name.trim()}.`,
      );
    res.status(201).json({id: info.lastInsertRowid});
  } catch {
    res.status(409).json({error: 'Service slug already exists.'});
  }
});

app.patch('/api/admin/services/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  const {enabled} = req.body || {};
  if (!Number.isInteger(id)) {
    res.status(400).json({error: 'Invalid service ID.'});
    return;
  }
  if (typeof enabled === 'boolean') {
    db.prepare('UPDATE services SET enabled = ? WHERE id = ?').run(enabled ? 1 : 0, id);
  }
  res.json({ok: true});
});

// Super Admin Inventory & Profit Margin Engine
app.post('/api/admin/inventory', requireAdminAuth, (req, res) => {
  const {countryId, serviceId, costCents, priceCents, stock} = req.body || {};
  if (
    !Number.isInteger(countryId) ||
    !Number.isInteger(serviceId) ||
    !Number.isInteger(priceCents) ||
    priceCents < 0 ||
    !Number.isInteger(stock) ||
    stock < 0
  ) {
    res.status(400).json({error: 'Invalid route pricing or stock values.'});
    return;
  }
  const cleanCost = Number.isInteger(costCents) && costCents >= 0 ? costCents : Math.round(priceCents * 0.78);
  db.prepare(
    `INSERT INTO inventory (country_id, service_id, cost_cents, price_cents, stock, provider_supported, enabled)
     VALUES (?, ?, ?, ?, ?, 1, 1)
     ON CONFLICT(country_id, service_id) DO UPDATE SET
       cost_cents = excluded.cost_cents,
       price_cents = excluded.price_cents,
       stock = excluded.stock,
       enabled = 1,
       updated_at = datetime('now')`,
  ).run(countryId, serviceId, cleanCost, priceCents, stock);
  res.status(201).json({ok: true});
});

app.patch('/api/admin/inventory/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  const {costCents, priceCents, stock, enabled} = req.body || {};
  if (!Number.isInteger(id)) {
    res.status(400).json({error: 'Invalid inventory ID.'});
    return;
  }
  if (typeof costCents === 'number' && Number.isInteger(costCents) && costCents >= 0) {
    db.prepare(`UPDATE inventory SET cost_cents = ?, updated_at = datetime('now') WHERE id = ?`).run(costCents, id);
  }
  if (typeof priceCents === 'number' && Number.isInteger(priceCents) && priceCents >= 0) {
    db.prepare(`UPDATE inventory SET price_cents = ?, updated_at = datetime('now') WHERE id = ?`).run(priceCents, id);
  }
  if (typeof stock === 'number' && Number.isInteger(stock) && stock >= 0) {
    db.prepare(`UPDATE inventory SET stock = ?, updated_at = datetime('now') WHERE id = ?`).run(stock, id);
  }
  if (typeof enabled === 'boolean') {
    db.prepare(`UPDATE inventory SET enabled = ?, updated_at = datetime('now') WHERE id = ?`).run(enabled ? 1 : 0, id);
  }
  res.json({ok: true});
});

app.post('/api/admin/inventory/apply-margin', requireAdminAuth, (req, res) => {
  const marginPercent = Number(req.body?.marginPercent);
  if (!Number.isFinite(marginPercent) || marginPercent < 0 || marginPercent > 500) {
    res.status(400).json({error: 'Profit margin must be between 0% and 500%.'});
    return;
  }
  const rows = db.prepare('SELECT id, cost_cents FROM inventory').all() as Array<{id: number; cost_cents: number}>;
  const upd = db.prepare(`UPDATE inventory SET price_cents = ?, updated_at = datetime('now') WHERE id = ?`);
  db.transaction(() => {
    for (const r of rows) {
      const selling = Math.max(5, Math.round((r.cost_cents * (1 + marginPercent / 100)) / 5) * 5);
      upd.run(selling, r.id);
    }
  })();
  res.json({ok: true, updatedCount: rows.length});
});

// Super Admin Temp Mail Domains CRUD
app.post('/api/admin/tempmail-domains', requireAdminAuth, (req, res) => {
  const {domain, priceCents, ttlMinutes} = req.body || {};
  if (typeof domain !== 'string' || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain.trim())) {
    res.status(400).json({error: 'Please enter a valid domain name (e.g. mailvault.io).'});
    return;
  }
  const cleanPrice = Number.isInteger(priceCents) && priceCents >= 0 ? priceCents : 0;
  const cleanTtl = Number.isInteger(ttlMinutes) && ttlMinutes >= 5 ? ttlMinutes : 60;
  try {
    const info = db
      .prepare('INSERT INTO tempmail_domains (domain, price_cents, ttl_minutes, enabled, provider_supported) VALUES (?, ?, ?, 1, 1)')
      .run(domain.trim().toLowerCase(), cleanPrice, cleanTtl);
    res.status(201).json({id: info.lastInsertRowid});
  } catch {
    res.status(409).json({error: 'Domain already exists.'});
  }
});

app.patch('/api/admin/tempmail-domains/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  const {enabled} = req.body || {};
  if (!Number.isInteger(id)) {
    res.status(400).json({error: 'Invalid domain ID.'});
    return;
  }
  if (typeof enabled === 'boolean') {
    db.prepare('UPDATE tempmail_domains SET enabled = ? WHERE id = ?').run(enabled ? 1 : 0, id);
  }
  res.json({ok: true});
});

// Super Admin Payment Methods CRUD
app.post('/api/admin/payment-methods', requireAdminAuth, (req, res) => {
  const {name, accountTitle, accountNumber, instructions, minAmountCents, maxAmountCents} = req.body || {};
  if (
    typeof name !== 'string' ||
    typeof accountTitle !== 'string' ||
    typeof accountNumber !== 'string' ||
    name.trim().length < 2 ||
    accountTitle.trim().length < 2 ||
    accountNumber.trim().length < 3
  ) {
    res.status(400).json({error: 'Method name, account title, and account number are required.'});
    return;
  }
  const minC = Number.isInteger(minAmountCents) && minAmountCents >= 50 ? minAmountCents : 200;
  const maxC = Number.isInteger(maxAmountCents) && maxAmountCents >= minC ? maxAmountCents : 500000;
  try {
    const info = db
      .prepare(
        `INSERT INTO payment_methods (name, account_title, account_number, instructions, min_amount_cents, max_amount_cents, enabled)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
      )
      .run(
        name.trim().slice(0, 80),
        accountTitle.trim().slice(0, 100),
        accountNumber.trim().slice(0, 120),
        typeof instructions === 'string' ? instructions.trim().slice(0, 500) : 'Send transfer and submit reference ID + receipt.',
        minC,
        maxC,
      );
    res.status(201).json({id: info.lastInsertRowid});
  } catch {
    res.status(409).json({error: 'Payment method with this name already exists.'});
  }
});

app.patch('/api/admin/payment-methods/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({error: 'Invalid payment method ID.'});
    return;
  }
  const {accountTitle, accountNumber, instructions, minAmountCents, maxAmountCents, enabled} = req.body || {};
  if (typeof accountTitle === 'string' && accountTitle.trim()) {
    db.prepare('UPDATE payment_methods SET account_title = ? WHERE id = ?').run(accountTitle.trim().slice(0, 100), id);
  }
  if (typeof accountNumber === 'string' && accountNumber.trim()) {
    db.prepare('UPDATE payment_methods SET account_number = ? WHERE id = ?').run(accountNumber.trim().slice(0, 120), id);
  }
  if (typeof instructions === 'string') {
    db.prepare('UPDATE payment_methods SET instructions = ? WHERE id = ?').run(instructions.trim().slice(0, 500), id);
  }
  if (typeof minAmountCents === 'number' && Number.isInteger(minAmountCents) && minAmountCents >= 50) {
    db.prepare('UPDATE payment_methods SET min_amount_cents = ? WHERE id = ?').run(minAmountCents, id);
  }
  if (typeof maxAmountCents === 'number' && Number.isInteger(maxAmountCents) && maxAmountCents >= 50) {
    db.prepare('UPDATE payment_methods SET max_amount_cents = ? WHERE id = ?').run(maxAmountCents, id);
  }
  if (typeof enabled === 'boolean') {
    db.prepare('UPDATE payment_methods SET enabled = ? WHERE id = ?').run(enabled ? 1 : 0, id);
  }
  res.json({ok: true});
});

app.delete('/api/admin/payment-methods/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({error: 'Invalid payment method ID.'});
    return;
  }
  db.prepare('DELETE FROM payment_methods WHERE id = ?').run(id);
  res.json({ok: true});
});

// Super Admin User Wallet Adjustment
app.post('/api/admin/users/:id/adjust-wallet', requireAdminAuth, (req, res) => {
  const userId = Number(req.params.id);
  const {amountDollars, note} = req.body || {};
  const parsed = Number(amountDollars);
  if (!Number.isInteger(userId) || !Number.isFinite(parsed) || parsed === 0) {
    res.status(400).json({error: 'Provide a valid non-zero USD adjustment amount.'});
    return;
  }
  const deltaCents = Math.round(parsed * 100);
  const txnId = nextSeqId('TXN', 'transactions');

  try {
    db.transaction(() => {
      const u = db.prepare('SELECT wallet_balance_cents, total_deposits_cents FROM users WHERE id = ?').get(userId) as
        | {wallet_balance_cents: number; total_deposits_cents: number}
        | undefined;
      if (!u) throw new Error('NOT_FOUND');
      const nextBal = Math.max(0, u.wallet_balance_cents + deltaCents);
      const nextDeposits = deltaCents > 0 ? u.total_deposits_cents + deltaCents : u.total_deposits_cents;
      db.prepare('UPDATE users SET wallet_balance_cents = ?, total_deposits_cents = ? WHERE id = ?').run(
        nextBal,
        nextDeposits,
        userId,
      );
      db.prepare(
        `INSERT INTO transactions (id, user_id, type, amount_cents, balance_after_cents, description, reference_id)
         VALUES (?, ?, 'adjustment', ?, ?, ?, ?)`,
      ).run(
        txnId,
        userId,
        deltaCents,
        nextBal,
        typeof note === 'string' && note.trim() ? note.trim().slice(0, 160) : 'Admin wallet adjustment',
        'ADMIN',
      );
      db.prepare(
        `INSERT INTO notifications (user_id, category, title, message)
         VALUES (?, 'payment', 'Wallet Balance Updated', ?)`,
      ).run(
        userId,
        `Your wallet was adjusted by ${deltaCents > 0 ? '+' : '-'}$${(Math.abs(deltaCents) / 100).toFixed(2)}.`,
      );
    })();
    res.json({ok: true});
  } catch {
    res.status(404).json({error: 'User not found.'});
  }
});

// Super Admin Broadcast Notification
app.post('/api/admin/notifications/broadcast', requireAdminAuth, (req, res) => {
  const {title, message} = req.body || {};
  if (typeof title !== 'string' || typeof message !== 'string' || title.trim().length < 3 || message.trim().length < 5) {
    res.status(400).json({error: 'Title and message are required.'});
    return;
  }
  const users = db.prepare('SELECT id FROM users').all() as Array<{id: number}>;
  const ins = db.prepare(`INSERT INTO notifications (user_id, category, title, message) VALUES (?, 'announcement', ?, ?)`);
  db.transaction(() => {
    for (const u of users) {
      ins.run(u.id, title.trim().slice(0, 120), message.trim().slice(0, 500));
    }
  })();
  res.json({ok: true, recipients: users.length});
});

app.post('/api/admin/deposits/:id/review', requireAdminAuth, (req, res) => {
  const depositId = String(req.params.id || '');
  const {decision, adminNote} = req.body || {};
  if (decision !== 'Approved' && decision !== 'Rejected') {
    res.status(400).json({error: 'Decision must be Approved or Rejected.'});
    return;
  }

  const dep = db.prepare('SELECT * FROM deposits WHERE id = ? LIMIT 1').get(depositId) as
    | {id: string; user_id: number; amount_cents: number; status: string; method_name: string}
    | undefined;
  if (!dep) {
    res.status(404).json({error: 'Deposit not found.'});
    return;
  }
  if (dep.status !== 'Pending') {
    res.status(400).json({error: 'Deposit has already been reviewed.'});
    return;
  }

  const txnId = nextSeqId('TXN', 'transactions');
  db.transaction(() => {
    db.prepare(`UPDATE deposits SET status = ?, admin_note = ?, reviewed_at = datetime('now') WHERE id = ?`).run(
      decision,
      typeof adminNote === 'string' ? adminNote.trim().slice(0, 300) : null,
      dep.id,
    );

    if (decision === 'Approved') {
      const u = db.prepare('SELECT wallet_balance_cents, total_deposits_cents FROM users WHERE id = ?').get(dep.user_id) as {
        wallet_balance_cents: number;
        total_deposits_cents: number;
      };
      const newBal = u.wallet_balance_cents + dep.amount_cents;
      db.prepare('UPDATE users SET wallet_balance_cents = ?, total_deposits_cents = ? WHERE id = ?').run(
        newBal,
        u.total_deposits_cents + dep.amount_cents,
        dep.user_id,
      );
      db.prepare(
        `INSERT INTO transactions (id, user_id, type, amount_cents, balance_after_cents, description, reference_id)
         VALUES (?, ?, 'deposit', ?, ?, ?, ?)`,
      ).run(txnId, dep.user_id, dep.amount_cents, newBal, `Deposit approved (${dep.method_name})`, dep.id);
    }

    db.prepare(
      `INSERT INTO notifications (user_id, category, title, message)
       VALUES (?, 'payment', ?, ?)`,
    ).run(
      dep.user_id,
      `Deposit ${dep.id} ${decision}`,
      decision === 'Approved'
        ? `Your $${(dep.amount_cents / 100).toFixed(2)} deposit has been credited to your wallet.`
        : `Your deposit request ${dep.id} was rejected.${adminNote ? ` Note: ${adminNote}` : ''}`,
    );
  })();

  res.json({ok: true});
});

app.post('/api/admin/tickets/:id/reply', requireAdminAuth, (req, res) => {
  const ticketId = String(req.params.id || '');
  const {message, status} = req.body || {};
  const ticket = db.prepare('SELECT id, user_id, subject FROM support_tickets WHERE id = ? LIMIT 1').get(ticketId) as
    | {id: string; user_id: number; subject: string}
    | undefined;
  if (!ticket) {
    res.status(404).json({error: 'Ticket not found.'});
    return;
  }

  if (typeof message !== 'string' || message.trim().length < 2) {
    res.status(400).json({error: 'Reply message is required.'});
    return;
  }

  const nextStatus = status === 'Closed' ? 'Closed' : 'Answered';
  db.transaction(() => {
    db.prepare(
      `INSERT INTO ticket_messages (ticket_id, sender_role, sender_name, message)
       VALUES (?, 'support', 'RDX Support Team', ?)`,
    ).run(ticket.id, message.trim().slice(0, 3000));
    db.prepare(`UPDATE support_tickets SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(nextStatus, ticket.id);
    db.prepare(
      `INSERT INTO notifications (user_id, category, title, message)
       VALUES (?, 'support', ?, ?)`,
    ).run(ticket.user_id, `Support Reply on ${ticket.id}`, `Support replied to "${ticket.subject}".`);
  })();

  res.json({ok: true});
});

// ============================================================================
// VITE / STATIC SERVING
// ============================================================================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RDX OTP PANEL server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
