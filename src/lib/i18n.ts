export type CurrencyCode = 'USD' | 'PKR' | 'IDR' | 'EUR' | 'GBP' | 'AED' | 'INR';
export type LanguageCode = 'en' | 'ur' | 'id' | 'ar';

export const CURRENCY_META: Record<CurrencyCode, {symbol: string; label: string; decimals: number}> = {
  USD: {symbol: '$', label: 'USD ($)', decimals: 2},
  PKR: {symbol: 'Rs ', label: 'PKR (Rs)', decimals: 0},
  IDR: {symbol: 'Rp ', label: 'IDR (Rp)', decimals: 0},
  EUR: {symbol: '€', label: 'EUR (€)', decimals: 2},
  GBP: {symbol: '£', label: 'GBP (£)', decimals: 2},
  AED: {symbol: 'AED ', label: 'AED', decimals: 2},
  INR: {symbol: '₹', label: 'INR (₹)', decimals: 0},
};

export const LANGUAGE_META: Record<LanguageCode, {label: string; native: string; dir: 'ltr' | 'rtl'}> = {
  en: {label: 'English', native: 'English', dir: 'ltr'},
  ur: {label: 'Urdu', native: 'اردو', dir: 'rtl'},
  id: {label: 'Indonesian', native: 'Bahasa Indonesia', dir: 'ltr'},
  ar: {label: 'Arabic', native: 'العربية', dir: 'rtl'},
};

export function detectDefaultCurrency(): CurrencyCode {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const lang = (navigator.language || '').toLowerCase();
    if (tz.includes('Karachi') || lang.startsWith('ur')) return 'PKR';
    if (tz.includes('Jakarta') || tz.includes('Makassar') || tz.includes('Jayapura') || lang.startsWith('id')) {
      return 'IDR';
    }
    if (tz.includes('Dubai') || tz.includes('Riyadh') || lang.startsWith('ar')) return 'AED';
    if (tz.includes('Kolkata') || tz.includes('Calcutta') || lang.startsWith('hi')) return 'INR';
    if (tz.includes('London') || lang === 'en-gb') return 'GBP';
    if (tz.startsWith('Europe/')) return 'EUR';
  } catch {
    // ignore
  }
  return 'USD';
}

export function detectDefaultLanguage(): LanguageCode {
  try {
    const lang = (navigator.language || '').toLowerCase();
    if (lang.startsWith('ur')) return 'ur';
    if (lang.startsWith('id')) return 'id';
    if (lang.startsWith('ar')) return 'ar';
  } catch {
    // ignore
  }
  return 'en';
}

export function formatConvertedMoney(
  usdCents: number,
  currency: CurrencyCode,
  rates: Record<string, number>,
): string {
  const rate = rates[currency] ?? 1;
  const meta = CURRENCY_META[currency] || CURRENCY_META.USD;
  const sign = usdCents < 0 ? '-' : '';
  const usdValue = Math.abs(usdCents) / 100;
  const converted = usdValue * rate;
  const formatted =
    meta.decimals === 0
      ? Math.round(converted).toLocaleString()
      : converted.toLocaleString(undefined, {
          minimumFractionDigits: meta.decimals,
          maximumFractionDigits: meta.decimals,
        });
  return `${sign}${meta.symbol}${formatted}`;
}

export const TRANSLATIONS: Record<
  LanguageCode,
  {
    navHome: string;
    navServices: string;
    navHowItWorks: string;
    navPricing: string;
    navFaq: string;
    navContact: string;
    login: string;
    getStarted: string;
    openDashboard: string;
    heroTitle: string;
    heroSubtitle: string;
    exploreServices: string;
    servicesHeading: string;
    explorerHeading: string;
    howItWorksHeading: string;
    faqHeading: string;
    continueWithGoogle: string;
  }
> = {
  en: {
    navHome: 'Home',
    navServices: 'Services',
    navHowItWorks: 'How It Works',
    navPricing: 'Pricing',
    navFaq: 'FAQ',
    navContact: 'Contact',
    login: 'Login',
    getStarted: 'Get Started',
    openDashboard: 'Open Dashboard',
    heroTitle: 'Your Privacy. Your Numbers. Your Control.',
    heroSubtitle:
      'Access virtual numbers and temporary email services for supported platforms. Receive verification messages, manage your orders, and enjoy a simple, secure verification experience — all in one place.',
    exploreServices: 'Explore Services',
    servicesHeading: 'Everything needed for streamlined digital verification',
    explorerHeading: 'Country & Service Availability',
    howItWorksHeading: 'How It Works',
    faqHeading: 'Clear answers before you begin',
    continueWithGoogle: 'Continue with Google',
  },
  ur: {
    navHome: 'ہوم',
    navServices: 'سروسز',
    navHowItWorks: 'طریقہ کار',
    navPricing: 'قیمتیں',
    navFaq: 'سوالات',
    navContact: 'رابطہ',
    login: 'لاگ ان',
    getStarted: 'شروع کریں',
    openDashboard: 'ڈیش بورڈ کھولیں',
    heroTitle: 'آپ کی پرائیویسی۔ آپ کے نمبرز۔ آپ کا کنٹرول۔',
    heroSubtitle:
      'معاون پلیٹ فارمز کے لیے ورچوئل نمبرز اور عارضی ای میل سروسز تک رسائی حاصل کریں۔ تصدیقی پیغامات موصول کریں، اپنے آرڈرز مینج کریں، اور ایک محفوظ و سادہ تجربہ حاصل کریں۔',
    exploreServices: 'سروسز دیکھیں',
    servicesHeading: 'ڈیجیٹل تصدیق کے لیے تمام ضروری سہولیات ایک جگہ',
    explorerHeading: 'ممالک اور سروسز کی دستیابی',
    howItWorksHeading: 'یہ کیسے کام کرتا ہے',
    faqHeading: 'عام پوچھے جانے والے سوالات',
    continueWithGoogle: 'گوگل کے ساتھ جاری رکھیں',
  },
  id: {
    navHome: 'Beranda',
    navServices: 'Layanan',
    navHowItWorks: 'Cara Kerja',
    navPricing: 'Harga',
    navFaq: 'FAQ',
    navContact: 'Kontak',
    login: 'Masuk',
    getStarted: 'Mulai Sekarang',
    openDashboard: 'Buka Dasbor',
    heroTitle: 'Privasi Anda. Nomor Anda. Kendali Anda.',
    heroSubtitle:
      'Akses nomor virtual dan layanan email sementara untuk platform yang didukung. Terima pesan verifikasi, kelola pesanan Anda, dan nikmati pengalaman verifikasi yang aman dan praktis.',
    exploreServices: 'Jelajahi Layanan',
    servicesHeading: 'Semua kebutuhan verifikasi digital dalam satu platform',
    explorerHeading: 'Ketersediaan Negara & Layanan',
    howItWorksHeading: 'Cara Kerja',
    faqHeading: 'Pertanyaan yang sering diajukan',
    continueWithGoogle: 'Lanjutkan dengan Google',
  },
  ar: {
    navHome: 'الرئيسية',
    navServices: 'الخدمات',
    navHowItWorks: 'كيف يعمل',
    navPricing: 'الأسعار',
    navFaq: 'الأسئلة',
    navContact: 'اتصل بنا',
    login: 'تسجيل الدخول',
    getStarted: 'ابدأ الآن',
    openDashboard: 'لوحة التحكم',
    heroTitle: 'خصوصيتك. أرقامك. تحكمك الكامل.',
    heroSubtitle:
      'احصل على أرقام افتراضية وخدمات بريد مؤقت للمنصات المدعومة. استقبل رسائل التحقق، وأدر طلباتك، واستمتع بتجربة تحقق آمنة وبسيطة في مكان واحد.',
    exploreServices: 'استكشف الخدمات',
    servicesHeading: 'كل ما تحتاجه للتحقق الرقمي في منصة واحدة',
    explorerHeading: 'توفر الدول والخدمات',
    howItWorksHeading: 'كيف يعمل النظام',
    faqHeading: 'الأسئلة الشائعة',
    continueWithGoogle: 'المتابعة عبر Google',
  },
};
