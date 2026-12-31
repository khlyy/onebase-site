/**
 * onebase. Web Billing Portal Controller (/billing/billing.js)
 *
 * Security & Compliance Invariants:
 * 1. Strict session-only storage (`window.sessionStorage`) — ZERO auth tokens or PII in persistent storage.
 * 2. Zero HTML string injection — all dynamic UI (workspace names, employer names, alerts, plans)
 *    is constructed strictly via safe DOM APIs (`createElement` + `textContent`).
 * 3. Server-locked regional pricing — `create-checkout-session` receives ONLY
 *    `{ workspaceOwnerId, planTier, billingInterval, paymentMethod, billingEmail? }` (never price/currency).
 * 4. Strict Gateway Redirect Allowlist — validates `https://` + exact Stripe / Paymob domains before navigation.
 * 5. Immediate URL PII & Gateway Parameter Scrubbing (`hint`, `email`, `phone`, `order_id`, `session_id`, `hmac`, etc.).
 */
(function () {
  'use strict';

  var SUPABASE_URL = 'https://seowiyqzgdopdrojxbih.supabase.co';
  var DEFAULT_PUBLISHABLE_KEY = 'sb_publishable_XO2fRi-i8GFi8s21FqdSiQ_q1fvdy3q';
  var FUNCTIONS_BASE = SUPABASE_URL + '/functions/v1';

  var ALLOWED_GATEWAY_HOSTS = [
    'checkout.stripe.com',
    'billing.stripe.com',
    'pay.stripe.com',
    'accept.paymob.com',
    'pakistan.paymob.com',
    'uae.paymob.com',
    'ksa.paymob.com',
    'oman.paymob.com',
  ];

  var SCRUB_QUERY_PARAMS = [
    'hint',
    'email',
    'phone',
    'token',
    'invite',
    'access_token',
    'refresh_token',
    'id_token',
    'token_hash',
    'secret',
    'key',
    'renew_token',
    'order_id',
    'session_id',
    'transaction_id',
    'merchant_order_id',
    'hmac',
    'acq_response_code',
    'txn_response_code',
    'data.message',
  ];

  var EMAIL_REGEX = /^[^\s@?&#,<>]+@[^\s@?&#,<>]+\.[^\s@?&#,<>]{2,}$/;

  /**
   * Frozen display catalog (mirrors server-side price catalog for display only;
   * server resolves canonical minor units & currency independently).
   */
  var DISPLAY_CATALOG = {
    EGP: {
      symbol: 'EGP',
      symbolAr: 'ج.م',
      provider: 'paymob',
      intervals: ['monthly', 'quarterly', 'annual'],
      prices: {
        pro: { monthly: '199', quarterly: '549', annual: '1,990' },
        team: { monthly: '599', quarterly: '1,649', annual: '5,990' },
        office: { monthly: '1,499', quarterly: '4,190', annual: '14,990' },
      },
    },
    SAR: {
      symbol: 'SAR',
      symbolAr: 'ر.س',
      provider: 'stripe',
      intervals: ['monthly', 'annual'],
      prices: {
        pro: { monthly: '49', annual: '490' },
        team: { monthly: '149', annual: '1,490' },
        office: { monthly: '349', annual: '3,490' },
      },
    },
    AED: {
      symbol: 'AED',
      symbolAr: 'د.إ',
      provider: 'stripe',
      intervals: ['monthly', 'annual'],
      prices: {
        pro: { monthly: '49', annual: '490' },
        team: { monthly: '149', annual: '1,490' },
        office: { monthly: '349', annual: '3,490' },
      },
    },
    USD: {
      symbol: 'USD',
      symbolAr: 'USD',
      provider: 'stripe',
      intervals: ['monthly', 'annual'],
      prices: {
        pro: { monthly: '$14.99', annual: '$149' },
        team: { monthly: '$39.99', annual: '$399' },
        office: { monthly: '$99', annual: '$990' },
      },
    },
  };

  var COPY = {
    ar: {
      pageTitleDoc: 'إدارة الاشتراك والفوترة — onebase.',
      securityPill: 'بوابة فوترة مشفرة',
      langSwitch: 'English',
      pageTitle: 'إدارة اشتراك مساحة العمل',
      pageSub: 'سجّل الدخول بنفس حسابك في تطبيق onebase لمراجعة باقتك الحالية أو ترقية مساحة عملك بأمان.',
      step1: 'ربط الحساب',
      step2: 'تأكيد مساحة العمل',
      step3: 'الباقة والدفع',
      bootLoading: 'جاري التحقق من الجلسة الآمنة…',
      authHeading: 'تسجيل الدخول لحسابك في onebase',
      authLead: 'استخدم نفس البريد الإلكتروني أو رقم الموبايل المصري أو حساب Google / Apple المرتبط بتطبيقك.',
      btnGoogle: 'المتابعة بحساب Google',
      btnApple: 'المتابعة بحساب Apple',
      authOr: 'أو عبر البريد الإلكتروني / رقم الموبايل',
      lblIdentifier: 'البريد الإلكتروني أو رقم الموبايل المصري',
      phIdentifier: 'name@company.com / 01012345678',
      hintNotice: 'تم ملء الحساب من الرابط — اضغط متابعة لإرسال رمز التحقق أو إدخال كلمة المرور.',
      btnContinue: 'متابعة',
      btnChange: 'تغيير',
      lblPassword: 'كلمة المرور',
      btnSignIn: 'تسجيل الدخول',
      btnSwitchToOtpEmail: 'إرسال رمز تحقق (6 أرقام) للبريد بدلاً من كلمة المرور',
      btnSwitchToOtpPhone: 'إرسال رمز تحقق (6 أرقام) للموبايل بدلاً من كلمة المرور',
      noAccountExplain: 'لا يوجد حساب حالي في onebase مسجل بـ ({target}). يُرجى التحقق من البريد الإلكتروني أو رقم الموبايل الظاهر داخل تطبيق onebase على هاتفك (الإعدادات ← الملف الشخصي)، أو إنشاء مساحة عملك المجانية من التطبيق أولاً.',
      btnNoAccountBack: 'تجربة بريد أو رقم موبايل آخر',
      btnNoAccountDownload: 'تحميل تطبيق onebase لإنشاء حسابك المجاني',
      emptyOwnProjectsNote: 'ملاحظة: مساحة العمل هذه تحتوي حالياً على (0 مشاريع). إذا كانت لديك مشاريع مسجلة في تطبيق onebase على هاتفك، تأكد أنك سجّلت الدخول بنفس الحساب المستخدم في التطبيق قبل إتمام الدفع.',
      lblOtp: 'رمز التحقق (6 أرقام)',
      otpSentEmail: 'أرسلنا رمز تحقق مكوناً من 6 أرقام إلى بريدك الإلكتروني. الرمز صالح لمدة 10 دقائق.',
      otpSentPhone: 'أرسلنا رمز تحقق مكوناً من 6 أرقام إلى رقم موبايلك المصري.',
      btnVerifyOtp: 'تأكيد الدخول',
      btnResendOtp: 'إعادة إرسال الرمز',
      cooldownWait: 'يمكنك إعادة الإرسال خلال {s} ثانية',
      sessionNote: 'لحماية بياناتك المالية، تُحفظ جلسة الفوترة مؤقتاً في نافذة المتصفح الحالية فقط وتُمسح فور إغلاق التبويب.',
      footerTerms: 'شروط الاستخدام والاسترجاع',
      footerPrivacy: 'سياسة الخصوصية',
      footerCopy: '© 2026 Onebase. جميع الحقوق محفوظة.',
      busyPleaseWait: 'جاري التنفيذ…',
      errInvalidIdentifier: 'يُرجى إدخال بريد إلكتروني صحيح أو رقم موبايل مصري مكون من 11 رقماً (010 / 011 / 012 / 015).',
      errInvalidPassword: 'كلمة المرور غير صحيحة أو انتهت الجلسة. يمكنك أيضاً الدخول برمز التحقق المكون من 6 أرقام.',
      errInvalidOtp: 'يُرجى إدخال رمز التحقق المكون من 6 أرقام بشكل صحيح.',
      errNetwork: 'تعذر الاتصال بالخادم حالياً. يُرجى التحقق من الإنترنت والمحاولة مرة أخرى.',
      errGatewayRedirect: 'تعذر التحقق من رابط بوابة الدفع الآمنة. يُرجى التواصل مع الدعم الفني.',
      errNeedTerms: 'يُرجى الموافقة على شروط الاستخدام والتجديد التلقائي وسياسة الاسترجاع قبل المتابعة للدفع.',
      errNeedBillingEmail: 'يُرجى إدخال بريد إلكتروني صحيح لإرسال إيصال الدفع (أو اتركه فارغاً).',
      verifiedBadge: 'مساحة عمل موثّقة',
      upgradingPrefix: 'ترقية مساحة العمل: ',
      projectsCount: '{n} مشاريع',
      membersCount: '{n} أعضاء فريق',
      currentPlanPrefix: 'الباقة الحالية: ',
      btnSwitchAccount: 'تبديل الحساب',
      tierNames: {
        free: 'المجانية الدائمة (Free)',
        trial: 'تجربة مجانية نشطة',
        pro: 'برو فردي (Pro Solo)',
        team: 'الفريق (Team — 3 مقاعد)',
        office: 'المكاتب والشركات (Office — 8 مقاعد)',
      },
      guardTitle: 'تنبيه هام: أنت عضو فريق في مساحة عمل أخرى!',
      guardBody: 'حسابك الحالي مضاف كعضو فريق في مساحة عمل ({employers})، بينما مساحتك الشخصية تحتوي على (0 مشاريع). شراء باقة من هذا الحساب لن يُرقّي مساحة عمل مديرك أو شركتك — بل سيُطبَّق فقط على مساحتك الشخصية الفارغة.',
      guardSwitchBtn: 'تبديل لحساب مالك مساحة العمل',
      guardCheckbox: 'أفهم ذلك تماماً، وأرغب في شراء اشتراك لمساحة عملي الشخصية المستقلة.',
      activeCardTitle: 'تفاصيل اشتراك مساحة العمل الحالي',
      statusActive: 'اشتراك نشط',
      statusCanceling: 'ينتهي بنهاية الفترة الحالية (تم إيقاف التجديد)',
      statusPastDue: 'فترة سماح — يُرجى تحديث وسيلة الدفع',
      renewsOn: 'يتجدد تلقائياً في: {date}',
      expiresOn: 'صالح بالكامل حتى: {date}',
      sourceLabel: 'بوابة الدفع: {src}',
      sources: {
        paymob: 'Paymob Egypt',
        stripe: 'Stripe Billing',
        apple_iap: 'Apple App Store',
        google_play: 'Google Play',
        manual: 'مفعل مباشرة',
        trial: 'فترة تجريبية',
      },
      quotaVoice: 'الأوامر الصوتية AI',
      quotaOcr: 'مسح الفواتير وإنستاباي AI',
      quotaSeats: 'مقاعد الفريق المتاحة',
      doublePurchaseNote: 'مساحة عملك تتمتع بالفعل باشتراك مدفوع نشط، لذلك تم قفل الدفع المكرر لحمايتك من الازدواجية.',
      storeManagedNote: 'تم تفعيل هذا الاشتراك عبر متجر التطبيقات على هاتفك، ويمكنك إدارة التجديد من إعدادات اشتراكات جهازك.',
      btnOpenApp: 'فتح في تطبيق onebase',
      btnStripePortal: 'إدارة البطاقة والفواتير (Stripe Portal)',
      btnCancelAutoRenew: 'إلغاء التجديد التلقائي بضغطة واحدة',
      cancelConfirmText: 'هل تريد إيقاف التجديد التلقائي؟ ستحتفظ بكامل مزايا باقتك الحالية حتى نهاية الفترة المدفوعة ({date})، وتظل جميع مشاريعك وبياناتك محفوظة بالكامل للأبد دون أي حذف.',
      btnConfirmCancelNow: 'تأكيد إلغاء التجديد التلقائي',
      btnKeepPlan: 'التراجع والاحتفاظ بالتجديد',
      cancelSuccessTitle: 'تم إيقاف التجديد التلقائي بنجاح',
      cancelSuccessBody: 'لن يتم خصم أي مبالغ قادمة. تظل باقتك المدفوعة فعالة بالكامل حتى {date}.',
      regionEgyptTitle: 'التسعير المحلي لمصر (EGP) — عبر Paymob Egypt',
      regionEgyptSub: 'البطاقات البنكية المصرية، ميزة، المحافظ الإلكترونية، وإنستاباي الرسمي',
      regionGlobalTitle: 'التسعير الإقليمي المعتمد ({cur}) — عبر Stripe',
      regionGlobalSub: 'Visa، Mastercard، Apple Pay، و Google Pay مع بوابة إدارة فورية',
      intervals: {
        monthly: 'شهري',
        quarterly: 'ربع سنوي',
        annual: 'سنوي',
      },
      saveQuarterly: 'وفّر 7%',
      saveAnnual: 'شهران مجاناً',
      unitMonthly: '/ شهرياً',
      unitQuarterly: '/ كل 3 أشهر',
      unitAnnual: '/ سنوياً',
      mostPopular: 'الأكثر طلباً للفرق',
      selectedPlan: 'الباقة المختارة ✓',
      selectPlan: 'اختيار هذه الباقة',
      plans: {
        pro: {
          name: 'برو فردي (Pro Solo)',
          desc: 'للمستقلين وأصحاب المشاريع الفردية بكشوفات PDF بشعارك الخاص.',
          features: [
            'مقعد مالك واحد ومشاريع غير محدودة',
            '70 أمراً صوتياً + 150 مسح فاتورة/إنستاباي شهرياً',
            'شعار شركتك المخصص على كشوف حساب A4 PDF',
            'تحليلات المشاريع لكل الفترات + صور متعددة لكل حركة',
            'تصدير البيانات Excel / CSV في أي وقت',
          ],
        },
        team: {
          name: 'باقة الفريق (Team)',
          desc: 'لفرق العمل والمقاولات والبراندات — عُهد وصلاحيات حية لكل دور.',
          features: [
            'حتى 3 مقاعد في الفريق بصلاحيات أدوار واضحة',
            '150 أمراً صوتياً + 300 مسح فاتورة/إنستاباي شهرياً للفريق',
            'تسوية عُهد الفريق النقدية ومهام المتابعة لحظياً',
            'شعار شركتك على كشوف PDF + صور متعددة للإيصالات',
            'جميع مزايا باقة برو فردي بالكامل',
          ],
        },
        office: {
          name: 'المكاتب والشركات (Office)',
          desc: 'للمكاتب الهندسية والوكالات والشركات متعددة المواقع والفروع.',
          features: [
            'حتى 8 مقاعد في الفريق مع صلاحيات مخصصة لكل مشروع',
            '350 أمراً صوتياً + 700 مسح فاتورة/إنستاباي شهرياً للفريق',
            'أولوية في الدعم الفني وإعداد مساحة العمل للفريق',
            'شعار الشركة على كشوف PDF وتقارير التحليلات الكاملة',
            'جميع مزايا باقة الفريق بدون قيود',
          ],
        },
      },
      methodHeadingEg: 'اختر وسيلة الدفع عبر بوابة Paymob المعتمدة',
      methodsEg: [
        { id: 'card', title: 'بطاقة بنكية أو ميزة', sub: 'خصم مباشر أو ائتمان محلي' },
        { id: 'instapay', title: 'إنستاباي الرسمي', sub: 'ربع سنوي أو سنوي (Paymob IPN)' },
        { id: 'wallet', title: 'محفظة موبايل', sub: 'فودافون / أورانج / اتصالات كاش' },
      ],
      methodHeadingGlobal: 'وسيلة الدفع عبر Stripe الآمنة',
      methodGlobalNote: 'يدعم البطاقات البنكية، Apple Pay، و Google Pay مع تشفير PCI-DSS Level 1.',
      lblReceiptEmail: 'البريد الإلكتروني لإرسال إيصال الدفع (اختياري لحسابات الموبايل)',
      phReceiptEmail: 'billing@company.com',
      guaranteeTitle: 'ضمان ملكية بياناتك 100% + استرجاع خلال 14 يوماً',
      guaranteeBody: 'بياناتك ومشاريعك وفواتيرك ملكك للأبد ولا تُحجب أبداً عند انتهاء الاشتراك. يمكنك إلغاء التجديد بضغطة واحدة في أي وقت، مع ضمان استرجاع خلال 14 يوماً لأول اشتراك.',
      summaryPlan: 'الباقة المختارة',
      summaryCycle: 'دورة الفوترة',
      summaryGateway: 'بوابة الدفع',
      summaryTotal: 'الإجمالي المستحق اليوم',
      termsPrefix: 'أوافق على ',
      termsLink: 'شروط الاستخدام وسياسة الاسترجاع (14 يوماً)',
      termsMid: ' و',
      privacyLink: 'سياسة الخصوصية',
      termsSuffix: '، وأفهم شروط التجديد التلقائي وإمكانية الإلغاء بضغطة واحدة في أي وقت.',
      btnProceedCheckout: 'المتابعة للدفع الآمن',
      pollingTitle: 'جاري تأكيد عملية الدفع وتفعيل باقتك…',
      pollingBody: 'ننتظر التأكيد المشفر من بوابة الدفع لتحديث مساحة عملك لحظياً (يستغرق عادةً ثواني معدودة).',
      upgradedTitle: 'تم تفعيل اشتراك مساحة عملك بنجاح!',
      upgradedBody: 'أصبحت مزايا الباقة وحصص الذكاء الاصطناعي ومقاعد الفريق مفعّلة الآن في تطبيق onebase على هاتفك.',
      canceledCheckoutTitle: 'لم تكتمل عملية الدفع',
      canceledCheckoutBody: 'لم يتم خصم أي مبلغ. يمكنك اختيار الباقة والمحاولة مرة أخرى في أي وقت.',
    },
    en: {
      pageTitleDoc: 'Workspace Billing & Subscription — onebase.',
      securityPill: 'Encrypted Billing Portal',
      langSwitch: 'العربية',
      pageTitle: 'Manage Workspace Subscription',
      pageSub: 'Sign in with the same account you use in the onebase mobile app to review your current plan or upgrade securely.',
      step1: 'Link Account',
      step2: 'Verify Workspace',
      step3: 'Plan & Checkout',
      bootLoading: 'Verifying secure billing session…',
      authHeading: 'Sign in to your onebase account',
      authLead: 'Use the same email address, Egyptian mobile number, or Google / Apple login linked to your app.',
      btnGoogle: 'Continue with Google',
      btnApple: 'Continue with Apple',
      authOr: 'or sign in with email / mobile',
      lblIdentifier: 'Email address or Egyptian mobile number',
      phIdentifier: 'name@company.com / 01012345678',
      hintNotice: 'Account prefilled from your link — tap Continue to verify ownership.',
      btnContinue: 'Continue',
      btnChange: 'Change',
      lblPassword: 'Password',
      btnSignIn: 'Sign In',
      btnSwitchToOtpEmail: 'Send a 6-digit email code instead of password',
      btnSwitchToOtpPhone: 'Send a 6-digit SMS / WhatsApp code instead',
      noAccountExplain: 'No existing Onebase account was found for ({target}). Please verify the exact email address or mobile number shown inside the Onebase mobile app (Settings → Profile), or create your free workspace in the app first.',
      btnNoAccountBack: 'Try another email or phone number',
      btnNoAccountDownload: 'Download Onebase App to create your free workspace',
      emptyOwnProjectsNote: 'Note: This workspace currently has 0 projects. If you already track projects in the Onebase mobile app, double-check that you signed in with the exact same account before completing payment.',
      lblOtp: 'Verification code (6 digits)',
      otpSentEmail: 'We sent a 6-digit verification code to your email. Valid for 10 minutes.',
      otpSentPhone: 'We sent a 6-digit verification code to your Egyptian mobile number.',
      btnVerifyOtp: 'Verify & Sign In',
      btnResendOtp: 'Resend code',
      cooldownWait: 'Resend available in {s}s',
      sessionNote: 'For your financial security, billing sessions live only in this browser tab (sessionStorage) and clear automatically when closed.',
      footerTerms: 'Terms & 14-Day Refund Policy',
      footerPrivacy: 'Privacy Policy',
      footerCopy: '© 2026 Onebase. All rights reserved.',
      busyPleaseWait: 'Working…',
      errInvalidIdentifier: 'Please enter a valid email address or 11-digit Egyptian mobile number (010 / 011 / 012 / 015).',
      errInvalidPassword: 'Incorrect password or expired session. You can also sign in with a 6-digit verification code.',
      errInvalidOtp: 'Please enter a valid 6-digit verification code.',
      errNetwork: 'Could not reach the billing server right now. Please check your connection and try again.',
      errGatewayRedirect: 'Could not validate the payment gateway redirect URL. Please contact support.',
      errNeedTerms: 'Please accept the Terms of Service, Auto-Renewal & 14-Day Refund Policy before proceeding to payment.',
      errNeedBillingEmail: 'Please enter a valid receipt email address (or leave it blank).',
      verifiedBadge: 'Verified Workspace',
      upgradingPrefix: 'Upgrading Workspace: ',
      projectsCount: '{n} Projects',
      membersCount: '{n} Team Members',
      currentPlanPrefix: 'Current Plan: ',
      btnSwitchAccount: 'Switch Account',
      tierNames: {
        free: 'Free Forever',
        trial: 'Active Launch Trial',
        pro: 'Pro Solo',
        team: 'Team (3 Seats)',
        office: 'Office (8 Seats)',
      },
      guardTitle: 'Important: You are a team member in another workspace',
      guardBody: "Your login is an invited collaborator in ({employers}), while your personal workspace has 0 projects. Purchasing a plan here will NOT upgrade your employer's workspace — it applies only to your own empty personal workspace.",
      guardSwitchBtn: 'Switch to Workspace Owner Account',
      guardCheckbox: 'I understand and want to purchase a plan for my own separate personal workspace.',
      activeCardTitle: 'Active Workspace Subscription',
      statusActive: 'Active Subscription',
      statusCanceling: 'Cancels at Period End (Auto-Renew Off)',
      statusPastDue: 'Grace Period — Payment Update Needed',
      renewsOn: 'Auto-renews on: {date}',
      expiresOn: 'Full access until: {date}',
      sourceLabel: 'Billing Source: {src}',
      sources: {
        paymob: 'Paymob Egypt',
        stripe: 'Stripe Billing',
        apple_iap: 'Apple App Store',
        google_play: 'Google Play',
        manual: 'Direct Provision',
        trial: 'Launch Trial',
      },
      quotaVoice: 'AI Voice Entries',
      quotaOcr: 'AI Receipt & InstaPay Scans',
      quotaSeats: 'Team Member Seats',
      doublePurchaseNote: 'This workspace already has an active paid plan. Duplicate checkout is locked to prevent double-billing.',
      storeManagedNote: 'This subscription is billed through your device app store and can be managed in your phone subscription settings.',
      btnOpenApp: 'Open in Onebase App',
      btnStripePortal: 'Manage Card & Invoices (Stripe Portal)',
      btnCancelAutoRenew: '1-Click Cancel Auto-Renewal',
      cancelConfirmText: 'Turn off auto-renewal? You will keep 100% of your paid features through {date}, and all your projects, custody ledgers, and receipts remain accessible forever.',
      btnConfirmCancelNow: 'Confirm Cancel Auto-Renewal',
      btnKeepPlan: 'Keep Auto-Renewal Active',
      cancelSuccessTitle: 'Auto-renewal canceled',
      cancelSuccessBody: 'No future renewal charges will occur. Your workspace keeps full paid access through {date}.',
      regionEgyptTitle: 'Egypt Regional Pricing (EGP) — via Paymob Egypt',
      regionEgyptSub: 'Local Egyptian Cards, Meeza, Mobile Wallets, and Official InstaPay',
      regionGlobalTitle: 'Authorized Regional Pricing ({cur}) — via Stripe',
      regionGlobalSub: 'Visa, Mastercard, Apple Pay, and Google Pay with instant Customer Portal',
      intervals: {
        monthly: 'Monthly',
        quarterly: 'Quarterly',
        annual: 'Annual',
      },
      saveQuarterly: 'Save 7%',
      saveAnnual: '2 Months Free',
      unitMonthly: '/ month',
      unitQuarterly: '/ quarter',
      unitAnnual: '/ year',
      mostPopular: 'Most Popular',
      selectedPlan: 'Selected Plan ✓',
      selectPlan: 'Select Plan',
      plans: {
        pro: {
          name: 'Pro Solo',
          desc: 'For solo founders, engineers, and consultants with custom-branded client PDFs.',
          features: [
            '1 Owner workspace & unlimited projects',
            '70 AI Voice + 150 AI Receipt/InstaPay scans per month',
            'Custom company logo on client A4 PDF statements',
            'Full-history Project Insights & multi-photo receipts',
            'Excel / CSV export anytime',
          ],
        },
        team: {
          name: 'Team — 3 Seats',
          desc: 'For field teams, contractors, and brands with live petty-cash custody & role privacy.',
          features: [
            'Up to 3 Team Seats with scoped role permissions',
            '150 AI Voice + 300 AI Receipt/InstaPay scans/mo pooled',
            'Live team petty-cash custody reconciliation & tasks',
            'Custom company logo PDFs & multi-photo receipts',
            'Everything in Pro Solo included',
          ],
        },
        office: {
          name: 'Office — 8 Seats',
          desc: 'For multi-site firms, agencies, and larger operations teams.',
          features: [
            'Up to 8 Team Seats with project-scoped permissions',
            '350 AI Voice + 700 AI Receipt/InstaPay scans/mo pooled',
            'Priority WhatsApp & email workspace onboarding',
            'Custom-branded PDFs & full executive Insights',
            'Everything in Team with expanded capacity',
          ],
        },
      },
      methodHeadingEg: 'Choose Paymob Egypt Payment Method',
      methodsEg: [
        { id: 'card', title: 'Local Card & Meeza', sub: 'Egyptian Debit or Credit Card' },
        { id: 'instapay', title: 'Official InstaPay', sub: 'Quarterly or Annual (Paymob IPN)' },
        { id: 'wallet', title: 'Mobile Wallet', sub: 'Vodafone / Orange / Etisalat Cash' },
      ],
      methodHeadingGlobal: 'Secure Payment via Stripe',
      methodGlobalNote: 'Supports Visa, Mastercard, Apple Pay, and Google Pay (PCI-DSS Level 1).',
      lblReceiptEmail: 'Receipt email address (optional for mobile-only accounts)',
      phReceiptEmail: 'billing@company.com',
      guaranteeTitle: '100% Zero-Hostage Data Guarantee + 14-Day Refund Policy',
      guaranteeBody: 'Your historical projects, team settlements, receipts, and PDFs stay readable and exportable forever even on Free. Cancel auto-renewal in 1 click anytime, backed by a 14-day first-purchase refund guarantee.',
      summaryPlan: 'Selected Plan',
      summaryCycle: 'Billing Cycle',
      summaryGateway: 'Payment Gateway',
      summaryTotal: 'Total Due Today',
      termsPrefix: 'I agree to the ',
      termsLink: 'Terms of Service & 14-Day Refund Policy',
      termsMid: ' and ',
      privacyLink: 'Privacy Policy',
      termsSuffix: ', and understand the auto-renewal and 1-click cancellation terms.',
      btnProceedCheckout: 'Continue to Secure Checkout',
      pollingTitle: 'Confirming your payment & activating plan…',
      pollingBody: 'Waiting for signed gateway confirmation to unlock your workspace live (usually takes a few seconds).',
      upgradedTitle: 'Your workspace upgrade is live!',
      upgradedBody: 'Your new plan tier, team seats, and monthly AI allowances are active immediately in the onebase mobile app.',
      canceledCheckoutTitle: 'Checkout not completed',
      canceledCheckoutBody: 'No charge was made. You can pick a plan and try again whenever you are ready.',
    },
  };

  /* ---------------------------------------------------------------- Safe Session Storage (Session-Tab Scoped Only) */
  var memoryFallback = new Map();
  var safeSessionStorage = {
    getItem: function (key) {
      try {
        return window.sessionStorage.getItem(key);
      } catch (_) {
        return memoryFallback.has(key) ? memoryFallback.get(key) : null;
      }
    },
    setItem: function (key, value) {
      var str = String(value);
      try {
        window.sessionStorage.setItem(key, str);
      } catch (_) {
        memoryFallback.set(key, str);
      }
    },
    removeItem: function (key) {
      try {
        window.sessionStorage.removeItem(key);
      } catch (_) {
        memoryFallback.delete(key);
      }
    },
  };

  /* ---------------------------------------------------------------- State */
  var state = {
    lang: 'ar',
    session: null,
    authStep: 'identifier', // 'identifier' | 'password' | 'no_account' | 'otp'
    authKind: null, // 'email' | 'phone'
    authTarget: '',
    otpTransactionId: '',
    otpSignature: '',
    resendUntilMs: 0,
    resendTimerId: null,
    hintPrefilled: false,
    billingContext: null,
    collaboratorConfirmed: false,
    selectedTier: 'team',
    selectedInterval: 'monthly',
    selectedPaymentMethod: 'card',
    receiptEmailDraft: '',
    agreedTerms: false,
    showCancelConfirm: false,
    cancelSuccessDate: '',
    returnStatus: null, // 'polling' | 'upgraded' | 'canceled' | null
    pollingTimerId: null,
    busy: false,
  };

  /* ---------------------------------------------------------------- Safe DOM Helper (Zero HTML String Parsing) */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i += 1) {
        var k = keys[i];
        var v = attrs[k];
        if (v === undefined || v === null || v === false) continue;
        if (k === 'className') {
          node.className = String(v);
        } else if (k === 'textContent') {
          node.textContent = String(v);
        } else if (k === 'hidden') {
          node.hidden = Boolean(v);
        } else if (k === 'checked') {
          node.checked = Boolean(v);
        } else if (k === 'disabled') {
          node.disabled = Boolean(v);
        } else if (k.indexOf('on') === 0 && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
          node.setAttribute(k, v === true ? '' : String(v));
        }
      }
    }
    if (Array.isArray(children)) {
      for (var j = 0; j < children.length; j += 1) {
        var child = children[j];
        if (child === null || child === undefined || child === false) continue;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      }
    } else if (typeof children === 'string' || typeof children === 'number') {
      node.textContent = String(children);
    }
    return node;
  }

  /* ---------------------------------------------------------------- Input & URL Sanitization Helpers */
  function toWesternDigits(raw) {
    return String(raw || '')
      .replace(/[٠-٩]/g, function (ch) {
        return String(ch.charCodeAt(0) - 0x0660);
      })
      .replace(/[۰-۹]/g, function (ch) {
        return String(ch.charCodeAt(0) - 0x06f0);
      });
  }

  function stripBidiAndControl(raw) {
    return String(raw || '').replace(
      /[\x00-\x1F\x7F\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g,
      ''
    );
  }

  function normalizeEgyptianPhone(raw) {
    var western = toWesternDigits(stripBidiAndControl(raw));
    var cleaned = western
      .replace(/[\s\-().]/g, '')
      .replace(/^\+/, '')
      .replace(/^00/, '');
    if (/^01[0125]\d{8}$/.test(cleaned)) {
      return '+20' + cleaned.slice(1);
    }
    if (/^201[0125]\d{8}$/.test(cleaned)) {
      return '+' + cleaned;
    }
    if (/^1[0125]\d{8}$/.test(cleaned)) {
      return '+20' + cleaned;
    }
    return null;
  }

  function normalizeEmail(raw) {
    var clean = stripBidiAndControl(raw).trim().toLowerCase();
    if (
      !clean ||
      clean.length > 254 ||
      !EMAIL_REGEX.test(clean) ||
      clean.slice(-15) === '@phone.safy.app'
    ) {
      return null;
    }
    return clean;
  }

  function phoneToSyntheticEmail(e164Phone) {
    var digits = String(e164Phone || '').replace(/[^0-9]/g, '');
    return 'phone_' + digits + '@phone.safy.app';
  }

  function isSyntheticPhoneEmail(email) {
    return typeof email === 'string' && /@phone\.safy\.app$/i.test(email.trim());
  }

  function sanitizeHintParam(raw) {
    var trimmed = stripBidiAndControl(raw).trim().slice(0, 254);
    if (!trimmed) return null;
    var asPhone = normalizeEgyptianPhone(trimmed);
    if (asPhone) return asPhone;
    var asEmail = normalizeEmail(trimmed);
    if (asEmail) return asEmail;
    return null;
  }

  function validateGatewayUrl(rawUrl) {
    try {
      var parsed = new URL(String(rawUrl || '').trim());
      if (parsed.protocol !== 'https:') return null;
      if (parsed.username || parsed.password) return null;
      var host = parsed.hostname.toLowerCase();
      var exact = ALLOWED_GATEWAY_HOSTS.indexOf(host) !== -1;
      var sub =
        host.slice(-11) === '.stripe.com' ||
        host.slice(-11) === '.paymob.com' ||
        host.slice(-20) === '.paymobsolutions.com';
      if (!exact && !sub) return null;
      return parsed.toString();
    } catch (_) {
      return null;
    }
  }

  function getCleanBillingRedirectUrl() {
    var origin = window.location.origin;
    var path = window.location.pathname || '/billing/';
    if (path.slice(-1) !== '/' && path.slice(-5) !== '.html') {
      path += '/';
    }
    return origin + path;
  }

  function formatDateWestern(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    var locale = state.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US';
    return d.toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  function scrubAddressBar(includeOauthCode) {
    try {
      var url = new URL(window.location.href);
      var mutated = false;
      for (var i = 0; i < SCRUB_QUERY_PARAMS.length; i += 1) {
        var key = SCRUB_QUERY_PARAMS[i];
        if (url.searchParams.has(key)) {
          url.searchParams.delete(key);
          mutated = true;
        }
      }
      var transientReturnKeys = ['status', 'provider', 'success', 'pending', 'id'];
      for (var j = 0; j < transientReturnKeys.length; j += 1) {
        if (url.searchParams.has(transientReturnKeys[j])) {
          url.searchParams.delete(transientReturnKeys[j]);
          mutated = true;
        }
      }
      if (includeOauthCode) {
        if (url.searchParams.has('code')) {
          url.searchParams.delete('code');
          mutated = true;
        }
        if (url.searchParams.has('state')) {
          url.searchParams.delete('state');
          mutated = true;
        }
        if (url.hash && /access_token|refresh_token|error_description/i.test(url.hash)) {
          url.hash = '';
          mutated = true;
        }
      }
      if (mutated) {
        window.history.replaceState({}, '', url.toString());
      }
    } catch (_) {
      // ignore URL replace errors
    }
  }

  /* ---------------------------------------------------------------- Supabase Client Init (sessionStorage ONLY) */
  var cfg = window.ONEBASE_CONFIG || {};
  var supabaseKey = (cfg.supabasePublishableKey || '').trim() || DEFAULT_PUBLISHABLE_KEY;

  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    throw new Error('Vendored @supabase/supabase-js failed to load.');
  }

  var supabaseClient = window.supabase.createClient(SUPABASE_URL, supabaseKey, {
    auth: {
      storage: safeSessionStorage,
      storageKey: 'sb-onebase-billing-session',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  });

  /* ---------------------------------------------------------------- Alerts */
  function showAlert(tone, title, message) {
    var slot = document.getElementById('global-alert-slot');
    if (!slot) return;
    if (!title && !message) {
      slot.hidden = true;
      slot.replaceChildren();
      return;
    }
    var card = el(
      'div',
      { className: 'alert-card alert-card--' + tone },
      [
        el('div', { className: 'alert-body' }, [
          title ? el('strong', null, title) : null,
          message ? el('p', null, message) : null,
        ]),
        el(
          'button',
          {
            type: 'button',
            className: 'alert-close',
            'aria-label': 'Close',
            onClick: function () {
              slot.hidden = true;
              slot.replaceChildren();
            },
          },
          '×'
        ),
      ]
    );
    slot.replaceChildren(card);
    slot.hidden = false;
  }

  function clearAlert() {
    showAlert('error', '', '');
  }

  /* ---------------------------------------------------------------- Edge Function Fetcher */
  async function callEdgeFunction(fnName, payload, accessToken) {
    var headers = {
      'Content-Type': 'application/json',
      apikey: supabaseKey,
      Authorization: 'Bearer ' + (accessToken || supabaseKey),
    };
    var res = await fetch(FUNCTIONS_BASE + '/' + fnName, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(payload || {}),
    });
    var data = await res.json().catch(function () {
      return {};
    });
    return { ok: res.ok && data.ok !== false, status: res.status, data: data };
  }

  /* ---------------------------------------------------------------- Billing Context Normalization */
  function extractUserPhoneOrEmailLabel(user) {
    if (!user) return '';
    if (user.email && !isSyntheticPhoneEmail(user.email)) {
      return user.email;
    }
    if (user.phone) {
      return user.phone.charAt(0) === '+' ? user.phone : '+' + user.phone;
    }
    if (user.email && isSyntheticPhoneEmail(user.email)) {
      var m = /^phone_(\d+)@phone\.safy\.app$/i.exec(user.email);
      if (m && m[1]) return '+' + m[1];
    }
    return '';
  }

  function hasVerifiedEgyptianPhoneFallback(user, rawCtx) {
    // NEVER inspect client-writable user_metadata for phone verification.
    // Only accept server RPC verified_phone, GoTrue verified user.phone, or GoTrue synthetic phone email.
    if (rawCtx && rawCtx.verified_phone && normalizeEgyptianPhone(rawCtx.verified_phone)) {
      return true;
    }
    if (user && user.phone && normalizeEgyptianPhone(user.phone)) {
      return true;
    }
    if (user && user.email && /^phone_201[0125]\d{8}@phone\.safy\.app$/i.test(user.email)) {
      return true;
    }
    return false;
  }

  function normalizeBillingContext(rawCtx, rawEnt, user) {
    var hasServerCtx = Boolean(
      rawCtx && (Array.isArray(rawCtx) ? rawCtx.length > 0 : Object.keys(rawCtx).length > 0)
    );
    var ctx = Array.isArray(rawCtx) ? rawCtx[0] || {} : rawCtx || {};
    var ent = Array.isArray(rawEnt) ? rawEnt[0] || {} : rawEnt || {};
    var sub = ctx.subscription || ctx.entitlement || {};

    var ownerId =
      ctx.workspace_owner_id ||
      ctx.workspaceOwnerId ||
      ent.workspace_owner_id ||
      (user && user.id) ||
      '';

    var meta = (user && user.user_metadata) || {};
    var nameAr =
      ctx.workspace_name_ar ||
      ctx.full_name_ar ||
      ctx.workspace_name ||
      meta.full_name_ar ||
      meta.full_name ||
      '';
    var nameEn =
      ctx.workspace_name_en ||
      ctx.full_name_en ||
      ctx.workspace_name ||
      meta.full_name_en ||
      meta.full_name ||
      '';
    var fallbackLabel = extractUserPhoneOrEmailLabel(user) || 'onebase';

    var ownProjects = Number(
      ctx.own_project_count ?? ctx.ownProjectCount ?? ctx.project_count ?? 0
    );
    var ownMembers = Number(
      ctx.own_member_count ?? ctx.ownMemberCount ?? ctx.team_member_count ?? 0
    );

    var rawEmployers =
      ctx.employer_workspaces ||
      ctx.employerWorkspaces ||
      ctx.member_of_workspaces ||
      [];
    var employers = Array.isArray(rawEmployers)
      ? rawEmployers
          .map(function (item) {
            if (!item) return null;
            if (typeof item === 'string') {
              var clean = item.trim();
              return clean ? { ar: clean, en: clean } : null;
            }
            var labelAr = String(
              item.workspace_name_ar ||
                item.owner_name_ar ||
                item.workspace_name ||
                item.owner_name ||
                item.workspace_name_en ||
                item.owner_name_en ||
                ''
            ).trim();
            var labelEn = String(
              item.workspace_name_en ||
                item.owner_name_en ||
                item.workspace_name ||
                item.owner_name ||
                item.workspace_name_ar ||
                item.owner_name_ar ||
                ''
            ).trim();
            if (!labelAr && !labelEn) return null;
            return {
              ar: labelAr || labelEn,
              en: labelEn || labelAr,
            };
          })
          .filter(Boolean)
      : [];

    var planTier = String(
      sub.plan_tier || ctx.plan_tier || ent.plan_tier || 'free'
    ).toLowerCase();
    var status = String(
      sub.status || ctx.status || ent.status || 'free'
    ).toLowerCase();
    var source = String(
      sub.source || ctx.source || ent.source || (status === 'trialing' ? 'trial' : 'none')
    ).toLowerCase();
    var billingInterval = String(
      sub.billing_interval || ctx.billing_interval || ent.billing_interval || 'monthly'
    ).toLowerCase();

    var periodEndsAt =
      sub.current_period_end ||
      sub.period_ends_at ||
      ctx.current_period_end ||
      ctx.period_ends_at ||
      ent.period_ends_at ||
      ent.current_period_end ||
      sub.trial_ends_at ||
      ctx.trial_ends_at ||
      null;

    var cancelAtPeriodEnd = Boolean(
      sub.cancel_at_period_end ??
        ctx.cancel_at_period_end ??
        ent.cancel_at_period_end ??
        false
    );

    var voiceUsed = Number(sub.voice_used ?? ctx.voice_used ?? ent.voice_used ?? 0);
    var voiceLimit = Number(
      sub.voice_limit ??
        sub.voice_quota_monthly ??
        ctx.voice_limit ??
        ent.voice_limit ??
        10
    );
    var ocrUsed = Number(sub.ocr_used ?? ctx.ocr_used ?? ent.ocr_used ?? 0);
    var ocrLimit = Number(
      sub.ocr_limit ??
        sub.ocr_quota_monthly ??
        ctx.ocr_limit ??
        ent.ocr_limit ??
        15
    );
    var seatLimit = Number(
      sub.seat_limit ?? ctx.seat_limit ?? ent.seat_limit ?? 1
    );

    var serverCur = String(
      ctx.eligible_currency ||
        ctx.eligibleCurrency ||
        ctx.recommended_currency ||
        ctx.currency ||
        ''
    ).toUpperCase();

    var egEligible = hasServerCtx
      ? serverCur === 'EGP' ||
        ctx.is_egypt_verified === true ||
        ctx.is_egypt_eligible === true ||
        String(ctx.payment_provider || ctx.gateway || '').toLowerCase() === 'paymob'
      : hasVerifiedEgyptianPhoneFallback(user, ctx);

    var resolvedCurrency = 'USD';
    if (DISPLAY_CATALOG[serverCur]) {
      resolvedCurrency = serverCur;
    } else if (egEligible) {
      resolvedCurrency = 'EGP';
    }

    var billingEmail =
      sub.billing_email ||
      ctx.billing_email ||
      (user && user.email && !isSyntheticPhoneEmail(user.email) ? user.email : '');

    var isActivePaidSubscription =
      (status === 'active' || status === 'past_due') &&
      (planTier === 'pro' || planTier === 'team' || planTier === 'office') &&
      source !== 'trial';

    return {
      workspaceOwnerId: ownerId,
      workspaceNameAr: nameAr || nameEn || fallbackLabel,
      workspaceNameEn: nameEn || nameAr || fallbackLabel,
      accountContactLabel: fallbackLabel,
      hasRealEmailOnFile: Boolean(billingEmail && !isSyntheticPhoneEmail(billingEmail)),
      billingEmail: billingEmail,
      ownProjectCount: Number.isFinite(ownProjects) ? ownProjects : 0,
      ownMemberCount: Number.isFinite(ownMembers) ? ownMembers : 0,
      employerWorkspaces: employers,
      planTier: planTier,
      status: status,
      source: source,
      billingInterval: billingInterval,
      periodEndsAt: periodEndsAt,
      cancelAtPeriodEnd: cancelAtPeriodEnd,
      voiceUsed: Number.isFinite(voiceUsed) ? voiceUsed : 0,
      voiceLimit: Number.isFinite(voiceLimit) && voiceLimit > 0 ? voiceLimit : 10,
      ocrUsed: Number.isFinite(ocrUsed) ? ocrUsed : 0,
      ocrLimit: Number.isFinite(ocrLimit) && ocrLimit > 0 ? ocrLimit : 15,
      seatLimit: Number.isFinite(seatLimit) && seatLimit > 0 ? seatLimit : 1,
      currency: resolvedCurrency,
      provider: DISPLAY_CATALOG[resolvedCurrency].provider,
      isActivePaidSubscription: isActivePaidSubscription,
    };
  }

  async function loadWorkspaceBillingContext() {
    if (!state.session || !state.session.user) return;
    var user = state.session.user;

    var ctxData = null;
    var entData = null;

    try {
      var ctxRes = await supabaseClient.rpc('get_my_billing_context');
      if (!ctxRes.error && ctxRes.data) {
        ctxData = ctxRes.data;
      }
    } catch (_) {
      // Fallback handled below
    }

    var targetOwnerId =
      (ctxData && (ctxData.workspace_owner_id || ctxData.workspaceOwnerId)) || user.id;

    try {
      var entRes = await supabaseClient.rpc('get_my_workspace_entitlement', {
        p_owner_id: targetOwnerId,
      });
      if (!entRes.error && entRes.data) {
        entData = entRes.data;
      }
    } catch (_) {
      // Ignore if RPC not yet deployed during local preview
    }

    if (!ctxData) {
      try {
        var subRowRes = await supabaseClient
          .from('workspace_subscriptions')
          .select('*')
          .eq('workspace_owner_id', user.id)
          .maybeSingle();
        if (!subRowRes.error && subRowRes.data) {
          ctxData = { subscription: subRowRes.data };
        }
      } catch (_) {
        // Ignore
      }
    }

    state.billingContext = normalizeBillingContext(ctxData, entData, user);

    var allowedIntervals = DISPLAY_CATALOG[state.billingContext.currency].intervals;
    if (allowedIntervals.indexOf(state.selectedInterval) === -1) {
      state.selectedInterval = 'monthly';
    }
  }

  /* ---------------------------------------------------------------- Post-Payment Webhook Polling */
  function stopReturnPolling() {
    if (state.pollingTimerId) {
      clearInterval(state.pollingTimerId);
      state.pollingTimerId = null;
    }
  }

  function startPostPaymentPolling() {
    stopReturnPolling();
    state.returnStatus = 'polling';
    renderAll();

    var attempts = 0;
    state.pollingTimerId = setInterval(async function () {
      attempts += 1;
      await loadWorkspaceBillingContext();
      if (state.billingContext && state.billingContext.isActivePaidSubscription) {
        stopReturnPolling();
        state.returnStatus = 'upgraded';
        renderAll();
        return;
      }
      if (attempts >= 12) {
        stopReturnPolling();
        renderAll();
      }
    }, 2000);
  }

  /* ---------------------------------------------------------------- Cooldown Timer */
  function startResendCooldown(seconds) {
    state.resendUntilMs = Date.now() + seconds * 1000;
    if (state.resendTimerId) clearInterval(state.resendTimerId);
    updateResendUi();
    state.resendTimerId = setInterval(function () {
      if (Date.now() >= state.resendUntilMs) {
        clearInterval(state.resendTimerId);
        state.resendTimerId = null;
      }
      updateResendUi();
    }, 1000);
  }

  function updateResendUi() {
    var t = COPY[state.lang];
    var btn = document.getElementById('btn-otp-resend');
    var lbl = document.getElementById('txt-otp-cooldown');
    if (!btn || !lbl) return;
    var rem = Math.max(0, Math.ceil((state.resendUntilMs - Date.now()) / 1000));
    if (rem > 0) {
      btn.disabled = true;
      lbl.textContent = t.cooldownWait.replace('{s}', String(rem));
    } else {
      btn.disabled = state.busy;
      lbl.textContent = '';
    }
  }

  /* ---------------------------------------------------------------- Auth Actions */
  async function handleOauthLogin(provider) {
    if (state.busy) return;
    clearAlert();
    state.busy = true;
    renderStaticChrome();
    try {
      var res = await supabaseClient.auth.signInWithOAuth({
        provider: provider,
        options: {
          redirectTo: getCleanBillingRedirectUrl(),
        },
      });
      if (res.error) {
        showAlert('error', '', res.error.message || COPY[state.lang].errNetwork);
      }
    } catch (_) {
      showAlert('error', '', COPY[state.lang].errNetwork);
    } finally {
      state.busy = false;
      renderStaticChrome();
    }
  }

  async function dispatchOtpForCurrentTarget() {
    var t = COPY[state.lang];
    if (state.authKind === 'phone') {
      var phoneRes = await callEdgeFunction('akedly-auth', {
        action: 'send',
        phone: state.authTarget,
      });
      if (!phoneRes.ok || !phoneRes.data.transactionId) {
        showAlert('error', '', phoneRes.data.message || t.errNetwork);
        return false;
      }
      state.otpTransactionId = String(phoneRes.data.transactionId);
      state.otpSignature = String(phoneRes.data.signature || '');
      state.authStep = 'otp';
      startResendCooldown(45);
      return true;
    }

    var emailRes = await callEdgeFunction('email-auth', {
      action: 'send',
      email: state.authTarget,
      mode: 'signin',
      lang: state.lang,
    });
    if (!emailRes.ok || !emailRes.data.transactionId) {
      showAlert('error', '', emailRes.data.message || t.errNetwork);
      return false;
    }
    state.otpTransactionId = String(emailRes.data.transactionId);
    state.otpSignature = '';
    state.authStep = 'otp';
    startResendCooldown(45);
    return true;
  }

  async function handleIdentifierSubmit(e) {
    e.preventDefault();
    if (state.busy) return;
    clearAlert();
    var t = COPY[state.lang];
    var raw = document.getElementById('input-identifier').value || '';
    var normPhone = normalizeEgyptianPhone(raw);
    var normEmail = normPhone ? null : normalizeEmail(raw);

    if (!normPhone && !normEmail) {
      showAlert('error', '', t.errInvalidIdentifier);
      return;
    }

    state.busy = true;
    state.hintPrefilled = false;
    renderAuthStep();

    try {
      var lookupIdentifier = normPhone || normEmail;
      var lookup = await callEdgeFunction('email-auth', {
        action: 'lookup',
        identifier: lookupIdentifier,
        lang: state.lang,
      });

      if (!lookup.ok) {
        showAlert('error', '', lookup.data.message || t.errNetwork);
        return;
      }

      state.authKind = normPhone ? 'phone' : 'email';
      state.authTarget = lookupIdentifier;
      var route = lookup.data.route || 'signin_otp';

      // Security W1: NEVER create brand-new empty accounts on /billing/ (neither email nor phone)
      if (route === 'signup') {
        state.authStep = 'no_account';
        return;
      }

      if (route === 'signin_password' || lookup.data.hasPassword === true) {
        state.authStep = 'password';
        return;
      }

      await dispatchOtpForCurrentTarget();
    } catch (_) {
      showAlert('error', '', t.errNetwork);
    } finally {
      state.busy = false;
      renderAuthStep();
      focusCurrentAuthInput();
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    if (state.busy) return;
    clearAlert();
    var t = COPY[state.lang];
    var pw = document.getElementById('input-password').value || '';
    if (!pw) {
      showAlert('error', '', t.errInvalidPassword);
      return;
    }

    state.busy = true;
    renderAuthStep();
    try {
      var loginEmail =
        state.authKind === 'phone'
          ? phoneToSyntheticEmail(state.authTarget)
          : state.authTarget;
      var res = await supabaseClient.auth.signInWithPassword({
        email: loginEmail,
        password: pw,
      });
      if (res.error || !res.data || !res.data.session) {
        showAlert('error', '', t.errInvalidPassword);
        return;
      }
      document.getElementById('input-password').value = '';
      state.busy = false;
      await onAuthenticatedSession(res.data.session);
    } catch (_) {
      showAlert('error', '', t.errNetwork);
    } finally {
      state.busy = false;
      renderAuthStep();
    }
  }

  async function handleOtpVerifySubmit(e) {
    e.preventDefault();
    if (state.busy) return;
    clearAlert();
    var t = COPY[state.lang];
    var rawOtp = document.getElementById('input-otp').value || '';
    var otp = toWesternDigits(rawOtp).replace(/[^0-9]/g, '');
    if (otp.length !== 6) {
      showAlert('error', '', t.errInvalidOtp);
      return;
    }

    state.busy = true;
    renderAuthStep();
    try {
      var verifyRes =
        state.authKind === 'phone'
          ? await callEdgeFunction('akedly-auth', {
              action: 'verify',
              phone: state.authTarget,
              transactionId: state.otpTransactionId,
              signature: state.otpSignature,
              otp: otp,
            })
          : await callEdgeFunction('email-auth', {
              action: 'verify',
              email: state.authTarget,
              mode: 'signin',
              lang: state.lang,
              transactionId: state.otpTransactionId,
              otp: otp,
            });

      if (!verifyRes.ok || !verifyRes.data.tokenHash) {
        showAlert('error', '', verifyRes.data.message || t.errInvalidOtp);
        return;
      }

      var sessionRes = await supabaseClient.auth.verifyOtp({
        token_hash: String(verifyRes.data.tokenHash),
        type: 'magiclink',
      });

      if (sessionRes.error || !sessionRes.data || !sessionRes.data.session) {
        showAlert(
          'error',
          '',
          (sessionRes.error && sessionRes.error.message) || t.errInvalidOtp
        );
        return;
      }

      document.getElementById('input-otp').value = '';
      state.busy = false;
      await onAuthenticatedSession(sessionRes.data.session);
    } catch (_) {
      showAlert('error', '', t.errNetwork);
    } finally {
      state.busy = false;
      renderAuthStep();
    }
  }

  function resetAuthToIdentifier() {
    clearAlert();
    state.authStep = 'identifier';
    state.otpTransactionId = '';
    state.otpSignature = '';
    var pwEl = document.getElementById('input-password');
    var otpEl = document.getElementById('input-otp');
    if (pwEl) pwEl.value = '';
    if (otpEl) otpEl.value = '';
    renderAuthStep();
    focusCurrentAuthInput();
  }

  function focusCurrentAuthInput() {
    if (state.authStep === 'identifier') {
      document.getElementById('input-identifier').focus();
    } else if (state.authStep === 'password') {
      document.getElementById('input-password').focus();
    } else if (state.authStep === 'otp') {
      document.getElementById('input-otp').focus();
    }
  }

  async function handleSignOut() {
    stopReturnPolling();
    clearAlert();
    try {
      await supabaseClient.auth.signOut();
    } catch (_) {
      // ignore signOut network failure
    }
    safeSessionStorage.removeItem('sb-onebase-billing-session');
    state.session = null;
    state.billingContext = null;
    state.collaboratorConfirmed = false;
    state.agreedTerms = false;
    state.showCancelConfirm = false;
    state.cancelSuccessDate = '';
    state.returnStatus = null;
    resetAuthToIdentifier();
    renderAll();
  }

  /* ---------------------------------------------------------------- Billing Mutation Actions */
  async function handleStartCheckout() {
    if (state.busy || !state.session || !state.billingContext) return;
    clearAlert();
    var t = COPY[state.lang];
    var ctx = state.billingContext;

    if (!state.agreedTerms) {
      showAlert('error', '', t.errNeedTerms);
      return;
    }

    var cleanReceiptEmail = '';
    if (!ctx.hasRealEmailOnFile && state.receiptEmailDraft.trim()) {
      var parsedEmail = normalizeEmail(state.receiptEmailDraft);
      if (!parsedEmail) {
        showAlert('error', '', t.errNeedBillingEmail);
        return;
      }
      cleanReceiptEmail = parsedEmail;
    }

    state.busy = true;
    renderAuthenticatedViews();

    try {
      var effectivePaymentMethod =
        ctx.provider === 'paymob' ? state.selectedPaymentMethod : 'card';
      var effectiveInterval =
        effectivePaymentMethod === 'instapay' && state.selectedInterval === 'monthly'
          ? 'quarterly'
          : state.selectedInterval;

      var payload = {
        workspaceOwnerId: ctx.workspaceOwnerId,
        planTier: state.selectedTier,
        billingInterval: effectiveInterval,
        paymentMethod: effectivePaymentMethod,
      };
      if (cleanReceiptEmail) {
        payload.billingEmail = cleanReceiptEmail;
      }

      var res = await callEdgeFunction(
        'create-checkout-session',
        payload,
        state.session.access_token
      );

      if (!res.ok) {
        showAlert('error', '', res.data.message || res.data.error || t.errNetwork);
        return;
      }

      var rawCheckoutUrl =
        res.data.checkoutUrl || res.data.checkout_url || res.data.url || '';
      var safeUrl = validateGatewayUrl(rawCheckoutUrl);
      if (!safeUrl) {
        showAlert('error', '', t.errGatewayRedirect);
        return;
      }

      window.location.assign(safeUrl);
    } catch (_) {
      showAlert('error', '', t.errNetwork);
    } finally {
      state.busy = false;
      renderAuthenticatedViews();
    }
  }

  async function handleConfirmCancelAutoRenewal() {
    if (state.busy || !state.session || !state.billingContext) return;
    clearAlert();
    var t = COPY[state.lang];
    var ctx = state.billingContext;

    state.busy = true;
    renderAuthenticatedViews();
    try {
      var res = await callEdgeFunction(
        'cancel-web-subscription',
        { workspaceOwnerId: ctx.workspaceOwnerId },
        state.session.access_token
      );
      if (!res.ok) {
        showAlert('error', '', res.data.message || res.data.error || t.errNetwork);
        return;
      }

      var endIso =
        res.data.currentPeriodEnd ||
        res.data.current_period_end ||
        ctx.periodEndsAt;
      state.showCancelConfirm = false;
      state.cancelSuccessDate = formatDateWestern(endIso);
      await loadWorkspaceBillingContext();
      if (state.billingContext) {
        state.billingContext.cancelAtPeriodEnd = true;
      }
      showAlert(
        'success',
        t.cancelSuccessTitle,
        t.cancelSuccessBody.replace('{date}', state.cancelSuccessDate)
      );
    } catch (_) {
      showAlert('error', '', t.errNetwork);
    } finally {
      state.busy = false;
      renderAuthenticatedViews();
    }
  }

  async function handleOpenStripePortal() {
    if (state.busy || !state.session || !state.billingContext) return;
    clearAlert();
    var t = COPY[state.lang];
    state.busy = true;
    renderAuthenticatedViews();
    try {
      var res = await callEdgeFunction(
        'create-portal-session',
        {
          workspaceOwnerId: state.billingContext.workspaceOwnerId,
          returnUrl: getCleanBillingRedirectUrl(),
        },
        state.session.access_token
      );
      if (!res.ok) {
        showAlert('error', '', res.data.message || res.data.error || t.errNetwork);
        return;
      }
      var rawPortalUrl =
        res.data.portalUrl || res.data.portal_url || res.data.url || '';
      var safeUrl = validateGatewayUrl(rawPortalUrl);
      if (!safeUrl) {
        showAlert('error', '', t.errGatewayRedirect);
        return;
      }
      window.location.assign(safeUrl);
    } catch (_) {
      showAlert('error', '', t.errNetwork);
    } finally {
      state.busy = false;
      renderAuthenticatedViews();
    }
  }

  /* ---------------------------------------------------------------- Rendering */
  function renderStaticChrome() {
    var t = COPY[state.lang];
    var html = document.documentElement;
    html.lang = state.lang;
    html.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t.pageTitleDoc;

    document.getElementById('link-brand-home').setAttribute(
      'href',
      state.lang === 'ar' ? '../' : '../en/'
    );
    document.getElementById('txt-security-pill').textContent = t.securityPill;
    document.getElementById('btn-billing-lang').textContent = t.langSwitch;
    document.getElementById('txt-page-title').textContent = t.pageTitle;
    document.getElementById('txt-page-sub').textContent = t.pageSub;
    document.getElementById('txt-step-1').textContent = t.step1;
    document.getElementById('txt-step-2').textContent = t.step2;
    document.getElementById('txt-step-3').textContent = t.step3;
    document.getElementById('txt-boot-loading').textContent = t.bootLoading;

    document.getElementById('txt-auth-heading').textContent = t.authHeading;
    document.getElementById('txt-auth-lead').textContent = t.authLead;
    document.getElementById('txt-btn-google').textContent = t.btnGoogle;
    document.getElementById('txt-btn-apple').textContent = t.btnApple;
    document.getElementById('txt-auth-or').textContent = t.authOr;
    document.getElementById('lbl-identifier').textContent = t.lblIdentifier;
    document.getElementById('input-identifier').setAttribute('placeholder', t.phIdentifier);
    document.getElementById('txt-hint-notice').textContent = t.hintNotice;
    document.getElementById('txt-hint-notice').hidden = !state.hintPrefilled;

    document.getElementById('lbl-password').textContent = t.lblPassword;
    document.getElementById('btn-pw-change').textContent = t.btnChange;
    document.getElementById('btn-no-account-change').textContent = t.btnChange;
    document.getElementById('btn-otp-change').textContent = t.btnChange;
    document.getElementById('btn-no-account-back').textContent = t.btnNoAccountBack;
    var dlLink = document.getElementById('link-no-account-app');
    dlLink.textContent = t.btnNoAccountDownload;
    dlLink.setAttribute('href', state.lang === 'ar' ? '../#early-access' : '../en/#early-access');
    document.getElementById('lbl-otp').textContent = t.lblOtp;
    document.getElementById('btn-otp-resend').textContent = t.btnResendOtp;
    document.getElementById('txt-session-note').textContent = t.sessionNote;

    var termsHref = state.lang === 'ar' ? '../terms/?lang=ar' : '../terms/';
    var privacyHref = state.lang === 'ar' ? '../privacy/?lang=ar' : '../privacy/';
    var ftTerms = document.getElementById('link-footer-terms');
    var ftPriv = document.getElementById('link-footer-privacy');
    ftTerms.textContent = t.footerTerms;
    ftTerms.setAttribute('href', termsHref);
    ftPriv.textContent = t.footerPrivacy;
    ftPriv.setAttribute('href', privacyHref);
    document.getElementById('txt-footer-copy').textContent = t.footerCopy;

    var step1 = document.getElementById('step-chip-1');
    var step2 = document.getElementById('step-chip-2');
    var step3 = document.getElementById('step-chip-3');

    if (!state.session) {
      step1.className = 'step-chip is-active';
      step2.className = 'step-chip';
      step3.className = 'step-chip';
    } else {
      var needsGuard =
        state.billingContext &&
        state.billingContext.ownProjectCount === 0 &&
        state.billingContext.employerWorkspaces.length > 0 &&
        !state.collaboratorConfirmed;
      step1.className = 'step-chip is-done';
      step2.className = needsGuard ? 'step-chip is-active' : 'step-chip is-done';
      step3.className = needsGuard ? 'step-chip' : 'step-chip is-active';
    }
  }

  function renderAuthStep() {
    var t = COPY[state.lang];
    var isId = state.authStep === 'identifier';
    var isPw = state.authStep === 'password';
    var isNoAccount = state.authStep === 'no_account';
    var isOtp = state.authStep === 'otp';

    document.getElementById('auth-oauth-group').hidden = !isId;
    document.getElementById('auth-divider').hidden = !isId;
    document.getElementById('form-auth-identifier').hidden = !isId;
    document.getElementById('form-auth-password').hidden = !isPw;
    document.getElementById('box-auth-no-account').hidden = !isNoAccount;
    document.getElementById('form-auth-otp').hidden = !isOtp;

    document.getElementById('btn-oauth-google').disabled = state.busy;
    document.getElementById('btn-oauth-apple').disabled = state.busy;

    var btnId = document.getElementById('btn-identifier-continue');
    btnId.disabled = state.busy;
    btnId.textContent = state.busy ? t.busyPleaseWait : t.btnContinue;

    document.getElementById('txt-pw-target').textContent = state.authTarget;
    var btnPw = document.getElementById('btn-password-submit');
    btnPw.disabled = state.busy;
    btnPw.textContent = state.busy ? t.busyPleaseWait : t.btnSignIn;

    var btnSwitchOtp = document.getElementById('btn-switch-to-otp');
    btnSwitchOtp.disabled = state.busy;
    btnSwitchOtp.textContent =
      state.authKind === 'phone' ? t.btnSwitchToOtpPhone : t.btnSwitchToOtpEmail;

    document.getElementById('txt-no-account-target').textContent = state.authTarget;
    document.getElementById('txt-no-account-explain').textContent =
      t.noAccountExplain.replace('{target}', state.authTarget || '');

    document.getElementById('txt-otp-target').textContent = state.authTarget;
    document.getElementById('txt-otp-sent-note').textContent =
      state.authKind === 'phone' ? t.otpSentPhone : t.otpSentEmail;
    var btnOtp = document.getElementById('btn-otp-verify');
    btnOtp.disabled = state.busy;
    btnOtp.textContent = state.busy ? t.busyPleaseWait : t.btnVerifyOtp;

    updateResendUi();
  }

  function renderPaymentReturnBanner() {
    var slot = document.getElementById('payment-return-slot');
    if (!slot) return;
    if (!state.returnStatus) {
      slot.hidden = true;
      slot.replaceChildren();
      return;
    }
    var t = COPY[state.lang];

    if (state.returnStatus === 'polling') {
      slot.replaceChildren(
        el('div', { className: 'alert-card alert-card--success' }, [
          el('div', { className: 'alert-body' }, [
            el('strong', null, t.pollingTitle),
            el('p', null, t.pollingBody),
          ]),
        ])
      );
      slot.hidden = false;
      return;
    }

    if (state.returnStatus === 'upgraded') {
      slot.replaceChildren(
        el('div', { className: 'alert-card alert-card--success' }, [
          el('div', { className: 'alert-body' }, [
            el('strong', null, t.upgradedTitle),
            el('p', null, t.upgradedBody),
          ]),
          el(
            'a',
            {
              className: 'btn btn--brand',
              href: 'safy://billing-success',
            },
            t.btnOpenApp
          ),
        ])
      );
      slot.hidden = false;
      return;
    }

    if (state.returnStatus === 'canceled') {
      slot.replaceChildren(
        el('div', { className: 'alert-card alert-card--warn' }, [
          el('div', { className: 'alert-body' }, [
            el('strong', null, t.canceledCheckoutTitle),
            el('p', null, t.canceledCheckoutBody),
          ]),
          el(
            'button',
            {
              type: 'button',
              className: 'alert-close',
              onClick: function () {
                state.returnStatus = null;
                renderPaymentReturnBanner();
              },
            },
            '×'
          ),
        ])
      );
      slot.hidden = false;
    }
  }

  function renderWorkspaceIdentityBanner(ctx, t) {
    var slot = document.getElementById('workspace-banner-slot');
    var wsName = state.lang === 'ar' ? ctx.workspaceNameAr : ctx.workspaceNameEn;
    var tierKey =
      ctx.status === 'trialing' ? 'trial' : ctx.planTier || 'free';
    var tierLabel = t.tierNames[tierKey] || t.tierNames.free;

    var card = el('div', { className: 'workspace-card' }, [
      el('div', { className: 'workspace-meta' }, [
        el('span', { className: 'workspace-badge-line' }, [
          el('span', null, '✓ ' + t.verifiedBadge),
          ctx.accountContactLabel ? el('span', { 'aria-hidden': 'true' }, '—') : null,
          ctx.accountContactLabel ? el('span', { dir: 'ltr' }, ctx.accountContactLabel) : null,
        ]),
        el('h2', { className: 'workspace-title' }, t.upgradingPrefix + wsName),
        el('div', { className: 'workspace-stats' }, [
          el(
            'span',
            null,
            t.projectsCount.replace('{n}', String(ctx.ownProjectCount))
          ),
          el('span', { 'aria-hidden': 'true' }, '|'),
          el(
            'span',
            null,
            t.membersCount.replace('{n}', String(ctx.ownMemberCount))
          ),
          el('span', { 'aria-hidden': 'true' }, '|'),
          el('span', { className: 'stat-pill' }, t.currentPlanPrefix + tierLabel),
        ]),
      ]),
      el(
        'button',
        {
          type: 'button',
          className: 'btn btn--outline',
          id: 'btn-switch-account',
          onClick: handleSignOut,
        },
        t.btnSwitchAccount
      ),
    ]);

    slot.replaceChildren(card);
  }

  function renderCollaboratorGuard(ctx, t) {
    var slot = document.getElementById('collaborator-guard-slot');
    var hasEmployerWarning =
      ctx.ownProjectCount === 0 &&
      ctx.employerWorkspaces.length > 0 &&
      !ctx.isActivePaidSubscription;

    var hasEmptyPersonalNotice =
      ctx.ownProjectCount === 0 &&
      ctx.employerWorkspaces.length === 0 &&
      !ctx.isActivePaidSubscription;

    if (!hasEmployerWarning && !hasEmptyPersonalNotice) {
      slot.hidden = true;
      slot.replaceChildren();
      return false;
    }

    if (hasEmptyPersonalNotice) {
      slot.replaceChildren(
        el('div', { className: 'notice-box notice-box--sage mb-md' }, [
          el('p', null, t.emptyOwnProjectsNote),
        ])
      );
      slot.hidden = false;
      return false;
    }

    var employersStr = ctx.employerWorkspaces
      .map(function (emp) {
        if (typeof emp === 'string') return emp;
        return state.lang === 'ar' ? emp.ar : emp.en;
      })
      .filter(Boolean)
      .join(state.lang === 'ar' ? ' ، ' : ', ');
    var chk = el('input', {
      type: 'checkbox',
      id: 'chk-collaborator-confirm',
      checked: state.collaboratorConfirmed,
      onChange: function (ev) {
        state.collaboratorConfirmed = Boolean(ev.target.checked);
        renderStaticChrome();
        renderAuthenticatedViews();
      },
    });

    var guard = el('div', { className: 'guard-card', role: 'region' }, [
      el('div', { className: 'guard-head' }, [
        el('span', { className: 'guard-icon', 'aria-hidden': 'true' }, '!'),
        el('div', null, [
          el('h3', { className: 'guard-title' }, t.guardTitle),
          el(
            'p',
            { className: 'guard-body mt-xs' },
            t.guardBody.replace('{employers}', employersStr)
          ),
        ]),
      ]),
      el('div', { className: 'guard-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn--brand',
            onClick: handleSignOut,
          },
          t.guardSwitchBtn
        ),
        el('label', { className: 'checkbox-row', for: 'chk-collaborator-confirm' }, [
          chk,
          el('span', null, t.guardCheckbox),
        ]),
      ]),
    ]);

    slot.replaceChildren(guard);
    slot.hidden = false;
    return !state.collaboratorConfirmed;
  }

  function buildQuotaBox(label, used, limit) {
    var safeMax = Math.max(1, limit);
    var safeVal = Math.min(safeMax, Math.max(0, used));
    return el('div', { className: 'quota-box' }, [
      el('div', { className: 'quota-label-row' }, [
        el('span', null, label),
        el('strong', { dir: 'ltr' }, String(used) + ' / ' + String(limit)),
      ]),
      el('progress', {
        className: 'quota-meter',
        max: String(safeMax),
        value: String(safeVal),
      }),
    ]);
  }

  function renderActiveSubscriptionDashboard(ctx, t) {
    var slot = document.getElementById('active-plan-slot');
    if (!ctx.isActivePaidSubscription) {
      slot.hidden = true;
      slot.replaceChildren();
      return;
    }

    var statusCls =
      ctx.status === 'past_due'
        ? 'status-tag status-tag--pastdue'
        : ctx.cancelAtPeriodEnd
          ? 'status-tag status-tag--canceling'
          : 'status-tag status-tag--active';
    var statusText =
      ctx.status === 'past_due'
        ? t.statusPastDue
        : ctx.cancelAtPeriodEnd
          ? t.statusCanceling
          : t.statusActive;

    var dateFormatted = formatDateWestern(ctx.periodEndsAt);
    var dateLine = ctx.cancelAtPeriodEnd
      ? t.expiresOn.replace('{date}', dateFormatted)
      : t.renewsOn.replace('{date}', dateFormatted);

    var srcName = t.sources[ctx.source] || ctx.source;
    var isWebCancelable =
      !ctx.cancelAtPeriodEnd &&
      (ctx.source === 'paymob' || ctx.source === 'stripe');
    var isStoreBilled =
      ctx.source === 'apple_iap' || ctx.source === 'google_play';

    var actions = [
      el(
        'a',
        {
          className: 'btn btn--brand',
          href: 'safy://billing-success',
        },
        t.btnOpenApp
      ),
    ];

    if (ctx.source === 'stripe') {
      actions.push(
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn--outline',
            disabled: state.busy,
            onClick: handleOpenStripePortal,
          },
          state.busy ? t.busyPleaseWait : t.btnStripePortal
        )
      );
    }

    if (isWebCancelable && !state.showCancelConfirm) {
      actions.push(
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn--danger-outline',
            disabled: state.busy,
            onClick: function () {
              state.showCancelConfirm = true;
              renderAuthenticatedViews();
            },
          },
          t.btnCancelAutoRenew
        )
      );
    }

    var cancelPanel = null;
    if (state.showCancelConfirm && isWebCancelable) {
      cancelPanel = el('div', { className: 'cancel-confirm-panel' }, [
        el('p', null, t.cancelConfirmText.replace('{date}', dateFormatted)),
        el('div', { className: 'cancel-confirm-btns' }, [
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn--danger',
              disabled: state.busy,
              onClick: handleConfirmCancelAutoRenewal,
            },
            state.busy ? t.busyPleaseWait : t.btnConfirmCancelNow
          ),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn--outline',
              disabled: state.busy,
              onClick: function () {
                state.showCancelConfirm = false;
                renderAuthenticatedViews();
              },
            },
            t.btnKeepPlan
          ),
        ]),
      ]);
    }

    var card = el('div', { className: 'active-sub-card' }, [
      el('div', { className: 'active-sub-top' }, [
        el('div', { className: 'active-sub-heading' }, [
          el('span', { className: statusCls }, statusText),
          el(
            'h3',
            { className: 'workspace-title' },
            t.activeCardTitle + ' — ' + (t.tierNames[ctx.planTier] || ctx.planTier)
          ),
          el('p', { className: 'muted-small' }, dateLine + ' — ' + t.sourceLabel.replace('{src}', srcName)),
        ]),
      ]),
      el('div', { className: 'quota-grid' }, [
        buildQuotaBox(t.quotaVoice, ctx.voiceUsed, ctx.voiceLimit),
        buildQuotaBox(t.quotaOcr, ctx.ocrUsed, ctx.ocrLimit),
        buildQuotaBox(
          t.quotaSeats,
          ctx.seatLimit <= 1 ? 1 : Math.min(ctx.seatLimit, ctx.ownMemberCount),
          ctx.seatLimit
        ),
      ]),
      el(
        'div',
        { className: 'notice-box notice-box--sage' },
        isStoreBilled ? t.storeManagedNote : t.doublePurchaseNote
      ),
      cancelPanel,
      el('div', { className: 'active-sub-actions' }, actions),
    ]);

    slot.replaceChildren(card);
    slot.hidden = false;
  }

  function formatDisplayPrice(currency, tier, interval) {
    var cat = DISPLAY_CATALOG[currency] || DISPLAY_CATALOG.USD;
    var raw =
      (cat.prices[tier] && cat.prices[tier][interval]) ||
      cat.prices[tier].monthly;
    if (currency === 'USD') {
      return raw;
    }
    var sym = state.lang === 'ar' ? cat.symbolAr : cat.symbol;
    return raw + ' ' + sym;
  }

  function renderPlanPicker(ctx, t, isLockedByCollaboratorGuard) {
    var slot = document.getElementById('plan-picker-slot');
    if (ctx.isActivePaidSubscription) {
      slot.hidden = true;
      slot.replaceChildren();
      return;
    }

    var cat = DISPLAY_CATALOG[ctx.currency] || DISPLAY_CATALOG.USD;
    var isEgypt = ctx.currency === 'EGP';

    var intervalButtons = cat.intervals.map(function (iv) {
      var badge = null;
      if (iv === 'quarterly') {
        badge = el('span', { className: 'save-chip' }, t.saveQuarterly);
      } else if (iv === 'annual') {
        badge = el('span', { className: 'save-chip' }, t.saveAnnual);
      }
      return el(
        'button',
        {
          type: 'button',
          className:
            'interval-btn' + (state.selectedInterval === iv ? ' is-active' : ''),
          onClick: function () {
            state.selectedInterval = iv;
            if (iv === 'monthly' && state.selectedPaymentMethod === 'instapay') {
              state.selectedPaymentMethod = 'card';
            }
            renderPlanPicker(ctx, t, isLockedByCollaboratorGuard);
          },
        },
        [t.intervals[iv], badge]
      );
    });

    var toolbar = el('div', { className: 'picker-toolbar' }, [
      el('div', { className: 'region-lock-badge' }, [
        el(
          'strong',
          null,
          isEgypt
            ? t.regionEgyptTitle
            : t.regionGlobalTitle.replace('{cur}', ctx.currency)
        ),
        el('span', null, isEgypt ? t.regionEgyptSub : t.regionGlobalSub),
      ]),
      el('div', { className: 'interval-tabs', role: 'tablist' }, intervalButtons),
    ]);

    var unitText =
      state.selectedInterval === 'annual'
        ? t.unitAnnual
        : state.selectedInterval === 'quarterly'
          ? t.unitQuarterly
          : t.unitMonthly;

    var tierIds = ['pro', 'team', 'office'];
    var cards = tierIds.map(function (tierId) {
      var pCopy = t.plans[tierId];
      var isHero = tierId === 'team';
      var isSelected = state.selectedTier === tierId;
      var cls =
        'plan-card' +
        (isHero ? ' plan-card--hero' : '') +
        (isSelected ? ' is-selected' : '');

      var featItems = pCopy.features.map(function (ft) {
        return el('li', null, [
          el('span', { className: 'feat-dot', 'aria-hidden': 'true' }, '✓'),
          el('span', null, ft),
        ]);
      });

      return el(
        'article',
        {
          className: cls,
          tabindex: isLockedByCollaboratorGuard ? '-1' : '0',
          role: 'radio',
          'aria-checked': isSelected ? 'true' : 'false',
          onClick: function () {
            if (isLockedByCollaboratorGuard) return;
            state.selectedTier = tierId;
            renderPlanPicker(ctx, t, isLockedByCollaboratorGuard);
          },
          onKeydown: function (ev) {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              if (isLockedByCollaboratorGuard) return;
              state.selectedTier = tierId;
              renderPlanPicker(ctx, t, isLockedByCollaboratorGuard);
            }
          },
        },
        [
          el('div', { className: 'plan-top' }, [
            el('h3', { className: 'plan-name' }, pCopy.name),
            isHero ? el('span', { className: 'popular-pill' }, t.mostPopular) : null,
          ]),
          el('p', { className: 'plan-desc' }, pCopy.desc),
          el('div', { className: 'plan-price-row' }, [
            el(
              'span',
              { className: 'plan-price-amount', dir: 'ltr' },
              (DISPLAY_CATALOG[ctx.currency].prices[tierId] &&
                DISPLAY_CATALOG[ctx.currency].prices[tierId][state.selectedInterval]) ||
                DISPLAY_CATALOG[ctx.currency].prices[tierId].monthly
            ),
            ctx.currency !== 'USD'
              ? el(
                  'span',
                  { className: 'plan-price-currency' },
                  state.lang === 'ar'
                    ? DISPLAY_CATALOG[ctx.currency].symbolAr
                    : DISPLAY_CATALOG[ctx.currency].symbol
                )
              : null,
            el('span', { className: 'plan-price-unit' }, unitText),
          ]),
          el('ul', { className: 'plan-features' }, featItems),
          el(
            'div',
            { className: 'plan-select-indicator' },
            isSelected ? t.selectedPlan : t.selectPlan
          ),
        ]
      );
    });

    var methodBlock;
    if (isEgypt) {
      var methodBtns = t.methodsEg.map(function (m) {
        return el(
          'button',
          {
            type: 'button',
            className:
              'method-pill-btn' +
              (state.selectedPaymentMethod === m.id ? ' is-active' : ''),
            onClick: function () {
              state.selectedPaymentMethod = m.id;
              if (m.id === 'instapay' && state.selectedInterval === 'monthly') {
                state.selectedInterval = 'quarterly';
              }
              renderPlanPicker(ctx, t, isLockedByCollaboratorGuard);
            },
          },
          [el('span', null, m.title), el('small', null, m.sub)]
        );
      });
      methodBlock = el('div', { className: 'method-group' }, [
        el('span', { className: 'method-group-label' }, t.methodHeadingEg),
        el('div', { className: 'method-pills' }, methodBtns),
      ]);
    } else {
      methodBlock = el('div', { className: 'method-group' }, [
        el('span', { className: 'method-group-label' }, t.methodHeadingGlobal),
        el('p', { className: 'muted-small' }, t.methodGlobalNote),
      ]);
    }

    var optionalEmailField = null;
    if (!ctx.hasRealEmailOnFile) {
      var emailInput = el('input', {
        type: 'email',
        id: 'input-receipt-email',
        dir: 'ltr',
        placeholder: t.phReceiptEmail,
        value: state.receiptEmailDraft,
        onInput: function (ev) {
          state.receiptEmailDraft = ev.target.value || '';
        },
      });
      optionalEmailField = el('div', { className: 'field' }, [
        el('label', { for: 'input-receipt-email' }, t.lblReceiptEmail),
        emailInput,
      ]);
    }

    var termsHref = state.lang === 'ar' ? '../terms/?lang=ar' : '../terms/';
    var privacyHref = state.lang === 'ar' ? '../privacy/?lang=ar' : '../privacy/';

    var termsCheckbox = el('input', {
      type: 'checkbox',
      id: 'chk-agree-terms',
      checked: state.agreedTerms,
      disabled: isLockedByCollaboratorGuard,
      onChange: function (ev) {
        state.agreedTerms = Boolean(ev.target.checked);
        renderPlanPicker(ctx, t, isLockedByCollaboratorGuard);
      },
    });

    var checkoutPanel = el('div', { className: 'checkout-panel' }, [
      el('div', { className: 'checkout-left' }, [
        methodBlock,
        optionalEmailField,
        el('div', { className: 'guarantee-box' }, [
          el('strong', null, t.guaranteeTitle),
          el('p', null, t.guaranteeBody),
        ]),
      ]),
      el('div', { className: 'checkout-right' }, [
        el('div', { className: 'summary-line' }, [
          el('span', null, t.summaryPlan),
          el('strong', null, t.plans[state.selectedTier].name),
        ]),
        el('div', { className: 'summary-line' }, [
          el('span', null, t.summaryCycle),
          el('strong', null, t.intervals[state.selectedInterval]),
        ]),
        el('div', { className: 'summary-line' }, [
          el('span', null, t.summaryGateway),
          el('strong', null, isEgypt ? 'Paymob Egypt' : 'Stripe'),
        ]),
        el('div', { className: 'summary-line summary-line--total' }, [
          el('span', null, t.summaryTotal),
          el(
            'bdi',
            null,
            formatDisplayPrice(ctx.currency, state.selectedTier, state.selectedInterval)
          ),
        ]),
        el('label', { className: 'checkbox-row', for: 'chk-agree-terms' }, [
          termsCheckbox,
          el('span', null, [
            t.termsPrefix,
            el(
              'a',
              {
                className: 'legal-link',
                href: termsHref,
                target: '_blank',
                rel: 'noopener noreferrer',
              },
              t.termsLink
            ),
            t.termsMid,
            el(
              'a',
              {
                className: 'legal-link',
                href: privacyHref,
                target: '_blank',
                rel: 'noopener noreferrer',
              },
              t.privacyLink
            ),
            t.termsSuffix,
          ]),
        ]),
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn--brand btn--full',
            id: 'btn-proceed-checkout',
            disabled: state.busy || isLockedByCollaboratorGuard,
            onClick: handleStartCheckout,
          },
          state.busy ? t.busyPleaseWait : t.btnProceedCheckout
        ),
      ]),
    ]);

    var shell = el(
      'div',
      {
        className:
          'picker-shell' + (isLockedByCollaboratorGuard ? ' is-locked' : ''),
      },
      [toolbar, el('div', { className: 'plans-grid', role: 'radiogroup' }, cards), checkoutPanel]
    );

    slot.replaceChildren(shell);
    slot.hidden = false;
  }

  function renderAuthenticatedViews() {
    var authContainer = document.getElementById('view-authenticated');
    if (!state.session || !state.billingContext) {
      authContainer.hidden = true;
      return;
    }
    var t = COPY[state.lang];
    var ctx = state.billingContext;

    renderWorkspaceIdentityBanner(ctx, t);
    var isLockedByGuard = renderCollaboratorGuard(ctx, t);
    renderActiveSubscriptionDashboard(ctx, t);
    renderPlanPicker(ctx, t, isLockedByGuard);
    authContainer.hidden = false;
  }

  function renderAll() {
    renderStaticChrome();
    renderPaymentReturnBanner();

    var bootEl = document.getElementById('view-boot-loading');
    var authEl = document.getElementById('view-auth');
    var authedEl = document.getElementById('view-authenticated');

    bootEl.hidden = true;
    if (!state.session) {
      authedEl.hidden = true;
      authEl.hidden = false;
      renderAuthStep();
    } else {
      authEl.hidden = true;
      renderAuthenticatedViews();
    }
  }

  async function onAuthenticatedSession(session) {
    state.session = session;
    await loadWorkspaceBillingContext();
    renderAll();
    if (state.returnStatus === 'polling') {
      if (state.billingContext && state.billingContext.isActivePaidSubscription) {
        state.returnStatus = 'upgraded';
        renderAll();
      } else {
        startPostPaymentPolling();
      }
    }
  }

  /* ---------------------------------------------------------------- Bootstrapping */
  async function boot() {
    var params = new URLSearchParams(window.location.search || '');

    // 1. Language initialization (sessionStorage only)
    var qLang = params.get('lang');
    var savedLang = safeSessionStorage.getItem('onebase_billing_lang');
    if (qLang === 'en' || qLang === 'ar') {
      state.lang = qLang;
    } else if (savedLang === 'en' || savedLang === 'ar') {
      state.lang = savedLang;
    } else {
      state.lang = 'ar';
    }
    safeSessionStorage.setItem('onebase_billing_lang', state.lang);

    // 2. Capture ?hint= prefill (sanitized, NEVER auto-submitted)
    var rawHint = params.get('hint');
    if (rawHint) {
      var cleanHint = sanitizeHintParam(rawHint);
      if (cleanHint) {
        var idInput = document.getElementById('input-identifier');
        if (idInput) {
          idInput.value = cleanHint;
          state.hintPrefilled = true;
        }
      }
    }

    // 3. Capture post-payment return signals before scrubbing URL
    var qStatus = (params.get('status') || '').toLowerCase();
    var qSuccess = (params.get('success') || '').toLowerCase();
    var qProvider = (params.get('provider') || '').toLowerCase();
    if (qStatus === 'success' || qSuccess === 'true' || (qProvider === 'paymob' && qSuccess !== 'false')) {
      state.returnStatus = 'polling';
    } else if (qStatus === 'cancel' || qStatus === 'canceled' || qSuccess === 'false') {
      state.returnStatus = 'canceled';
    }

    // Scrub PII & payment callback parameters immediately (leave OAuth ?code= briefly for getSession)
    scrubAddressBar(false);
    renderStaticChrome();

    // 4. Bind static UI listeners
    document.getElementById('btn-billing-lang').addEventListener('click', function () {
      state.lang = state.lang === 'ar' ? 'en' : 'ar';
      safeSessionStorage.setItem('onebase_billing_lang', state.lang);
      if (state.billingContext && state.session) {
        // Re-evaluate localized employer labels cleanly
        renderAll();
      } else {
        renderAll();
      }
    });

    document
      .getElementById('btn-oauth-google')
      .addEventListener('click', function () {
        handleOauthLogin('google');
      });
    document
      .getElementById('btn-oauth-apple')
      .addEventListener('click', function () {
        handleOauthLogin('apple');
      });

    document
      .getElementById('form-auth-identifier')
      .addEventListener('submit', handleIdentifierSubmit);
    document
      .getElementById('form-auth-password')
      .addEventListener('submit', handlePasswordSubmit);
    document
      .getElementById('form-auth-otp')
      .addEventListener('submit', handleOtpVerifySubmit);

    document
      .getElementById('btn-pw-change')
      .addEventListener('click', resetAuthToIdentifier);
    document
      .getElementById('btn-no-account-change')
      .addEventListener('click', resetAuthToIdentifier);
    document
      .getElementById('btn-no-account-back')
      .addEventListener('click', resetAuthToIdentifier);
    document
      .getElementById('btn-otp-change')
      .addEventListener('click', resetAuthToIdentifier);

    document
      .getElementById('btn-switch-to-otp')
      .addEventListener('click', async function () {
        if (state.busy) return;
        clearAlert();
        state.busy = true;
        renderAuthStep();
        try {
          await dispatchOtpForCurrentTarget();
        } catch (_) {
          showAlert('error', '', COPY[state.lang].errNetwork);
        } finally {
          state.busy = false;
          renderAuthStep();
          focusCurrentAuthInput();
        }
      });

    document
      .getElementById('btn-otp-resend')
      .addEventListener('click', async function () {
        if (state.busy || Date.now() < state.resendUntilMs) return;
        clearAlert();
        state.busy = true;
        renderAuthStep();
        try {
          await dispatchOtpForCurrentTarget();
        } catch (_) {
          showAlert('error', '', COPY[state.lang].errNetwork);
        } finally {
          state.busy = false;
          renderAuthStep();
        }
      });

    document.getElementById('input-otp').addEventListener('input', function (ev) {
      var normalized = toWesternDigits(ev.target.value || '').replace(/[^0-9]/g, '').slice(0, 6);
      if (ev.target.value !== normalized) {
        ev.target.value = normalized;
      }
    });

    // 5. Hydrate current Supabase session (also exchanges OAuth PKCE ?code= if present)
    try {
      var sessionRes = await supabaseClient.auth.getSession();
      scrubAddressBar(true);
      if (sessionRes && sessionRes.data && sessionRes.data.session) {
        await onAuthenticatedSession(sessionRes.data.session);
      } else {
        renderAll();
      }
    } catch (_) {
      scrubAddressBar(true);
      renderAll();
    }

    supabaseClient.auth.onAuthStateChange(function (event, nextSession) {
      if (event === 'SIGNED_OUT') {
        state.session = null;
        state.billingContext = null;
        renderAll();
      } else if (
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') &&
        nextSession &&
        (!state.session || state.session.access_token !== nextSession.access_token)
      ) {
        onAuthenticatedSession(nextSession);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
