export interface SiteSettings {
  brand_name: string;
  agency_name: string;
  tagline: string;
  logo_url: string;
  announcement_enabled: string;
  announcement_text: string;
  support_whatsapp: string;
  support_email: string;
  maintenance_mode: string;
  maintenance_message: string;
}

export interface Country {
  id: number;
  code: string;
  name: string;
  flag: string;
  dial_code: string;
}

export interface ServiceItem {
  id: number;
  slug: string;
  name: string;
  category: 'sms' | 'tempmail' | 'otp' | 'platform';
  description: string;
}

export interface InventoryItem {
  id: number;
  country_id: number;
  service_id: number;
  price_cents: number;
  stock: number;
  provider_supported: number;
  country_code: string;
  country_name: string;
  country_flag: string;
  dial_code: string;
  service_slug: string;
  service_name: string;
  service_category: string;
}

export interface TempMailDomain {
  id: number;
  domain: string;
  price_cents: number;
  ttl_minutes: number;
  provider_supported: number;
}

export interface PaymentMethod {
  id: number;
  name: string;
  account_title: string;
  account_number: string;
  instructions: string;
  min_amount_cents: number;
  max_amount_cents: number;
}

export interface PublicBootstrap {
  settings: SiteSettings;
  currencyRates: Record<string, number>;
  countries: Country[];
  services: ServiceItem[];
  inventory: InventoryItem[];
  tempmailDomains: TempMailDomain[];
  paymentMethods: PaymentMethod[];
  providersConfigured: {
    sms: boolean;
    tempmail: boolean;
    paymentGateway: boolean;
  };
  googleAuthEnabled: boolean;
}

export interface UserProfile {
  id: number;
  full_name: string;
  username: string;
  email: string;
  email_verified: number;
  two_factor_enabled: number;
  login_alerts: number;
  wallet_balance_cents: number;
  total_deposits_cents: number;
  total_spent_cents: number;
  created_at: string;
}

export interface OrderRecord {
  id: string;
  country_id: number;
  service_id: number;
  country_name: string;
  country_flag: string;
  service_name: string;
  phone_number: string | null;
  otp_code: string | null;
  price_cents: number;
  status: 'Pending' | 'Active' | 'Completed' | 'Cancelled' | 'Refunded';
  refund_status: 'None' | 'Refunded';
  provider_ref: string | null;
  expires_at: string;
  created_at: string;
}

export interface TempMailMessage {
  id: number;
  inbox_id: string;
  sender: string;
  subject: string;
  body_text: string;
  received_at: string;
}

export interface TempMailInbox {
  id: string;
  email_address: string;
  domain: string;
  status: 'Active' | 'Expired' | 'Deleted';
  expires_at: string;
  created_at: string;
  messages: TempMailMessage[];
}

export interface DepositRecord {
  id: string;
  method_name: string;
  amount_cents: number;
  reference_code: string;
  proof_filename: string | null;
  status: 'Pending' | 'Approved' | 'Rejected';
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface TransactionRecord {
  id: string;
  type: 'deposit' | 'purchase' | 'refund' | 'adjustment';
  amount_cents: number;
  balance_after_cents: number;
  description: string;
  reference_id: string | null;
  created_at: string;
}

export interface TicketMessage {
  id: number;
  sender_role: 'user' | 'support';
  sender_name: string;
  message: string;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  subject: string;
  category: string;
  priority: string;
  status: 'Open' | 'Answered' | 'Closed';
  created_at: string;
  updated_at: string;
  messages: TicketMessage[];
}

export interface AppNotification {
  id: number;
  category: 'order' | 'payment' | 'security' | 'announcement' | 'support';
  title: string;
  message: string;
  is_read: number;
  created_at: string;
}

export interface ActiveSession {
  id: number;
  device_label: string;
  ip_address: string;
  created_at: string;
  last_active_at: string;
  expires_at: string;
  isCurrent: boolean;
}

export interface LoginHistoryRow {
  id: number;
  ip_address: string;
  device_label: string;
  status: 'success' | 'failed';
  created_at: string;
}
