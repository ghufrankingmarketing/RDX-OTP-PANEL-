import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const dataDir = path.resolve(process.cwd(), 'data');
const uploadsDir = path.resolve(dataDir, 'uploads');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, {recursive: true});
}
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, {recursive: true});
}

export const UPLOADS_DIR = uploadsDir;
export const db = new Database(path.resolve(dataDir, 'rdx_panel.db'));

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export const DEFAULT_CURRENCY_RATES: Record<string, number> = {
  USD: 1,
  PKR: 278.5,
  IDR: 15850,
  EUR: 0.92,
  GBP: 0.79,
  AED: 3.67,
  INR: 84.5,
};

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      firebase_uid TEXT UNIQUE,
      auth_provider TEXT NOT NULL DEFAULT 'password',
      full_name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      email_verified INTEGER NOT NULL DEFAULT 0,
      two_factor_enabled INTEGER NOT NULL DEFAULT 0,
      login_alerts INTEGER NOT NULL DEFAULT 1,
      wallet_balance_cents INTEGER NOT NULL DEFAULT 0,
      total_deposits_cents INTEGER NOT NULL DEFAULT 0,
      total_spent_cents INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      device_label TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_active_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      revoked INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS login_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      ip_address TEXT NOT NULL,
      device_label TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('success', 'failed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS admin_credentials (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      password_hash TEXT NOT NULL,
      claimed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS provider_configs (
      provider_type TEXT PRIMARY KEY CHECK (provider_type IN ('sms', 'tempmail')),
      provider_name TEXT NOT NULL,
      base_url TEXT NOT NULL DEFAULT '',
      api_key TEXT NOT NULL DEFAULT '',
      auth_mode TEXT NOT NULL DEFAULT 'rest_bearer',
      profit_margin_percent INTEGER NOT NULL DEFAULT 25,
      enabled INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payment_gateway_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      gateway_name TEXT NOT NULL DEFAULT 'Automated Payment Gateway',
      checkout_url TEXT NOT NULL DEFAULT '',
      api_key TEXT NOT NULL DEFAULT '',
      webhook_secret TEXT NOT NULL DEFAULT '',
      min_amount_cents INTEGER NOT NULL DEFAULT 200,
      enabled INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS countries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      flag TEXT NOT NULL,
      dial_code TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('sms', 'tempmail', 'otp', 'platform')),
      description TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      country_id INTEGER NOT NULL,
      service_id INTEGER NOT NULL,
      cost_cents INTEGER NOT NULL DEFAULT 0,
      price_cents INTEGER NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      provider_supported INTEGER NOT NULL DEFAULT 1,
      enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (country_id, service_id),
      FOREIGN KEY (country_id) REFERENCES countries(id) ON DELETE CASCADE,
      FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tempmail_domains (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      domain TEXT NOT NULL UNIQUE,
      price_cents INTEGER NOT NULL DEFAULT 0,
      ttl_minutes INTEGER NOT NULL DEFAULT 60,
      enabled INTEGER NOT NULL DEFAULT 1,
      provider_supported INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS payment_methods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      account_title TEXT NOT NULL,
      account_number TEXT NOT NULL,
      instructions TEXT NOT NULL,
      min_amount_cents INTEGER NOT NULL DEFAULT 500,
      max_amount_cents INTEGER NOT NULL DEFAULT 500000,
      enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      country_id INTEGER NOT NULL,
      service_id INTEGER NOT NULL,
      country_name TEXT NOT NULL,
      country_flag TEXT NOT NULL,
      service_name TEXT NOT NULL,
      phone_number TEXT,
      otp_code TEXT,
      price_cents INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Pending', 'Active', 'Completed', 'Cancelled', 'Refunded')),
      refund_status TEXT NOT NULL DEFAULT 'None' CHECK (refund_status IN ('None', 'Refunded')),
      provider_ref TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tempmail_inboxes (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      email_address TEXT NOT NULL,
      domain TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Active', 'Expired', 'Deleted')),
      provider_ref TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tempmail_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inbox_id TEXT NOT NULL,
      sender TEXT NOT NULL,
      subject TEXT NOT NULL,
      body_text TEXT NOT NULL,
      received_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (inbox_id) REFERENCES tempmail_inboxes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS deposits (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      payment_method_id INTEGER NOT NULL,
      method_name TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      reference_code TEXT NOT NULL,
      proof_filename TEXT,
      status TEXT NOT NULL CHECK (status IN ('Pending', 'Approved', 'Rejected')),
      admin_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('deposit', 'purchase', 'refund', 'adjustment')),
      amount_cents INTEGER NOT NULL,
      balance_after_cents INTEGER NOT NULL,
      description TEXT NOT NULL,
      reference_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      subject TEXT NOT NULL,
      category TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'Normal',
      status TEXT NOT NULL CHECK (status IN ('Open', 'Answered', 'Closed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ticket_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id TEXT NOT NULL,
      sender_role TEXT NOT NULL CHECK (sender_role IN ('user', 'support')),
      sender_name TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('order', 'payment', 'security', 'announcement', 'support')),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe schema migrations for existing DBs
  const userCols = db.prepare(`PRAGMA table_info(users)`).all() as Array<{name: string}>;
  if (!userCols.some((c) => c.name === 'firebase_uid')) {
    db.exec(`ALTER TABLE users ADD COLUMN firebase_uid TEXT`);
    db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid) WHERE firebase_uid IS NOT NULL`);
  }
  if (!userCols.some((c) => c.name === 'auth_provider')) {
    db.exec(`ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'password'`);
  }

  const invCols = db.prepare(`PRAGMA table_info(inventory)`).all() as Array<{name: string}>;
  if (!invCols.some((c) => c.name === 'cost_cents')) {
    db.exec(`ALTER TABLE inventory ADD COLUMN cost_cents INTEGER NOT NULL DEFAULT 0`);
    db.exec(`UPDATE inventory SET cost_cents = CAST(ROUND(price_cents * 0.78) AS INTEGER) WHERE cost_cents = 0`);
  }

  const provCols = db.prepare(`PRAGMA table_info(provider_configs)`).all() as Array<{name: string}>;
  if (!provCols.some((c) => c.name === 'auth_mode')) {
    db.exec(`ALTER TABLE provider_configs ADD COLUMN auth_mode TEXT NOT NULL DEFAULT 'rest_bearer'`);
  }

  seedInitialCatalog();
}

function seedInitialCatalog(): void {
  const insertSetting = db.prepare('INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)');
  const defaults: Array<[string, string]> = [
    ['brand_name', 'RDX OTP PANEL'],
    ['agency_name', 'GHUFRAN KING DIGITAL'],
    ['tagline', 'Your Digital Growth Partner.'],
    ['logo_url', ''],
    ['announcement_enabled', 'true'],
    ['announcement_text', '🚀 RDX OTP PANEL IS LIVE! | Virtual Numbers | Temp Mail | Secure & Simple'],
    ['support_whatsapp', '+92 311 3106280'],
    ['support_email', 'support@rdxotppanel.com'],
    ['maintenance_mode', 'false'],
    ['maintenance_message', 'Scheduled maintenance is currently underway. Services will resume shortly.'],
    ['currency_rates', JSON.stringify(DEFAULT_CURRENCY_RATES)],
  ];
  for (const [k, v] of defaults) {
    insertSetting.run(k, v);
  }

  const insertProv = db.prepare(
    'INSERT OR IGNORE INTO provider_configs (provider_type, provider_name, base_url, api_key, auth_mode, profit_margin_percent, enabled) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  insertProv.run('sms', 'Primary SMS API Partner', '', '', 'rest_bearer', 25, 0);
  insertProv.run('tempmail', 'Primary TempMail API Partner', '', '', 'rest_bearer', 20, 0);

  db.prepare(
    `INSERT OR IGNORE INTO payment_gateway_config (id, gateway_name, checkout_url, api_key, webhook_secret, min_amount_cents, enabled)
     VALUES (1, 'Automated Payment Gateway', '', '', '', 200, 0)`,
  ).run();

  const countryCount = db.prepare('SELECT COUNT(*) as c FROM countries').get() as {c: number};
  if (countryCount.c === 0) {
    const insertCountry = db.prepare('INSERT INTO countries (code, name, flag, dial_code, enabled) VALUES (?, ?, ?, ?, ?)');
    const countries = [
      ['US', 'United States', '🇺🇸', '+1', 1],
      ['GB', 'United Kingdom', '🇬🇧', '+44', 1],
      ['CA', 'Canada', '🇨🇦', '+1', 1],
      ['PK', 'Pakistan', '🇵🇰', '+92', 1],
      ['DE', 'Germany', '🇩🇪', '+49', 1],
      ['NL', 'Netherlands', '🇳🇱', '+31', 1],
      ['FR', 'France', '🇫🇷', '+33', 1],
      ['AE', 'United Arab Emirates', '🇦🇪', '+971', 1],
      ['SG', 'Singapore', '🇸🇬', '+65', 1],
      ['ID', 'Indonesia', '🇮🇩', '+62', 1],
    ];
    for (const c of countries) {
      insertCountry.run(...c);
    }
  }

  const serviceCount = db.prepare('SELECT COUNT(*) as c FROM services').get() as {c: number};
  if (serviceCount.c === 0) {
    const insertService = db.prepare(
      'INSERT INTO services (slug, name, category, description, enabled, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
    );
    const services = [
      ['whatsapp', 'WhatsApp', 'platform', 'Dedicated single-use verification numbers for WhatsApp accounts.', 1, 1],
      ['telegram', 'Telegram', 'platform', 'Instant SMS activation numbers for Telegram registration.', 1, 2],
      ['google', 'Google & Gmail', 'platform', 'Supported virtual numbers for Google workspace verification.', 1, 3],
      ['openai', 'OpenAI / ChatGPT', 'platform', 'Reliable phone verification for AI developer accounts.', 1, 4],
      ['instagram', 'Instagram', 'platform', 'Private OTP reception for Instagram creator and business profiles.', 1, 5],
      ['facebook', 'Facebook', 'platform', 'Supported virtual lines for Meta and Facebook verification.', 1, 6],
      ['tiktok', 'TikTok', 'platform', 'Quick SMS verification codes for TikTok onboarding.', 1, 7],
      ['discord', 'Discord', 'platform', 'Secure phone verification for Discord communities.', 1, 8],
      ['amazon', 'Amazon', 'platform', 'Marketplace account verification across supported regions.', 1, 9],
      ['microsoft', 'Microsoft', 'platform', 'Virtual verification lines for Microsoft and Azure accounts.', 1, 10],
    ];
    for (const s of services) {
      insertService.run(...s);
    }
  }

  const inventoryCount = db.prepare('SELECT COUNT(*) as c FROM inventory').get() as {c: number};
  if (inventoryCount.c === 0) {
    const allCountries = db.prepare('SELECT id, code FROM countries').all() as Array<{id: number; code: string}>;
    const allServices = db.prepare('SELECT id, slug FROM services').all() as Array<{id: number; slug: string}>;
    const insertInv = db.prepare(
      'INSERT INTO inventory (country_id, service_id, cost_cents, price_cents, stock, provider_supported, enabled) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );

    const basePrices: Record<string, number> = {
      whatsapp: 145,
      telegram: 110,
      google: 95,
      openai: 165,
      instagram: 85,
      facebook: 90,
      tiktok: 80,
      discord: 75,
      amazon: 120,
      microsoft: 105,
    };

    const countryMultiplier: Record<string, number> = {
      US: 1.25,
      GB: 1.2,
      CA: 1.2,
      PK: 0.7,
      DE: 1.35,
      NL: 1.15,
      FR: 1.25,
      AE: 1.45,
      SG: 1.3,
      ID: 0.65,
    };

    for (const c of allCountries) {
      for (const s of allServices) {
        const base = basePrices[s.slug] ?? 100;
        const mult = countryMultiplier[c.code] ?? 1;
        const priceCents = Math.round((base * mult) / 5) * 5;
        const costCents = Math.round(priceCents * 0.78);
        const hash = (c.id * 17 + s.id * 31) % 10;
        const stock = hash === 0 || hash === 5 ? 0 : hash * 28 + 14;
        insertInv.run(c.id, s.id, costCents, priceCents, stock, 1, 1);
      }
    }
  }

  const domainCount = db.prepare('SELECT COUNT(*) as c FROM tempmail_domains').get() as {c: number};
  if (domainCount.c === 0) {
    const insertDomain = db.prepare(
      'INSERT INTO tempmail_domains (domain, price_cents, ttl_minutes, enabled, provider_supported) VALUES (?, ?, ?, ?, ?)',
    );
    insertDomain.run('rdxmail.io', 0, 60, 1, 1);
    insertDomain.run('gkdigital.mail', 25, 120, 1, 1);
    insertDomain.run('vaultbox.net', 50, 240, 1, 1);
  }

  const methodCount = db.prepare('SELECT COUNT(*) as c FROM payment_methods').get() as {c: number};
  if (methodCount.c === 0) {
    const insertMethod = db.prepare(
      'INSERT INTO payment_methods (name, account_title, account_number, instructions, min_amount_cents, max_amount_cents, enabled) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );
    insertMethod.run(
      'EasyPaisa / JazzCash (PK)',
      'GHUFRAN KING DIGITAL',
      '+92 311 3106280',
      'Send the exact PKR/USD-equivalent amount via EasyPaisa or JazzCash, enter your 11-digit Transaction ID below, and upload your receipt screenshot for verification.',
      200,
      50000,
      1,
    );
    insertMethod.run(
      'USDT (TRC20)',
      'RDX Treasury Wallet',
      'Configure in Admin Settings',
      'Transfer USDT on the TRON (TRC20) network only. Paste the TXID hash below and attach confirmation screenshot.',
      500,
      200000,
      1,
    );
    insertMethod.run(
      'Bank Transfer / IBFT',
      'GHUFRAN KING DIGITAL',
      'Configure in Admin Settings',
      'Complete an IBFT transfer and submit your bank reference code alongside the transfer receipt.',
      1000,
      500000,
      1,
    );
  }
}
