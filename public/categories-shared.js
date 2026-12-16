// ============================================
// LOVARA - Categories Shared JavaScript (FIXED v3)
// Auth, Cart, Wishlist, i18n, Products for ALL category pages
// ============================================

window.LovaraOfferPartnerAfterSignup = window.LovaraOfferPartnerAfterSignup || function (user) {
  if (!user) return Promise.resolve(false);
  if (window.LovaraPartnerOnboarding?.offer) return Promise.resolve(window.LovaraPartnerOnboarding.offer(user));
  let pending = window.__lovaraPartnerOnboardingPromise;
  if (!pending) {
    pending = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/js/partner-onboarding.js?v=partner-prompt-2';
      script.onload = () => resolve(window.LovaraPartnerOnboarding);
      script.onerror = () => reject(new Error('Could not load partner signup prompt'));
      document.head.appendChild(script);
    });
    window.__lovaraPartnerOnboardingPromise = pending;
    pending.catch(() => { if (window.__lovaraPartnerOnboardingPromise === pending) delete window.__lovaraPartnerOnboardingPromise; });
  }
  return pending.then(() => window.LovaraPartnerOnboarding?.offer(user)).catch(error => {
    console.warn('[LOVARA partner] Could not open signup offer:', error.message);
    return false;
  });
};

function ensurePartnershipFloatingButton() {
  if (!document.body || document.getElementById('lovara-partnership-fab')) return;
  if (!document.getElementById('lovara-partnership-fab-style')) {
    const style = document.createElement('style');
    style.id = 'lovara-partnership-fab-style';
    style.textContent = '#lovara-partnership-fab{position:fixed;z-index:950;right:20px;bottom:calc(18px + env(safe-area-inset-bottom,0px));display:inline-flex;align-items:center;gap:9px;padding:11px 16px;border:1px solid rgba(255,255,255,.35);border-radius:999px;background:#b99a70;color:#fff;box-shadow:0 8px 24px rgba(68,48,25,.22);font:600 13px/1.2 "Noto Sans Arabic",Arial,sans-serif;text-decoration:none;transition:transform .18s,box-shadow .18s}#lovara-partnership-fab:hover{transform:translateY(-2px);box-shadow:0 12px 28px rgba(68,48,25,.3)}#lovara-partnership-fab:focus-visible{outline:3px solid #252321;outline-offset:3px}#lovara-partnership-fab i{font-size:14px}html[dir="ltr"] #lovara-partnership-fab{right:auto;left:20px}@media(max-width:600px){#lovara-partnership-fab{right:12px;bottom:calc(14px + env(safe-area-inset-bottom,0px));padding:10px 13px;font-size:12px}html[dir="ltr"] #lovara-partnership-fab{right:auto;left:12px}}';
    document.head.appendChild(style);
  }
  const link = document.createElement('a');
  const english = String(document.documentElement.lang || '').toLowerCase().startsWith('en');
  link.id = 'lovara-partnership-fab';
  link.href = '/partnership';
  link.setAttribute('aria-label', english ? 'Become a LOVARA partner' : 'انضم كشريك في LOVARA');
  link.title = link.getAttribute('aria-label');
  link.innerHTML = `<i class="fas fa-store" aria-hidden="true"></i><span>${english ? 'Become a partner' : 'انضم كشريك'}</span>`;
  document.body.appendChild(link);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensurePartnershipFloatingButton, { once: true });
else ensurePartnershipFloatingButton();

// ============================================
// LOVARA - Timed offer helpers
// ============================================
window.LovaraOffers = window.LovaraOffers || {
  getState(product, now = Date.now()) {
    const originalPrice = Number(product?.pricePiece ?? product?.price) || 0;
    const salePrice = Number(product?.salePrice) || 0;
    const endsAt = Number(product?.saleEndsAt) || 0;
    const active = salePrice > 0 && salePrice < originalPrice && endsAt > now;
    return {
      active,
      originalPrice,
      price: active ? salePrice : originalPrice,
      salePrice,
      endsAt,
      remainingMs: active ? Math.max(0, endsAt - now) : 0
    };
  },
  formatRemaining(ms, lang = 'ar') {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = value => String(value).padStart(2, '0');
    if (lang === 'ar') return `${days} يوم ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    return `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  },
  startCountdowns(onExpire) {
    if (this._timer) clearInterval(this._timer);
    const tick = () => {
      let expired = false;
      document.querySelectorAll('[data-offer-countdown]').forEach(element => {
        const endsAt = Number(element.dataset.offerCountdown) || 0;
        const remaining = endsAt - Date.now();
        if (remaining <= 0) {
          element.textContent = element.dataset.expiredLabel || (document.documentElement.lang === 'ar' ? 'انتهى العرض' : 'Offer ended');
          element.classList.add('is-expired');
          expired = true;
        } else {
          element.textContent = element.dataset.offerLabel + ' ' + this.formatRemaining(remaining, document.documentElement.lang === 'ar' ? 'ar' : 'en');
        }
      });
      if (expired && typeof onExpire === 'function' && !this._expireQueued) {
        this._expireQueued = true;
        setTimeout(() => { this._expireQueued = false; onExpire(); }, 0);
      }
    };
    tick();
    this._timer = setInterval(tick, 1000);
  }
};

function optimizeImageKitUrl(url, width = 600) {
  if (typeof url !== 'string' || !url.includes('ik.imagekit.io')) return url;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}tr=w-${width},q-75,f-auto`;
}

const CategoryApp = {
  badgeTranslations: {
    en: { 'New': 'New', 'Sale': 'Sale', 'Bestseller': 'Bestseller', 'Limited': 'Limited', 'Coming Soon': 'Coming Soon' },
    ar: { 'New': 'جديد', 'Sale': 'تخفيض', 'Bestseller': 'الأكثر مبيعاً', 'Limited': 'محدود', 'Coming Soon': 'قريباً' }
  },


  currentLang: localStorage.getItem('lovara_lang') || 'ar',
  cart: JSON.parse(localStorage.getItem('lovara_cart') || '[]'),
  wishlist: JSON.parse(localStorage.getItem('lovara_wishlist') || '[]'),
  currentUser: null,
  products: [],
  activeSubcategory: 'all',
  currentProductPage: 0,
  productsPerPage: 4,
  firebaseReady: false,
  authInitialized: false,

  translations: {
    en: {
      pageTitleDresses: "LOVARA FASHION – Dresses", pageTitleTops: "LOVARA FASHION – Tops", pageTitlePants: "LOVARA FASHION – Pants",
      pageTitleAccessories: "LOVARA FASHION – Accessories", pageTitleSets: "LOVARA FASHION – Sweatshirts", pageTitleSuits: "LOVARA FASHION – Suits", pageTitlePajamas: "LOVARA FASHION – Pajamas", pageTitleLingerie: "LOVARA FASHION – Lingerie",
      pageTitleHijab: "LOVARA FASHION – Hijab", pageTitleWinter: "LOVARA FASHION – Winter",
      navHome: "Home", navShop: "Shop", navCategories: "Categories", navAbout: "About", navContact: "Contact",
      navLogin: "Login", navSignup: "Sign Up",
      catDresses: "Dresses", catTops: "Tops", catPants: "Pants", catAccessories: "Accessories", catSets: "Sweatshirts", catSuits: "Suits", catPajamas: "Pajamas", catLingerie: "Lingerie",
      catHijab: "Hijab", catWinter: "Winter", winterCollectionEyebrow: "Winter Collection", winterCollectionTitle: "Warmth & Style", winterCollectionDesc: "Choose your winter look with soft fabrics and refined details.",
      shopEyebrow: "Our Collection", loadingProducts: "Loading products...",
      emptyTitle: "Products Coming Soon", emptyDesc: "We are adding beautiful new items to this category.<br />Check back shortly!",
      supportTitle: "Need Help?", supportDesc: "Have an issue with a product? Contact us directly and we will help you resolve it.",
      phoneSupport: "Phone Support", phoneSupportDesc: "Call us at +20128845212",
      chatLabel: "Chat", whatsappSupport: "WhatsApp Support", whatsappSupportDesc: "Chat with us on WhatsApp",
      emailSupport: "Email Support", quickForm: "Quick Contact Form",
      formName: "Your Name", formEmail: "Email Address", formSubject: "Subject", formMessage: "Describe your issue",
      formSubmit: "Send Message",
      subjectSelect: "Select a topic", subjectOrder: "Order Issue", subjectProduct: "Product Problem", subjectSizing: "Sizing Question", subjectOther: "Other",
      footerBrand: "Luxury women's fashion, curated with love. Wear your story.",
      footerShop: "Shop", footerHelp: "Help", footerNewsletter: "Newsletter",
      footerNewsletterDesc: "Get exclusive deals and style inspiration.",
      footerNewArrivals: "New Arrivals", footerDresses: "Dresses", footerTops: "Tops",
      footerPants: "Pants", footerAccessories: "Accessories", footerLingerie: "Lingerie", footerSets: "Sweatshirts", footerSuits: "Suits", footerPajamas: "Pajamas", footerSuits: "Suits", footerPajamas: "Pajamas",
      footerHijab: "Hijab", footerWinter: "Winter",
      footerSizing: "Sizing Guide", footerShipping: "Shipping Info", footerReturns: "Returns",
      footerTrack: "Track Order", footerContact: "Contact",
      footerCopyright: "\u00a9 2027 LOVARA. All rights reserved. | Women's Luxury Fashion",
      footerPrivacy: "Privacy Policy", footerTerms: "Terms of Service", footerCookies: "Cookie Policy",
      toastDefault: "Action completed!",
      cartTitle: "Your Cart", cartEmpty: "Your cart is empty", cartContinue: "Continue Shopping",
      cartTotal: "Total:", cartCheckout: "Checkout", cartClear: "Clear Cart",
      wishlistTitle: "Your Wishlist", wishlistEmpty: "Your wishlist is empty", wishlistContinue: "Continue Shopping",
      addToCart: "Add to Cart", buyNow: "Buy Now", share: "Share",
      loginTitle: "Welcome Back", loginSub: "Sign in to your account",
      signupTitle: "Join LOVARA", signupSub: "Create your account",
      labelEmail: "Email", labelPassword: "Password",
      placeholderEmail: "emma@example.com", placeholderPassword: "••••••••",
      btnSignIn: "Sign In", btnCreateAccount: "Create Account",
      noAccount: "Don't have an account?", haveAccount: "Already have an account?",
      btnSignUpLink: "Sign Up", btnSignInLink: "Sign In",
      forgotPassword: "Forgot password?", rememberMe: "Remember me",
      googleSignIn: "Continue with Google", orSignIn: "or sign in with email", orCreate: "or create with email",
      agreeTerms: "I agree to the", termsLink: "Terms of Service", and: "and", privacyLink: "Privacy Policy",
      subscribeNews: "Subscribe to our newsletter for exclusive offers",
      forgotTitle: "Reset Password", forgotSub: "Enter your email to receive a reset link",
      btnSendReset: "Send Reset Link", rememberPassword: "Remember your password?",
      logout: "Logout", welcome: "Welcome",
      size: "Size", color: "Color", selectSize: "Select size", selectColor: "Select color",
      subcatAll: "All", subcatBras: "Bras", subcatPanties: "Panties", subcatNightgowns: "Nightgowns", subcatHotShorts: "Hot Shorts",
      subcatBags: "Bags", subcatCosmetics: "Cosmetics", subcatPersonalCare: "Personal Care", subcatJewelry: "Jewelry",
      subcatHalfSleeve: "Half Sleeve", subcatSleeveless: "Sleeveless / Tank", subcatLongSleeve: "Long Sleeve", subcatShoes: "Shoes", subcatJackets: "Jackets", subcatSweaters: "Sweaters", subcatHoodies: "Hoodies", subcatKnitwear: "Knitwear"
    },
    ar: {
      pageTitleDresses: "LOVARA FASHION – فساتين", pageTitleTops: "LOVARA FASHION – بلوزات", pageTitlePants: "LOVARA FASHION – بناطيل",
      pageTitleAccessories: "LOVARA FASHION – إكسسوارات", pageTitleSets: "LOVARA FASHION – سويت شرت", pageTitleSuits: "LOVARA FASHION – سوتات", pageTitlePajamas: "LOVARA FASHION – بيجامات", pageTitleLingerie: "LOVARA FASHION – ملابس داخلية",
      pageTitleHijab: "LOVARA FASHION – محجبات", pageTitleWinter: "LOVARA FASHION – الشتوي",
      navHome: "الرئيسية", navShop: "المتجر", navCategories: "التصنيفات", navAbout: "من نحن", navContact: "تواصل معنا",
      navLogin: "تسجيل الدخول", navSignup: "إنشاء حساب",
      catDresses: "فساتين", catTops: "توبات", catPants: "بناطيل", catAccessories: "إكسسوارات", catSets: "سويت شرت", catSuits: "سوتات", catPajamas: "بيجامات", catLingerie: "ملابس داخلية",
      catHijab: "محجبات", catWinter: "الشتوي", winterCollectionEyebrow: "مجموعة الشتوي", winterCollectionTitle: "دفء وأناقة", winterCollectionDesc: "اختاري إطلالتك الشتوية بخامات ناعمة وتفاصيل فاخرة.",
      shopEyebrow: "مجموعتنا", loadingProducts: "جاري تحميل المنتجات...",
      emptyTitle: "المنتجات قريباً", emptyDesc: "نضيف قطعاً جديدة رائعة إلى هذا التصنيف.<br />تفقدي قريباً!",
      supportTitle: "تحتاجين مساعدة؟", supportDesc: "عندكِ مشكلة في منتج؟ تواصلي معانا مباشرة وهنساعدكِ تحلها.",
      phoneSupport: "دعم هاتفي", phoneSupportDesc: "اتصلي بنا على +20128845212",
      chatLabel: "شات", whatsappSupport: "دعم واتساب", whatsappSupportDesc: "تواصلي معانا على واتساب",
      emailSupport: "دعم البريد الإلكتروني", quickForm: "نموذج تواصل سريع",
      formName: "الاسم", formEmail: "البريد الإلكتروني", formSubject: "الموضوع", formMessage: "صفّي المشكلة",
      formSubmit: "إرسال الرسالة",
      subjectSelect: "اختيار موضوع", subjectOrder: "مشكلة طلب", subjectProduct: "مشكلة منتج", subjectSizing: "سؤال مقاس", subjectOther: "أخرى",
      footerBrand: "أزياء نسائية فاخرة، مختارة بعناية. ارتدي قصتكِ.",
      footerShop: "المتجر", footerHelp: "المساعدة", footerNewsletter: "النشرة البريدية",
      footerNewsletterDesc: "احصلي على عروض حصرية وإلهام للأناقة.",
      footerNewArrivals: "وصل حديثاً", footerDresses: "فساتين", footerTops: "بلوزات",
      footerPants: "بناطيل", footerAccessories: "إكسسوارات", footerLingerie: "ملابس داخلية", footerSets: "سويت شرت", footerSuits: "سوتات", footerPajamas: "بيجامات", footerSuits: "سوتات", footerPajamas: "بيجامات",
      footerHijab: "محجبات", footerWinter: "الشتوي",
      footerSizing: "دليل المقاسات", footerShipping: "معلومات الشحن", footerReturns: "الإرجاع",
      footerTrack: "تتبع الطلب", footerContact: "تواصل معنا",
      footerCopyright: "\u00a9 2027 لوڤارا. جميع الحقوق محفوظة. | أزياء نسائية فاخرة",
      footerPrivacy: "سياسة الخصوصية", footerTerms: "شروط الخدمة", footerCookies: "سياسة الكوكيز",
      toastDefault: "تم بنجاح!",
      cartTitle: "سلة التسوق", cartEmpty: "سلة التسوق فارغة", cartContinue: "مواصلة التسوق",
      cartTotal: "الإجمالي:", cartCheckout: "إتمام الشراء", cartClear: "إفراغ السلة",
      wishlistTitle: "المفضلة", wishlistEmpty: "المفضلة فارغة", wishlistContinue: "مواصلة التسوق",
      addToCart: "أضيفي للسلة", buyNow: "اشتري الآن", share: "مشاركة",
      loginTitle: "أهلاً بعودتكِ", loginSub: "سجلي دخولكِ إلى حسابكِ",
      signupTitle: "انضمي إلى لوڤارا", signupSub: "أنشئي حسابكِ — مجاناً",
      labelEmail: "البريد الإلكتروني", labelPassword: "كلمة المرور",
      placeholderEmail: "example@email.com", placeholderPassword: "••••••••",
      btnSignIn: "تسجيل الدخول", btnCreateAccount: "إنشاء الحساب",
      noAccount: "ليس لديكِ حساب؟", haveAccount: "لديكِ حساب بالفعل؟",
      btnSignUpLink: "إنشاء حساب", btnSignInLink: "تسجيل الدخول",
      forgotPassword: "نسيتِ كلمة المرور؟", rememberMe: "تذكرني",
      googleSignIn: "المتابعة مع Google", orSignIn: "أو سجلي الدخول بالبريد", orCreate: "أو أنشئي بالبريد",
      agreeTerms: "أوافق على", termsLink: "شروط الخدمة", and: "و", privacyLink: "سياسة الخصوصية",
      subscribeNews: "اشتركي في نشرتنا البريدية للحصول على عروض حصرية",
      forgotTitle: "إعادة تعيين كلمة المرور", forgotSub: "أدخلي بريدكِ الإلكتروني لاستلام رابط إعادة التعيين",
      btnSendReset: "إرسال رابط إعادة التعيين", rememberPassword: "تذكرتِ كلمة المرور؟",
      logout: "تسجيل الخروج", welcome: "أهلاً",
      size: "المقاس", color: "اللون", selectSize: "اختيار المقاس", selectColor: "اختيار اللون",
      subcatAll: "الكل", subcatBras: "برهات", subcatPanties: "اندرات", subcatNightgowns: "قمصان نوم", subcatHotShorts: "هوت شورت",
      subcatBags: "شنط", subcatCosmetics: "مستحضرات تجميل", subcatPersonalCare: "عناية شخصية", subcatJewelry: "مجوهرات",
      subcatHalfSleeve: "نص كم", subcatSleeveless: "كت", subcatLongSleeve: "كم", subcatShoes: "كوتشيات", subcatJackets: "جواكت", subcatSweaters: "سيلبرات", subcatHoodies: "هوديات", subcatKnitwear: "تريكو"
    }
  },

  _getCartKey(uid) { return `lovara_cart_${uid}`; },
  _getWishlistKey(uid) { return `lovara_wishlist_${uid}`; },
  _getOwner() { return localStorage.getItem('lovara_cart_owner') || 'guest'; },
  _setOwner(owner) { localStorage.setItem('lovara_cart_owner', owner); },

  _onUserLogin(uid) {
    const currentOwner = this._getOwner();
    if (currentOwner === uid) {
      this.cart = JSON.parse(localStorage.getItem('lovara_cart') || '[]');
      this.wishlist = JSON.parse(localStorage.getItem('lovara_wishlist') || '[]');
      return;
    }
    const cartKey = this._getCartKey(uid);
    const wishlistKey = this._getWishlistKey(uid);
    const currentCart = localStorage.getItem('lovara_cart') || '[]';
    const currentWishlist = localStorage.getItem('lovara_wishlist') || '[]';
    if (currentOwner && currentOwner !== 'guest') {
      localStorage.setItem(this._getCartKey(currentOwner), currentCart);
      localStorage.setItem(this._getWishlistKey(currentOwner), currentWishlist);
    } else {
      localStorage.setItem('lovara_cart_guest', currentCart);
      localStorage.setItem('lovara_wishlist_guest', currentWishlist);
    }
    const userCart = localStorage.getItem(cartKey) || '[]';
    const userWishlist = localStorage.getItem(wishlistKey) || '[]';
    localStorage.setItem('lovara_cart', userCart);
    localStorage.setItem('lovara_wishlist', userWishlist);
    this.cart = JSON.parse(userCart);
    this.wishlist = JSON.parse(userWishlist);
    this._setOwner(uid);
  },

  _onUserLogout(uid) {
    const currentOwner = this._getOwner();
    if (currentOwner !== uid) { this._setOwner('guest'); return; }
    const cartKey = this._getCartKey(uid);
    const wishlistKey = this._getWishlistKey(uid);
    const currentCart = localStorage.getItem('lovara_cart') || '[]';
    const currentWishlist = localStorage.getItem('lovara_wishlist') || '[]';
    localStorage.setItem(cartKey, currentCart);
    localStorage.setItem(wishlistKey, currentWishlist);
    const guestCart = localStorage.getItem('lovara_cart_guest') || '[]';
    const guestWishlist = localStorage.getItem('lovara_wishlist_guest') || '[]';
    localStorage.setItem('lovara_cart', guestCart);
    localStorage.setItem('lovara_wishlist', guestWishlist);
    this.cart = JSON.parse(guestCart);
    this.wishlist = JSON.parse(guestWishlist);
    this._setOwner('guest');
  },

  init() {
    if (this._initialized) {
      console.log('[LOVARA] CategoryApp.init() skipped');
      return;
    }
    this._initialized = true;
    console.log('[LOVARA] CategoryApp.init() started');
    this.setupI18n();
    // Start the Firebase catalog request before auth and secondary UI setup
    // so products can appear as soon as the live response arrives.
    const requestedSubcategory = new URLSearchParams(window.location.search).get('subcategory');
    if (requestedSubcategory) this.activeSubcategory = requestedSubcategory;
    this.setupProductFilters();
    const hasHomepageLoader = document.querySelector('script[src*="products-loader.js"]');
    if (!hasHomepageLoader) this.loadProducts();
    this.setupAuth();
    this.setupCart();
    this.setupWishlist();
    this.setupMobileMenu();
    this.setupBackToTop();
    this.setupSupportForm();
    this.setupNewsletterForm();
    this.setupProductCardDelegation();
    this.setupPreviewHistory();
    this.setupOverlayInteractions();
    this.setupCartDelegation();
    this.loadCart();
    this.wishlist = JSON.parse(localStorage.getItem('lovara_wishlist') || '[]');
    this.updateCartCount();
    this.updateWishlistCount();
    document.addEventListener('lovara-account-data-ready', () => {
      if (window.LovaraData) {
        this.cart = LovaraData.getCart();
        this.wishlist = LovaraData.getWishlist();
        this.updateCartCount();
        this.updateWishlistCount();
        this.renderCart();
      }
    });
    this.updateAuthRequiredDots();
    console.log('[LOVARA] CategoryApp.init() completed');
  },

  setupAuth() {
    console.log('[LOVARA] Setting up auth...');
    const savedUser = localStorage.getItem('lovara_user');
    if (savedUser) {
      try {
        const userData = JSON.parse(savedUser);
        this.currentUser = userData;
        this.updateAuthUI(userData);
        this.updateAuthRequiredDots();
        console.log('[LOVARA] User loaded from localStorage:', userData.email);
      } catch (e) {
        console.error('[LOVARA] Failed to parse saved user:', e);
        localStorage.removeItem('lovara_user');
      }
    }
    this.waitForFirebaseAuth();
    this.setupAuthModalEvents();
  },

  waitForFirebaseAuth() {
    let attempts = 0;
    const maxAttempts = 30;
    const checkAuth = () => {
      attempts++;
      try {
        if (typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length > 0 && firebase.auth) {
          this.firebaseReady = true;
          console.log('[LOVARA] Firebase is ready!');
          firebase.auth().onAuthStateChanged((user) => {
            if (user) {
              console.log('[LOVARA] Auth state: LOGGED IN', user.email);
              const userData = {
                uid: user.uid,
                email: user.email,
                displayName: user.displayName || user.email.split('@')[0],
                photoURL: user.photoURL
              };
              this.currentUser = userData;
              localStorage.setItem('lovara_user', JSON.stringify(userData));
              this.updateAuthUI(userData);
              this.updateAuthRequiredDots();
              this._onUserLogin(user.uid);
              this.updateCartCount();
              this.updateWishlistCount();
            } else {
              console.log('[LOVARA] Auth state: LOGGED OUT');
              // Firebase may emit null once while LOCAL persistence is restoring.
              // Do not erase a cached account or flash the logged-out UI in that window.
              if (!localStorage.getItem('lovara_user')) {
                this.currentUser = null;
                this.updateAuthUI(null);
                this.updateAuthRequiredDots();
              }
            }
          });
          this.authInitialized = true;
        } else {
          if (attempts < maxAttempts) {
            setTimeout(checkAuth, 500);
          } else {
            console.error('[LOVARA] Firebase failed to initialize');
            this.showToast('Authentication service unavailable. Please refresh.', 'error');
          }
        }
      } catch (e) {
        if (attempts < maxAttempts) setTimeout(checkAuth, 500);
      }
    };
    setTimeout(checkAuth, 100);
  },

  updateAuthUI(user) {
    const authButtons = document.getElementById('authButtons');
    const userDisplay = document.getElementById('userDisplay');
    const userName = document.getElementById('userName');
    const userEmail = document.getElementById('userEmail');
    const logoutBtn = document.getElementById('logoutBtn');
    if (user) {
      if (authButtons) authButtons.style.display = 'none';
      if (userDisplay) { userDisplay.style.cursor = 'pointer'; userDisplay.onclick = () => { window.location.href = '/profile'; }; }
      if (userDisplay) {
        userDisplay.style.display = 'flex';
        if (userName) userName.textContent = this.currentLang === 'ar' ? 'حسابي' : 'My Account';
        if (userEmail) { userEmail.textContent = ''; userEmail.style.display = 'none'; }
      }
      if (logoutBtn) logoutBtn.style.display = 'inline-flex';
    } else {
      if (authButtons) authButtons.style.display = 'flex';
      if (userDisplay) userDisplay.style.display = 'none';
      if (userEmail) userEmail.style.display = '';
      if (userDisplay) userDisplay.onclick = null;
      if (logoutBtn) logoutBtn.style.display = 'none';
    }
    this.updateAuthRequiredDots();
  },

  updateAuthRequiredDots() {
    const cartDot = document.getElementById('cartAuthDot');
    const wishlistDot = document.getElementById('wishlistAuthDot');
    const show = !this.currentUser;
    if (cartDot) cartDot.classList.toggle('show', show);
    if (wishlistDot) wishlistDot.classList.toggle('show', show);
  },

  setupAuthModalEvents() {
    const externalAuthOwnsForms = ['main', 'legacy'].includes(document.body?.dataset.authController);
    const loginForm = document.getElementById('loginForm');
    if (loginForm && !externalAuthOwnsForms) loginForm.addEventListener('submit', (e) => this.handleLogin(e));
    const signupForm = document.getElementById('signupForm');
    if (signupForm && !externalAuthOwnsForms) signupForm.addEventListener('submit', (e) => this.handleSignup(e));
    const forgotForm = document.getElementById('forgotForm');
    if (forgotForm && !externalAuthOwnsForms) forgotForm.addEventListener('submit', (e) => this.handleForgot(e));

    const switchToSignup = document.getElementById('switchToSignup');
    const switchToLogin = document.getElementById('switchToLogin');
    const switchToLoginFromForgot = document.getElementById('switchToLoginFromForgot');
    const forgotLink = document.getElementById('forgotLink');

    if (switchToSignup) switchToSignup.addEventListener('click', (e) => { e.preventDefault(); this.closeModal('loginModal'); this.openModal('signupModal'); });
    if (switchToLogin) switchToLogin.addEventListener('click', (e) => { e.preventDefault(); this.closeModal('signupModal'); this.openModal('loginModal'); });
    if (switchToLoginFromForgot) switchToLoginFromForgot.addEventListener('click', (e) => { e.preventDefault(); this.closeModal('forgotModal'); this.openModal('loginModal'); });
    if (forgotLink) forgotLink.addEventListener('click', (e) => { e.preventDefault(); this.closeModal('loginModal'); this.openModal('forgotModal'); });

    const closeLogin = document.getElementById('closeLogin');
    const closeSignup = document.getElementById('closeSignup');
    const closeForgot = document.getElementById('closeForgot');

    if (closeLogin) closeLogin.addEventListener('click', () => this.closeModal('loginModal'));
    if (closeSignup) closeSignup.addEventListener('click', () => this.closeModal('signupModal'));
    if (closeForgot) closeForgot.addEventListener('click', () => this.closeModal('forgotModal'));

    ['loginModal', 'signupModal', 'forgotModal'].forEach(id => {
      const modal = document.getElementById(id);
      if (modal) {
        modal.addEventListener('click', (e) => { if (e.target === modal) this.closeModal(id); });
      }
    });
  },

  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) { modal.classList.add('show'); modal.classList.add('active'); }
    document.body.style.overflow = 'hidden';
  },

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) { modal.classList.remove('show'); modal.classList.remove('active'); }
    document.body.style.overflow = '';
    if (typeof window.closeModal === 'function') window.closeModal(modalId);
  },

  async saveAuthUser(user, provider = 'password') {
    const ref = firebase.firestore().collection('users').doc(user.uid);
    const snap = await ref.get();
    const payload = { email: user.email || '', provider, updatedAt: firebase.firestore.FieldValue.serverTimestamp() };
    if (!snap.exists) Object.assign(payload, { role: 'user', createdAt: firebase.firestore.FieldValue.serverTimestamp() });
    await ref.set(payload, { merge: true });
  },

  async handleLogin(e) {
    e.preventDefault();
    const form = e.target;
    const email = form.querySelector('input[type="email"]')?.value.trim();
    const password = form.querySelector('input[type="password"]')?.value;
    if (!email || !password) { this.showToast('Please fill in all fields', 'error'); return; }
    try {
      const result = await firebase.auth().signInWithEmailAndPassword(email, password);
      await this.saveAuthUser(result.user);
      const userData = { uid: result.user.uid, email: result.user.email, displayName: result.user.displayName || result.user.email.split('@')[0], photoURL: result.user.photoURL };
      this.currentUser = userData;
      localStorage.setItem('lovara_user', JSON.stringify(userData));
      this.updateAuthUI(userData);
      this.closeModal('loginModal');
      this.showToast(this.t('welcome') + '!');
      form.reset();
    } catch (error) { this.showToast(error.message, 'error'); }
  },

  async handleSignup(e) {
    e.preventDefault();
    const form = e.target;
    const email = form.querySelector('input[type="email"]')?.value.trim();
    const password = form.querySelector('input[type="password"]')?.value;
    if (!email || !password) { this.showToast('Please fill in all fields', 'error'); return; }
    try {
      const result = await firebase.auth().createUserWithEmailAndPassword(email, password);
      await this.saveAuthUser(result.user);
      const userData = { uid: result.user.uid, email: result.user.email, displayName: result.user.email.split('@')[0], photoURL: result.user.photoURL };
      this.currentUser = userData;
      localStorage.setItem('lovara_user', JSON.stringify(userData));
      this.updateAuthUI(userData);
      this.closeModal('signupModal');
      this.showToast(this.t('toastDefault'));
      form.reset();
      setTimeout(() => window.LovaraOfferPartnerAfterSignup?.(result.user), 350);
    } catch (error) { this.showToast(error.message, 'error'); }
  },

  async handleGoogleAuth(modalId) {
    try {
      const auth = firebase.auth();
      await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
      auth.useDeviceLanguage();
      const provider = new firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      let result;
      try {
        result = await auth.signInWithPopup(provider);
      } catch (firstError) {
        const message = String(firstError?.message || '').toLowerCase();
        if (!message.includes('missing initial state')) throw firstError;
        try {
          Object.keys(sessionStorage).filter(key => /firebase|auth|redirect/i.test(key)).forEach(key => sessionStorage.removeItem(key));
        } catch (_) {}
        result = await auth.signInWithPopup(provider);
      }
      const isNewAccount = Boolean(result.additionalUserInfo?.isNewUser);
      await this.saveAuthUser(result.user, 'google');
      const userData = { uid: result.user.uid, email: result.user.email, displayName: result.user.displayName || result.user.email.split('@')[0], photoURL: result.user.photoURL };
      this.currentUser = userData;
      localStorage.setItem('lovara_user', JSON.stringify(userData));
      this.updateAuthUI(userData);
      this.closeModal(modalId);
      this.showToast(this.t('welcome') + '!');
      if (isNewAccount) setTimeout(() => window.LovaraOfferPartnerAfterSignup?.(result.user), 350);
    } catch (error) { this.showToast(error.message, 'error'); }
  },

  async handleForgot(e) {
    e.preventDefault();
    const input = document.getElementById('forgotEmail');
    const email = input?.value.trim();
    if (!email) { this.showToast('Please enter your email address', 'error'); return; }
    try {
      await firebase.auth().sendPasswordResetEmail(email);
      this.closeModal('forgotModal');
      this.showToast('Reset link sent to your email!');
      if (input) input.value = '';
    } catch (error) { this.showToast(error.message, 'error'); }
  },

  logout() {
    const uid = this.currentUser ? this.currentUser.uid : null;
    if (uid) this._onUserLogout(uid);
    localStorage.removeItem('lovara_user');
    this.currentUser = null;
    this.updateAuthUI(null);
    this.updateCartCount();
    this.updateWishlistCount();
    try {
      if (typeof firebase !== 'undefined' && firebase.auth) {
        firebase.auth().signOut().then(() => this.showToast('Logged out successfully')).catch(() => this.showToast('Logged out successfully'));
      } else { this.showToast('Logged out successfully'); }
    } catch (e) { this.showToast('Logged out successfully'); }
  },

  openLoginModal() { this.openModal('loginModal'); },
  openSignupModal() { this.openModal('signupModal'); },

  setupI18n() {
    if (!document.body.getAttribute('data-category')) return;
    const langBtn = document.getElementById('langBtn');
    const langDropdown = document.getElementById('langDropdown');
    if (langBtn) {
      langBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        langDropdown.classList.toggle('show');
        langDropdown.classList.toggle('active');
      });
    }
    document.querySelectorAll('.lang-option').forEach(btn => {
      btn.addEventListener('click', () => {
        this.setLang(btn.dataset.lang);
        langDropdown.classList.remove('show');
        langDropdown.classList.remove('active');
      });
    });
    document.addEventListener('click', () => {
      if (langDropdown) { langDropdown.classList.remove('show'); langDropdown.classList.remove('active'); }
    });
    this.applyLang(this.currentLang);
  },

  setLang(lang) {
    this.currentLang = lang;
    localStorage.setItem('lovara_lang', lang);
    this.applyLang(lang);
  },

  applyLang(lang) {
    const t = this.translations[lang];
    const html = document.getElementById('htmlRoot');
    const body = document.body;
    const langLabel = document.getElementById('langLabel');
    if (html) { html.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr'); html.setAttribute('lang', lang); }
    if (langLabel) langLabel.textContent = lang === 'ar' ? 'AR' : 'EN';
    document.documentElement.style.visibility = 'visible';
    if (lang === 'ar') { body.classList.add('lang-ar'); body.classList.remove('lang-en'); }
    else { body.classList.add('lang-en'); body.classList.remove('lang-ar'); }
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (t[key]) {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
          if (el.getAttribute('type') !== 'email' && el.getAttribute('type') !== 'password') el.value = t[key];
        } else if (el.tagName === 'OPTION') el.textContent = t[key];
        else el.innerHTML = t[key];
      }
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (t[key]) el.placeholder = t[key];
    });
    const category = document.body.getAttribute('data-category');
    const titleMap = { dresses: 'pageTitleDresses', tops: 'pageTitleTops', pants: 'pageTitlePants', accessories: 'pageTitleAccessories', sets: 'pageTitleSets', lingerie: 'pageTitleLingerie', hijab: 'pageTitleHijab', winter: 'pageTitleWinter' };
    const titleKey = titleMap[category];
    if (titleKey && t[titleKey]) document.title = t[titleKey];
  },

  t(key) { return this.translations[this.currentLang][key] || key; },

  loadCart() {
    let changed = false;
    let raw = [];
    try { raw = JSON.parse(localStorage.getItem('lovara_cart') || '[]') || []; } catch (error) { raw = []; }
    this.cart = raw.filter(Boolean).map(item => {
      const preferredQty = item.qty ?? item.quantity;
      const quantity = Math.max(1, Number(preferredQty) || 1);
      if (Number(item.qty) !== quantity || Number(item.quantity) !== quantity) changed = true;
      return { ...item, qty: quantity, quantity };
    });
    if (changed) this.saveCart();
  },

  setupCart() {
    window.addEventListener('storage', (e) => {
      if (e.key === 'lovara_cart') {
        this.loadCart();
        this.updateCartCount();
        const cartModal = document.getElementById('cartModal');
        if (cartModal && (cartModal.classList.contains('show') || cartModal.classList.contains('active'))) this.renderCart();
      }
      if (e.key === 'lovara_wishlist') {
        this.loadWishlist();
        this.updateWishlistCount();
      }
    });
  },

  addToCart(product, size, color, quantity = 1, pricingUnit = 'piece') {
    const unit = pricingUnit === 'dozen' ? 'dozen' : 'piece';
    const price = unit === 'dozen' ? (parseFloat(product.priceDozen) || parseFloat(product.price) || 0) : (window.LovaraOffers ? window.LovaraOffers.getState(product).price : (parseFloat(product.pricePiece ?? product.price) || 0));
    const selectedQuantity = Math.max(1, Number(quantity) || 1);
    const colorKey = Array.isArray(color) ? JSON.stringify(color) : color;
    const existing = this.cart.find(item => item.id === product.id && !item.storeId && item.size === size && (Array.isArray(item.color) ? JSON.stringify(item.color) : item.color) === colorKey && (item.pricingUnit || 'piece') === unit);
    if (existing) {
      existing.quantity = ((existing.qty ?? existing.quantity) || 1) + selectedQuantity;
      existing.qty = existing.quantity;
      existing.quantityDiscountEnabled = existing.quantityDiscountEnabled === true || selectedQuantity > 1;
    } else {
      this.cart.push({
        id: product.id,
        name: product.name,
        category: product.category || product.categoryName || '',
        subcategory: product.subcategory || product.subCategory || '',
        productType: product.productType || product.type || '',
        price,
        pricePiece: parseFloat(product.pricePiece ?? product.price) || 0,
        priceDozen: parseFloat(product.priceDozen) || 0,
        pricingUnit: unit,
        unitLabel: unit === 'dozen' ? 'Dozen / دستة' : 'Piece / قطعة',
        imageUrl: product.imageUrl || product.image || '',
        image: product.image || product.imageUrl || '',
        images: product.images || [product.imageUrl || product.image || ''],
        description: product.description || '',
        sizes: product.sizes || [],
        colors: product.colors || [],
        size: size,
        color: color,
        quantity: selectedQuantity,
        qty: selectedQuantity,
        quantityDiscountEnabled: selectedQuantity > 1
      });
    }
    this.saveCart();
    this.updateCartCount();
    this.showToast(this.t('addToCart') + ' ✓');
  },

  removeFromCart(index) {
    if (index < 0 || index >= this.cart.length) return;
    this.cart.splice(index, 1);
    this.saveCart();
    this.updateCartCount();
    this.renderCart();
  },

  updateQty(index, delta) {
    if (!this.cart[index]) return;
    const currentQty = (this.cart[index].qty ?? this.cart[index].quantity) || 1;
    const newQty = currentQty + delta;
    if (newQty <= 0) { this.removeFromCart(index); return; }
    this.cart[index].quantity = newQty;
    this.cart[index].qty = newQty;
    this.saveCart();
    this.updateCartCount();
    this.renderCart();
  },

  clearCart() { this.cart = []; this.saveCart(); this.updateCartCount(); this.renderCart(); },
  saveCart() {
    this.cart = this.cart.map(item => { const quantity = Math.max(1, Number(item.qty ?? item.quantity) || 1); return { ...item, qty: quantity, quantity }; });
    localStorage.setItem('lovara_cart', JSON.stringify(this.cart));
    window.LovaraData?.saveCart();
  },

  updateCartCount() {
    const count = this.cart.reduce((sum, item) => sum + ((item.qty ?? item.quantity) || 1), 0);
    const cartCount = document.getElementById('cartCount');
    if (cartCount) cartCount.textContent = count;
  },

  renderCart() {
    const cartItems = document.getElementById('cartItems');
    const cartEmpty = document.getElementById('cartEmpty');
    const cartTotal = document.getElementById('cartTotal');
    const cartFooter = document.querySelector('.cart-modal-footer');
    if (!cartItems) return;
    if (this.cart.length === 0) {
      cartItems.innerHTML = '';
      cartItems.style.display = 'none';
      if (cartEmpty) cartEmpty.style.display = 'flex';
      if (cartTotal) cartTotal.textContent = '0.00';
      if (cartFooter) cartFooter.style.display = 'none';
      return;
    }
    cartItems.style.display = 'block';
    if (cartEmpty) cartEmpty.style.display = 'none';
    if (cartFooter) cartFooter.style.display = 'block';
    const pricing = window.LovaraPricing ? LovaraPricing.getCartPricing(this.cart) : { subtotal: 0, lines: [] };
    let total = pricing.subtotal;
    cartItems.innerHTML = this.cart.map((item, index) => {
      const line = pricing.lines[index] || { unitPrice: parseFloat(item.price) || 0, total: (parseFloat(item.price) || 0) * ((item.qty ?? item.quantity) || 1), discountPerPiece: 0 };
      const price = line.unitPrice;
      const qty = (item.qty ?? item.quantity) || 1;
      const image = item.imageUrl || item.image || 'https://via.placeholder.com/80x100?text=LOVARA';
      const name = item.name || 'Unknown Product';
      const size = item.size;
      const color = item.color;
      const unitHtml = item.pricingUnit ? `<span class="v-label">Unit:</span> <span class="v-val">${item.unitLabel || (item.pricingUnit === 'dozen' ? 'Dozen / دستة' : 'Piece / قطعة')}</span>` : '';
      const variantHtml = (size || color || unitHtml) ? `<p class="cart-item-variant">${size ? '<span class="v-label">Size:</span> <span class="v-val">' + size + '</span>' : ''}${size && color ? '<span class="v-sep">|</span>' : ''}${color ? '<span class="v-label">Color:</span> <span class="v-val">' + color + '</span>' : ''}${(size || color) && unitHtml ? '<span class="v-sep">|</span>' : ''}${unitHtml}</p>` : '';
      return `<div class="cart-item" data-cart-index="${index}"><button type="button" class="cart-preview-trigger" onclick="CategoryApp.previewCart(${index})" aria-label="Preview ${name}"><img src="${image}" alt="${name}" class="cart-item-img" onerror="this.src='https://via.placeholder.com/80x100?text=LOVARA'"><span class="cart-item-name">${name}</span></button><div class="cart-item-info">${variantHtml}<p class="cart-item-price">EGP ${price.toFixed(2)}${line.discountPerPiece ? ` <small>(خصم ${line.discountPerPiece})</small>` : ''}</p><div class="cart-item-qty"><button class="qty-btn" data-action="minus" data-index="${index}" type="button">-</button><span>${qty}</span><button class="qty-btn" data-action="plus" data-index="${index}" type="button">+</button></div><button class="cart-item-buy" data-action="buy" data-index="${index}" type="button"><i class="fas fa-bolt"></i> ${this.t('buyNow')}</button></div><button class="cart-item-remove" data-action="remove" data-index="${index}" type="button"><i class="fas fa-trash"></i></button></div>`;
    }).join('');
    if (cartTotal) cartTotal.textContent = total.toFixed(2);
  },

  previewCart(index) {
    const item = this.cart[index];
    if (!item) return;
    const product = this.products.find(p => p.id === item.id) || item;
    if (!this.products.some(p => p.id === product.id)) this.products.push(product);
    this.closeCartModal();
    this.openProductDetail(product.id);
  },

  openCartModal() {
    this.closeWishlistModal(true);
    this.renderCart();
    const modal = document.getElementById('cartModal');
    const overlay = document.getElementById('cartOverlay');
    if (modal) { modal.classList.add('show'); modal.classList.add('active'); }
    if (overlay) { overlay.classList.add('show'); overlay.classList.add('active'); }
    this.pushOverlayHistory('cart');
    document.body.style.overflow = 'hidden';
  },

  closeCartModal(fromPopstate = false, closeWithoutBack = false) {
    const modal = document.getElementById('cartModal');
    const overlay = document.getElementById('cartOverlay');
    if (modal) { modal.classList.remove('show'); modal.classList.remove('active'); }
    if (overlay) { overlay.classList.remove('show'); overlay.classList.remove('active'); }
    document.body.style.overflow = '';
    if (closeWithoutBack && history.state?.lovaraOverlay === 'cart') history.replaceState({}, '', window.location.href);
    else if (!fromPopstate && history.state?.lovaraOverlay === 'cart') history.back();
  },

  buyNowFromCart(index) {
    const item = this.cart[index];
    if (!item) return;
    this.closeCartModal();
    const product = this.products.find(p => p.id === item.id) || item;
    if (this.products.some(p => p.id === item.id)) this.openProductDetail(item.id);
    else this.openProductDetail(product.id);
  },
  checkout() {
    if (this.cart.length === 0) {
      this.showToast(this.currentLang === 'ar' ? 'السلة فارغة!' : 'Your cart is empty!');
      return;
    }
    this.openCartCheckoutPreview();
  },

  cartLineKey(item) {
    const color = Array.isArray(item?.color) ? JSON.stringify(item.color) : (item?.color || '');
    return [item?.id || '', item?.size || '', color, item?.pricingUnit || 'piece'].join('::');
  },

  openCartCheckoutPreview() {
    const existing = document.getElementById('cartCheckoutPreview');
    if (existing) existing.remove();
    this.checkoutPreviewItems = this.cart.map(item => JSON.parse(JSON.stringify(item)));
    const modal = document.createElement('div');
    modal.id = 'cartCheckoutPreview';
    modal.dir = this.currentLang === 'ar' ? 'rtl' : 'ltr';
    modal.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(20,18,16,.68);display:flex;align-items:center;justify-content:center;padding:18px;';
    modal.innerHTML = `<div role="dialog" aria-modal="true" style="background:#fff;width:min(760px,100%);max-height:90vh;overflow:auto;border-radius:18px;box-shadow:0 24px 80px rgba(0,0,0,.28);font-family:inherit;"><div style="display:flex;align-items:center;justify-content:space-between;padding:20px 24px;border-bottom:1px solid #eee;position:sticky;top:0;background:#fff;z-index:1;"><h2 style="margin:0;font-size:22px;color:#292522;">${this.currentLang === 'ar' ? 'معاينة الطلب' : 'Order preview'}</h2><button type="button" data-preview-close aria-label="Close" style="border:0;background:#f6f2ee;border-radius:50%;width:34px;height:34px;font-size:20px;cursor:pointer;">×</button></div><div data-preview-items style="padding:8px 24px 0;"></div><div style="padding:18px 24px 22px;border-top:1px solid #eee;position:sticky;bottom:0;background:#fff;"><div style="display:flex;justify-content:space-between;font-weight:700;font-size:18px;margin-bottom:14px;"><span>${this.currentLang === 'ar' ? 'الإجمالي' : 'Total'}</span><span data-preview-total>EGP 0.00</span></div><div style="display:flex;gap:10px;"><button type="button" data-preview-back style="flex:1;padding:13px;border:1px solid #d8c4aa;background:#fff;color:#765b3d;border-radius:8px;cursor:pointer;">${this.currentLang === 'ar' ? 'العودة للسلة' : 'Back to cart'}</button><button type="button" data-preview-continue style="flex:1;padding:13px;border:0;background:#c9a87c;color:#fff;border-radius:8px;cursor:pointer;font-weight:700;">${this.currentLang === 'ar' ? 'متابعة لإتمام الشراء' : 'Continue to checkout'}</button></div></div></div>`;
    document.body.appendChild(modal);
    const render = () => {
      const itemsEl = modal.querySelector('[data-preview-items]');
      const totalEl = modal.querySelector('[data-preview-total]');
      let total = 0;
      itemsEl.innerHTML = this.checkoutPreviewItems.map((item, index) => {
        const qty = Math.max(1, Number(item.qty ?? item.quantity) || 1);
        const price = Number(item.price) || 0;
        total += price * qty;
        const image = item.imageUrl || item.image || 'https://via.placeholder.com/72x90?text=LOVARA';
        const sizes = Array.isArray(item.sizes) && item.sizes.length ? `<label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#777;">${this.currentLang === 'ar' ? 'المقاس' : 'Size'}<select data-preview-size="${index}" style="padding:7px;border:1px solid #ddd;border-radius:6px;">${item.sizes.map(s => `<option value="${s}" ${String(s) === String(item.size) ? 'selected' : ''}>${s}</option>`).join('')}</select></label>` : '';
        const colors = Array.isArray(item.colors) && item.colors.length ? `<label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#777;">${this.currentLang === 'ar' ? 'اللون' : 'Color'}<select data-preview-color="${index}" style="padding:7px;border:1px solid #ddd;border-radius:6px;">${item.colors.map(c => `<option value="${c}" ${String(c) === String(item.color) ? 'selected' : ''}>${c}</option>`).join('')}</select></label>` : '';
        return `<div style="display:grid;grid-template-columns:72px 1fr auto;gap:14px;align-items:start;padding:16px 0;border-bottom:1px solid #f0ece8;"><img src="${image}" alt="${item.name || ''}" style="width:72px;height:88px;object-fit:cover;border-radius:8px;background:#f5f2ef;" onerror="this.src='https://via.placeholder.com/72x90?text=LOVARA'"><div><strong style="display:block;margin-bottom:8px;color:#292522;">${item.name || 'Product'}</strong><div style="display:flex;gap:8px;flex-wrap:wrap;">${sizes}${colors}</div><div style="display:flex;align-items:center;gap:8px;margin-top:10px;"><button type="button" data-preview-qty="${index}" data-delta="-1" style="width:28px;height:28px;border:1px solid #ddd;background:#fff;border-radius:5px;cursor:pointer;">−</button><span style="min-width:20px;text-align:center;">${qty}</span><button type="button" data-preview-qty="${index}" data-delta="1" style="width:28px;height:28px;border:1px solid #ddd;background:#fff;border-radius:5px;cursor:pointer;">+</button></div></div><div style="text-align:${this.currentLang === 'ar' ? 'left' : 'right'};white-space:nowrap;"><strong style="display:block;color:#a48764;">EGP ${(price * qty).toFixed(2)}</strong><button type="button" data-preview-remove="${index}" style="border:0;background:none;color:#a15d54;margin-top:16px;cursor:pointer;text-decoration:underline;">${this.currentLang === 'ar' ? 'حذف من المعاينة' : 'Remove from preview'}</button></div></div>`;
      }).join('') || `<p style="text-align:center;color:#777;padding:36px 10px;">${this.currentLang === 'ar' ? 'لم تختاري أي منتج للشراء.' : 'No products selected.'}</p>`;
      totalEl.textContent = `EGP ${total.toFixed(2)}`;
      modal.querySelector('[data-preview-continue]').disabled = this.checkoutPreviewItems.length === 0;
      modal.querySelector('[data-preview-continue]').style.opacity = this.checkoutPreviewItems.length ? '1' : '.5';
    };
    render();
    modal.addEventListener('click', event => {
      if (event.target === modal || event.target.closest('[data-preview-close]') || event.target.closest('[data-preview-back]')) { modal.remove(); return; }
      const qty = event.target.closest('[data-preview-qty]');
      if (qty) { const index = Number(qty.dataset.previewQty); const item = this.checkoutPreviewItems[index]; item.qty = Math.max(1, (Number(item.qty ?? item.quantity) || 1) + Number(qty.dataset.delta)); item.quantity = item.qty; render(); return; }
      const remove = event.target.closest('[data-preview-remove]');
      if (remove) { this.checkoutPreviewItems.splice(Number(remove.dataset.previewRemove), 1); render(); return; }
      const select = event.target.closest('select[data-preview-size], select[data-preview-color]');
      if (select) { const index = Number(select.dataset.previewSize ?? select.dataset.previewColor); if (select.dataset.previewSize !== undefined) this.checkoutPreviewItems[index].size = select.value; else this.checkoutPreviewItems[index].color = select.value; }
      if (event.target.closest('[data-preview-continue]')) {
        if (!this.checkoutPreviewItems.length) return;
        // This is a cart checkout, not a direct purchase. Clear any stale
        // direct-buy payload so checkout cannot restore the wrong product.
        localStorage.removeItem('lovara_direct_buy');
        localStorage.setItem('lovara_checkout_selection', JSON.stringify(this.checkoutPreviewItems));
        modal.remove();
        window.location.href = '/checkout.html';
      }
    });
  },

  setupWishlist() { this.cleanupWishlist(); },

  cleanupWishlist() {
    const originalLength = this.wishlist.length;
    this.wishlist = this.wishlist.filter(item => item && item.id && item.name && item.price !== undefined && item.price !== null);
    this.wishlist.forEach(item => { item.price = parseFloat(item.price) || 0; });
    if (this.wishlist.length !== originalLength) { this.saveWishlist(); this.updateWishlistCount(); }
  },

  toggleWishlist(product) {
    if (!product || !product.id) return;
    const index = this.wishlist.findIndex(item => item.id === product.id);
    if (index > -1) { this.wishlist.splice(index, 1); this.showToast('Removed from wishlist'); }
    else { this.wishlist.push({ id: product.id, name: product.name || 'Unknown Product', price: parseFloat(product.price) || 0, imageUrl: product.imageUrl || product.image || '', image: product.image || product.imageUrl || '', size: product.size || null, color: product.color || null }); this.showToast('Added to wishlist ♥'); }
    this.saveWishlist();
    this.updateWishlistCount();
  },

  isInWishlist(productId) { return this.wishlist.some(item => item && item.id === productId); },
  removeFromWishlist(index) { this.wishlist.splice(index, 1); this.saveWishlist(); this.updateWishlistCount(); this.renderWishlist(); },
  previewWishlist(index) {
    const item = this.wishlist[index];
    if (!item) return;
    const product = this.products.find(p => p.id === item.id) || item;
    if (!this.products.some(p => p.id === product.id)) this.products.push(product);
    this.closeWishlistModal();
    this.openProductDetail(product.id);
  },
  moveToCart(index) { const item = this.wishlist[index]; this.addToCart(item, item.size, item.color); this.removeFromWishlist(index); },
  buyNowFromWishlist(index) {
    const item = this.wishlist[index];
    if (!item) return;
    this.closeWishlistModal();
    const product = this.products.find(p => p.id === item.id) || item;
    if (this.products.some(p => p.id === item.id)) this.openProductDetail(item.id);
    else this.openBuyNowModal(product, true);
  },
  saveWishlist() {
    localStorage.setItem('lovara_wishlist', JSON.stringify(this.wishlist));
    window.LovaraData?.saveWishlist();
  },

  updateWishlistCount() {
    const count = this.wishlist.length;
    const wishlistCount = document.getElementById('wishlistCount');
    if (wishlistCount) { wishlistCount.textContent = count; wishlistCount.style.display = count > 0 ? 'flex' : 'none'; }
  },

  renderWishlist() {
    const wishlistItems = document.getElementById('wishlistItems');
    const wishlistEmpty = document.getElementById('wishlistEmpty');
    if (!wishlistItems) return;
    this.wishlist = JSON.parse(localStorage.getItem('lovara_wishlist') || '[]') || [];
    if (this.wishlist.length === 0) { wishlistItems.innerHTML = ''; if (wishlistEmpty) wishlistEmpty.style.display = 'flex'; return; }
    if (wishlistEmpty) wishlistEmpty.style.display = 'none';
    wishlistItems.innerHTML = this.wishlist.map((item, index) => {
      const price = parseFloat(item.price) || 0;
      const image = item.imageUrl || item.image || 'https://via.placeholder.com/80x100?text=LOVARA';
      const name = item.name || 'Unknown Product';
      const size = item.size;
      const color = item.color;
      const variantHtml = (size || color) ? `<p class="wishlist-item-variant">${size ? 'Size: ' + size : ''}${size && color ? ' · ' : ''}${color ? 'Color: ' + color : ''}</p>` : '';
      return `<div class="wishlist-item"><button type="button" class="wishlist-preview-trigger" onclick="CategoryApp.previewWishlist(${index})" aria-label="Preview ${name}"><img src="${image}" alt="${name}" class="wishlist-item-img" onerror="this.src='https://via.placeholder.com/80x100?text=LOVARA'"><span class="wishlist-item-name">${name}</span></button><div class="wishlist-item-info">${variantHtml}<p class="wishlist-item-price">EGP ${price.toFixed(2)}</p><div class="wishlist-item-actions"><button class="wishlist-add-cart" onclick="CategoryApp.moveToCart(${index})"><i class="fas fa-shopping-bag"></i> ${this.t('addToCart')}</button><button class="wishlist-buy-now" onclick="CategoryApp.buyNowFromWishlist(${index})"><i class="fas fa-bolt"></i> ${this.t('buyNow')}</button></div></div><button class="wishlist-item-remove" onclick="CategoryApp.removeFromWishlist(${index})"><i class="fas fa-trash"></i></button></div>`;
    }).join('');
  },

  openWishlistModal() {
    this.cleanupWishlist();
    this.renderWishlist();
    const modal = document.getElementById('wishlistModal');
    const overlay = document.getElementById('wishlistOverlay');
    if (modal) { modal.classList.add('show'); modal.classList.add('active'); }
    if (overlay) { overlay.classList.add('show'); overlay.classList.add('active'); }
    document.body.style.overflow = 'hidden';
  },

  closeWishlistModal() {
    const modal = document.getElementById('wishlistModal');
    const overlay = document.getElementById('wishlistOverlay');
    if (modal) { modal.classList.remove('show'); modal.classList.remove('active'); }
    if (overlay) { overlay.classList.remove('show'); overlay.classList.remove('active'); }
    document.body.style.overflow = '';
  },

  async loadProducts() {
    const grid = document.getElementById('productsGrid');
    const loading = document.getElementById('productsLoading');
    const emptyState = document.getElementById('emptyState');
    const category = document.body.getAttribute('data-category');
    if (!grid) return;
    const existingCards = grid.querySelectorAll('.product-card');
    if (existingCards.length > 0) {
      this.collectProductsFromDOM();
      this.refreshProductFilterOptions();
      this.setupProductPagination();
      if (loading) loading.style.display = 'none';
      if (emptyState) emptyState.style.display = 'none';
      this.openSharedProductFromUrl();
      return;
    }
    if (loading) loading.style.display = 'flex';
    if (emptyState) emptyState.style.display = 'none';
    try {
      if (typeof firebase !== 'undefined' && firebase.firestore) {
        const db = firebase.firestore();
        let query = category ? db.collection('products').where('category', '==', category) : db.collection('products');
        // Load a bounded catalog page so the first visible products are not
        // blocked by downloading an unnecessarily large collection snapshot.
        query = query.limit(40);
        const snapshot = await query.get();
        const catalogRules = window.LovaraCatalogRules;
        this.products = snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .filter(product => product.showOnCategory !== false)
          .filter(product => catalogRules
            ? catalogRules.isVisibleOnStorefront(product)
            : !['sets', 'sweatshirt', 'sweatshirts', 'lingerie', 'underwear', 'pajamas', 'pyjamas', 'hijab'].includes(String(product.category || '').trim().toLowerCase()));
      } else { this.products = []; }
      this.refreshProductFilterOptions();
      this.setupProductPagination();
      if (loading) loading.style.display = 'none';
      if (this.products.length === 0) { if (emptyState) emptyState.style.display = 'flex'; }
      else { if (emptyState) emptyState.style.display = 'none'; this.renderProductPage(); this.openSharedProductFromUrl(); }
    } catch (error) {
      console.error('Error loading products:', error);
      if (loading) loading.style.display = 'none';
      if (emptyState) emptyState.style.display = 'flex';
    }
  },

  getProductVariants(product, type) {
    if (!product) return [];
    const keys = type === 'sizes' ? ['sizes', 'availableSizes', 'sizeOptions', 'size'] : ['colors', 'availableColors', 'colorOptions', 'color'];
    const raw = keys.map(key => product[key]).find(value => Array.isArray(value) ? value.length : String(value || '').trim());
    if (Array.isArray(raw)) return [...new Set(raw.map(value => String(value).trim()).filter(Boolean))];
    if (typeof raw === 'string') return [...new Set(raw.split(/[,،|]/).map(value => value.trim()).filter(Boolean))];
    return [];
  },

  openSharedProductFromUrl() {
    const productId = new URLSearchParams(window.location.search).get('product');
    if (!productId || !this.products.some(product => product.id === productId)) return;
    setTimeout(() => this.openProductDetail(productId), 250);
  },

  collectProductsFromDOM() {
    const grid = document.getElementById('productsGrid');
    if (!grid) return;
    const cards = grid.querySelectorAll('.product-card');
    this.products = Array.from(cards).map(card => {
      const id = card.getAttribute('data-product-id');
      const nameEl = card.querySelector('.product-name, .product-title, h3, h4');
      const priceEl = card.querySelector('.product-price');
      const imgEl = card.querySelector('.product-img, img');
      const badgeEl = card.querySelector('.product-badge');
      let price = 0;
      if (priceEl) { const text = priceEl.textContent.replace(/[^0-9.]/g, ''); price = parseFloat(text) || 0; }
      return { id: id, name: nameEl ? nameEl.textContent.trim() : 'Unknown', price: price, imageUrl: imgEl ? imgEl.src : '', image: imgEl ? imgEl.src : '', badge: badgeEl ? badgeEl.textContent.trim() : '' };
    }).filter(p => p.id);
  },

  // ==================== SUBCATEGORY FILTER ====================
  filterBySubcategory(subcat) {
    this.activeSubcategory = subcat;
    this.currentProductPage = 0;
    document.querySelectorAll('.subcat-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.subcat === subcat);
    });
    this.applyProductFilters();
  },

  setupProductFilters() {
    const grid = document.getElementById('productsGrid');
    if (!grid || document.getElementById('productFilters')) return;
    const category = document.body.getAttribute('data-category');
    // The homepage has its own product carousel and must not show category filters.
    if (!category) return;
    if (['winter', 'tops', 'suits', 'sets', 'pajamas', 'lingerie'].includes(category) && !document.getElementById('categorySubcategoryTabs')) {
      const tabs = document.createElement('div');
      tabs.id = 'categorySubcategoryTabs';
      tabs.className = 'subcategory-tabs';
      const labelsByCategory = {
        winter: [['all', this.currentLang === 'ar' ? 'الكل' : 'All'], ['jackets', this.translations[this.currentLang].subcatJackets], ['hoodies', this.translations[this.currentLang].subcatHoodies]],
        tops: [['all', this.translations[this.currentLang].subcatAll], ['half-sleeve', this.translations[this.currentLang].subcatHalfSleeve], ['sleeveless', this.translations[this.currentLang].subcatSleeveless], ['long-sleeve', this.translations[this.currentLang].subcatLongSleeve]],
        suits: [['all', this.translations[this.currentLang].subcatAll], ['half-sleeve', this.translations[this.currentLang].subcatHalfSleeve], ['sleeveless', this.translations[this.currentLang].subcatSleeveless], ['long-sleeve', this.translations[this.currentLang].subcatLongSleeve]],
        sets: [['all', this.translations[this.currentLang].subcatAll], ['half-sleeve', this.translations[this.currentLang].subcatHalfSleeve], ['long-sleeve', this.translations[this.currentLang].subcatLongSleeve]],
        pajamas: [['all', this.translations[this.currentLang].subcatAll]],
        lingerie: [['all', this.translations[this.currentLang].subcatAll], ['bras', this.translations[this.currentLang].subcatBras], ['panties', this.translations[this.currentLang].subcatPanties], ['hot-shorts', this.translations[this.currentLang].subcatHotShorts], ['nightgowns', this.translations[this.currentLang].subcatNightgowns]]
      };
      const labels = labelsByCategory[category] || [['all', this.currentLang === 'ar' ? 'الكل' : 'All']];
      tabs.innerHTML = labels.map(([value, label]) => `<button type="button" class="subcat-tab${value === this.activeSubcategory ? ' active' : ''}" data-subcat="${value}">${label}</button>`).join('');
      tabs.addEventListener('click', event => {
        const tab = event.target.closest('.subcat-tab');
        if (tab) this.filterBySubcategory(tab.dataset.subcat);
      });
      grid.parentNode.insertBefore(tabs, grid);
    }
  },

  refreshProductFilterOptions() {
    const select = document.getElementById('filterSize');
    if (!select) return;
    const current = select.value;
    const sizes = [...new Set(this.products.flatMap(product => Array.isArray(product.sizes) ? product.sizes : []))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    select.innerHTML = `<option value="">${this.currentLang === 'ar' ? 'كل المقاسات' : 'All sizes'}</option>` + sizes.map(size => `<option value="${size}">${size}</option>`).join('');
    if (sizes.includes(current)) select.value = current;
  },

  applyProductFilters() {
    this.currentProductPage = 0;
    this.renderProductPage();
  },

  getFilteredProducts() {
    const min = parseFloat(document.getElementById('filterMinPrice')?.value);
    const max = parseFloat(document.getElementById('filterMaxPrice')?.value);
    const size = document.getElementById('filterSize')?.value || '';
    const pageCategory = document.body.getAttribute('data-category');
    return this.products.filter(product => {
      const price = window.LovaraOffers ? window.LovaraOffers.getState(product).price : (parseFloat(product?.price) || 0);
      const subcategory = String(product?.subcategory || '').trim().toLowerCase();
      const hiddenWinterSubcategory = pageCategory === 'winter' && ['sweaters', 'knitwear'].includes(subcategory);
      const matchesSubcategory = !hiddenWinterSubcategory && (this.activeSubcategory === 'all' || product.subcategory === this.activeSubcategory);
      const matchesPrice = (!Number.isFinite(min) || price >= min) && (!Number.isFinite(max) || price <= max);
      const matchesSize = !size || (Array.isArray(product?.sizes) && product.sizes.includes(size));
      return matchesSubcategory && matchesPrice && matchesSize;
    });
  },

  setupProductPagination() {
    if (document.getElementById('productPagination')) return;
    const grid = document.getElementById('productsGrid');
    if (!grid) return;
    const stage = document.createElement('div');
    stage.className = 'product-stage';
    grid.parentNode.insertBefore(stage, grid);
    stage.appendChild(grid);
    const controls = document.createElement('div');
    controls.id = 'productPagination';
    controls.className = 'product-pagination';
    controls.innerHTML = `<button type="button" id="productsPrev" aria-label="Previous products"><i class="fas fa-chevron-left"></i></button><span id="productsPageLabel"></span><button type="button" id="productsNext" aria-label="Next products"><i class="fas fa-chevron-right"></i></button>`;
    stage.appendChild(controls);
    document.getElementById('productsPrev').addEventListener('click', () => { if (this.currentProductPage > 0) { this.currentProductPage--; this.renderProductPage(); } });
    document.getElementById('productsNext').addEventListener('click', () => { this.currentProductPage++; this.renderProductPage(); });
  },

  renderProductPage() {
    const grid = document.getElementById('productsGrid');
    const emptyState = document.getElementById('emptyState');
    if (!grid) return;
    const filtered = this.getFilteredProducts();
    const totalPages = Math.max(1, Math.ceil(filtered.length / this.productsPerPage));
    this.currentProductPage = Math.min(this.currentProductPage, totalPages - 1);
    const start = this.currentProductPage * this.productsPerPage;
    grid.querySelectorAll('.product-card').forEach(card => card.remove());
    filtered.slice(start, start + this.productsPerPage).forEach(product => grid.appendChild(this.createProductCard(product)));
    if (emptyState) emptyState.style.display = filtered.length === 0 ? 'flex' : 'none';
    const prev = document.getElementById('productsPrev');
    const next = document.getElementById('productsNext');
    const label = document.getElementById('productsPageLabel');
    if (prev) prev.disabled = this.currentProductPage === 0;
    if (next) next.disabled = this.currentProductPage >= totalPages - 1;
    if (label) label.textContent = `${this.currentProductPage + 1} / ${totalPages}`;
    if (window.LovaraOffers) window.LovaraOffers.startCountdowns(() => this.renderProductPage());
  },

  setupProductCardDelegation() {
    document.addEventListener('click', (e) => {
      const card = e.target.closest('.product-card');
      if (!card) return;
      const productId = card.getAttribute('data-product-id');
      if (!productId) return;
      let product = this.products.find(p => p.id === productId);
      if (!product && window.carouselState && window.carouselState.products) product = window.carouselState.products.find(p => p.id === productId);
      if (!product) {
        const cardEl = document.querySelector(`[data-product-id="${productId}"]`);
        if (cardEl) {
          const nameEl = cardEl.querySelector('.product-name, .product-title, h3, h4');
          const priceEl = cardEl.querySelector('.product-price');
          const imgEl = cardEl.querySelector('.product-img, img');
          let price = 0;
          if (priceEl) { const m = priceEl.textContent.match(/[0-9]+(?:\.[0-9]+)?/); if (m) price = parseFloat(m[0]) || 0; }
          product = { id: productId, name: nameEl ? nameEl.textContent.trim() : 'Unknown', price: price, imageUrl: imgEl ? imgEl.getAttribute('src') || imgEl.src : '', image: imgEl ? imgEl.getAttribute('src') || imgEl.src : '' };
        }
      }
      if (!product) return;
      if (e.target.closest('.add-to-cart, .btn-add-cart')) { e.preventDefault(); e.stopPropagation(); if (product.badge === 'Coming Soon' || product.comingSoon === true) { this.showToast(this.currentLang === 'ar' ? 'هذا المنتج سيتوفر قريباً!' : 'This product is coming soon!'); return; } if ((product.sizes && product.sizes.length > 0) || (product.colors && product.colors.length > 0)) this.openBuyNowModal(product, false); else this.addToCart(product, null, null); return; }
      if (e.target.closest('.btn-buy-now')) { e.preventDefault(); e.stopPropagation(); if (product.badge === 'Coming Soon' || product.comingSoon === true) { this.showToast(this.currentLang === 'ar' ? 'هذا المنتج سيتوفر قريباً!' : 'This product is coming soon!'); return; } this.openBuyNowModal(product, true); return; }
      if (e.target.closest('.product-wishlist, .wishlist-btn')) { e.preventDefault(); e.stopPropagation(); this.toggleWishlist(product); const btn = card.querySelector('.product-wishlist, .wishlist-btn'); if (btn) btn.classList.toggle('active'); return; }
      if (e.target.closest('.btn-share, .share-btn')) { e.preventDefault(); e.stopPropagation(); this.shareProduct(productId); return; }
    });
  },

  createProductCard(product) {
    const card = document.createElement('div');
    card.className = 'product-card';
    card.setAttribute('data-category', product.category || '');
    card.setAttribute('data-subcategory', product.subcategory || '');
    card.setAttribute('data-product-id', product.id || '');
    const badgeText = this.badgeTranslations[this.currentLang]?.[product.badge] || product.badge;
    const badgeHtml = product.badge ? `<div class="product-badge">${badgeText}</div>` : '';
    const offer = window.LovaraOffers ? window.LovaraOffers.getState(product) : { active: false, price: parseFloat(product.price) || 0, originalPrice: parseFloat(product.price) || 0, endsAt: 0 };
    const oldPriceValue = offer.active ? offer.originalPrice : (parseFloat(product.oldPrice) || 0);
    const oldPriceHtml = oldPriceValue > offer.price ? `<span class="old-price">EGP ${oldPriceValue.toFixed(2)}</span>` : '';
    const offerHtml = offer.active ? `<div class="offer-countdown" data-offer-countdown="${offer.endsAt}" data-offer-label="${this.currentLang === 'ar' ? 'العرض ينتهي خلال' : 'Offer ends in'}" data-expired-label="${this.currentLang === 'ar' ? 'انتهى العرض' : 'Offer ended'}"></div>` : '';
    const productSizes = this.getProductVariants(product, 'sizes');
    const productColors = this.getProductVariants(product, 'colors');
    const sizesHtml = productSizes.map(s => `<span class="product-size-tag">${s}</span>`).join('');
    const colorsHtml = productColors.map(c => `<span class="product-color-tag" style="background:${c};color:#fff;text-shadow:0 1px 2px rgba(0,0,0,0.3)">${c}</span>`).join('');
    const isWished = this.isInWishlist(product.id);
    const cardImage = optimizeImageKitUrl(product.imageUrl || 'https://via.placeholder.com/300x400?text=LOVARA', 600);
    card.innerHTML = `<div class="product-img-wrap" onclick="CategoryApp.openProductDetail('${product.id}')" style="cursor:pointer;"><img src="${cardImage}" alt="${product.name}" class="product-img" loading="lazy" decoding="async" fetchpriority="low" onerror="this.src='https://via.placeholder.com/300x400?text=LOVARA'">${badgeHtml}<button class="product-wishlist ${isWished ? 'active' : ''}" aria-label="Add to wishlist" onclick="event.stopPropagation(); CategoryApp.handleWishlistClick('${product.id}')"><i class="fas fa-heart"></i></button></div><div class="product-info"><h4 class="product-name">${product.name}</h4><p class="product-price">EGP ${offer.price.toFixed(2)} ${oldPriceHtml}</p>${offerHtml}${sizesHtml ? `<div class="product-sizes"><span class="product-meta-label">${this.t('size')}:</span>${sizesHtml}</div>` : ''}${colorsHtml ? `<div class="product-colors"><span class="product-meta-label">${this.t('color')}:</span>${colorsHtml}</div>` : ''}${product.badge === 'Coming Soon' || product.comingSoon === true ? `<div class="product-actions coming-soon-actions"><span class="coming-soon-label" style="flex:1;text-align:center;padding:10px 14px;background:#f5f5f5;border-radius:8px;color:#888;font-size:13px;font-weight:500;"><i class="fas fa-clock" style="margin-right:6px;"></i>${this.badgeTranslations[this.currentLang]?.['Coming Soon'] || 'Coming Soon'}</span><button class="btn-share" onclick="CategoryApp.shareProduct('${product.id}')" aria-label="Share" style="width:40px;height:40px;border-radius:8px;border:1px solid #e8e4e0;background:#fff;color:#666;cursor:pointer;"><i class="fas fa-share-nodes"></i></button></div>` : `<div class="product-actions"><button class="add-to-cart" onclick="CategoryApp.handleAddToCart('${product.id}')"><i class="fas fa-bag-shopping"></i> ${this.t('addToCart')}</button><button class="btn-buy-now homepage-preview-buy" type="button" onclick="CategoryApp.handleBuyNow('${product.id}')"><i class="fas fa-eye"></i> ${this.t('buyNow')}</button><button class="btn-share" onclick="CategoryApp.shareProduct('${product.id}')" aria-label="Share"><i class="fas fa-share-nodes"></i></button></div>`}</div>`;
    card.addEventListener('click', event => {
      if (event.target.closest('button, a, input, select, textarea')) return;
      this.openProductDetail(product.id);
    });
    return card;
  },

  handleWishlistClick(productId) {
    let product = this.products.find(p => p.id === productId);
    if (!product && window.carouselState && window.carouselState.products) product = window.carouselState.products.find(p => p.id === productId);
    if (product) this.toggleWishlist(product);
    const btn = document.querySelector(`[data-product-id="${productId}"] .product-wishlist`);
    if (btn) btn.classList.toggle('active');
  },

  handleAddToCart(productId) {
    let product = this.products.find(p => p.id === productId);
    if (!product && window.carouselState && window.carouselState.products) product = window.carouselState.products.find(p => p.id === productId);
    if (!product) return;
    if (product.badge === 'Coming Soon' || product.comingSoon === true) {
      this.showToast(this.currentLang === 'ar' ? 'هذا المنتج سيتوفر قريباً!' : 'This product is coming soon!');
      return;
    }
    // The card action is a real add action (not a silent redirect to a preview).
    // The product preview remains available through Buy Now and the product image.
    const defaultSize = this.getProductVariants(product, 'sizes')[0] || null;
    const defaultColor = this.getProductVariants(product, 'colors')[0] || null;
    this.addToCart(product, defaultSize, defaultColor, 1);
  },

  handleBuyNow(productId) {
    let product = this.products.find(p => p.id === productId);
    if (!product && window.carouselState && window.carouselState.products) product = window.carouselState.products.find(p => p.id === productId);
    if (!product) return;
    if (product.badge === 'Coming Soon' || product.comingSoon === true) {
      this.showToast(this.currentLang === 'ar' ? 'هذا المنتج سيتوفر قريباً!' : 'This product is coming soon!');
      return;
    }
    this.openProductDetail(product.id);
  },

  openProductDetail(productId) {
    const product = this.products.find(item => item.id === productId);
    if (!product) return;
    const existingModal = document.getElementById('categoryProductModal');
    if (existingModal) existingModal.remove();
    this.closeCartModal(true);
    this.closeWishlistModal(true);
    document.body.style.overflow = '';
    if (!history.state?.lovaraProductPreview) {
      history.pushState({ lovaraProductPreview: true }, '', window.location.href);
    }
    this.previewProduct = product;
    this.previewImages = [...new Set([product.imageUrl, ...(Array.isArray(product.images) ? product.images : [])].filter(Boolean))];
    this.previewImageIndex = 0;
    const modal = document.createElement('div');
    modal.id = 'categoryProductModal';
    modal.className = 'category-product-modal';
    const sizes = this.getProductVariants(product, 'sizes');
    const colors = this.getProductVariants(product, 'colors');
    const hasUnitPricing = ['bras', 'panties'].includes(String(product.subcategory || '').toLowerCase()) && Number(product.priceDozen) > 0;
    const unitOptions = hasUnitPricing ? `<div class="category-preview-section unit-pricing-section"><h4>اختاري طريقة الشراء</h4><div class="category-preview-options category-preview-units"><button type="button" class="category-preview-option selected" data-unit="piece">قطعة <small>EGP ${(parseFloat(product.pricePiece ?? product.price) || 0).toFixed(2)}</small></button><button type="button" class="category-preview-option" data-unit="dozen">دستة <small>EGP ${(parseFloat(product.priceDozen) || 0).toFixed(2)}</small></button></div></div>` : '';
    modal.innerHTML = `<div class="category-product-overlay"></div><div class="category-product-dialog" role="dialog" aria-modal="true"><button type="button" class="category-product-close" aria-label="Close"><i class="fas fa-times"></i></button><div class="category-product-gallery"><img class="category-preview-image" alt=""><button type="button" class="category-preview-prev"><i class="fas fa-chevron-left"></i></button><button type="button" class="category-preview-next"><i class="fas fa-chevron-right"></i></button><span class="category-preview-counter"></span></div><div class="category-product-details"><span class="category-preview-badge"></span><h2></h2><div class="category-preview-prices"><span class="category-preview-price"></span><del class="category-preview-old"></del></div><div class="category-preview-description"></div>${unitOptions}${sizes.length ? `<div class="category-preview-section"><h4>${this.t('selectSize')}</h4><div class="category-preview-options category-preview-sizes">${sizes.map((size, index) => `<button type="button" class="category-preview-option${index === 0 ? ' selected' : ''}" data-size="${size}">${size}</button>`).join('')}</div></div>` : ''}${colors.length ? `<div class="category-preview-section category-preview-color-selection"></div>` : ''}<div class="category-preview-actions"><div class="category-preview-qty"><button type="button" data-qty="-1">−</button><span>1</span><button type="button" data-qty="1">+</button></div><button type="button" class="category-preview-add"><i class="fas fa-bag-shopping"></i>${this.t('addToCart')}</button><button type="button" class="category-preview-buy"><i class="fas fa-bolt"></i>${this.t('buyNow')}</button><button type="button" class="category-preview-wish"><i class="far fa-heart"></i></button></div></div></div>`;
    document.body.appendChild(modal);
    const selectedSize = () => modal.querySelector('.category-preview-sizes .selected')?.dataset.size || null;
    const selectedColors = () => {
      const selectors = [...modal.querySelectorAll('.category-preview-color-select')];
      if (selectors.length) return selectors.map(select => select.value);
      const color = modal.querySelector('.category-preview-colors .selected')?.dataset.color || null;
      return color ? [color] : [];
    };
    const selectedUnit = () => modal.querySelector('.category-preview-units .selected')?.dataset.unit || 'piece';
    const renderColorSelectors = quantity => {
      const section = modal.querySelector('.category-preview-color-selection');
      if (!section || !colors.length) return;
      const previous = selectedColors();
      section.innerHTML = `<h4>${this.t('selectColor')}</h4><div class="category-preview-color-list">${Array.from({ length: quantity }, (_, index) => {
        const selected = previous[index] || previous[0] || colors[0];
        const options = colors.map(color => `<option value="${color}" ${color === selected ? 'selected' : ''}>${color}</option>`).join('');
        const label = this.currentLang === 'ar' ? `لون القطعة ${index + 1}` : `Piece ${index + 1} color`;
        return `<label class="category-preview-piece-color"><span>${label}</span><select class="category-preview-color-select" data-piece-index="${index}">${options}</select></label>`;
      }).join('')}</div>`;
    };
    const updateImage = () => {
      const image = modal.querySelector('.category-preview-image');
      const count = modal.querySelector('.category-preview-counter');
      image.src = this.previewImages[this.previewImageIndex] || 'https://via.placeholder.com/400x500?text=LOVARA';
      image.alt = product.name || 'Product';
      count.textContent = `${this.previewImageIndex + 1}/${Math.max(this.previewImages.length, 1)}`;
      modal.querySelector('.category-preview-prev').disabled = this.previewImages.length < 2;
      modal.querySelector('.category-preview-next').disabled = this.previewImages.length < 2;
    };
    modal.querySelector('h2').textContent = product.name || 'Product';
    const updatePrice = () => {
      const unit = selectedUnit();
      const price = unit === 'dozen' ? (parseFloat(product.priceDozen) || 0) : (window.LovaraOffers ? window.LovaraOffers.getState(product).price : (parseFloat(product.pricePiece ?? product.price) || 0));
      // Quantity discounts are calculated only after the item enters the cart.
      modal.querySelector('.category-preview-price').textContent = `EGP ${price.toFixed(2)} / ${unit === 'dozen' ? 'دستة' : 'قطعة'}`;
    };
    updatePrice();
    renderColorSelectors(1);
    const previewOffer = window.LovaraOffers ? window.LovaraOffers.getState(product) : { active: false, originalPrice: parseFloat(product.price) || 0, endsAt: 0 };
    modal.querySelector('.category-preview-old').textContent = previewOffer.active ? `EGP ${previewOffer.originalPrice.toFixed(2)}` : (product.oldPrice ? `EGP ${parseFloat(product.oldPrice).toFixed(2)}` : '');
    if (previewOffer.active) {
      const offerTimer = document.createElement('div');
      offerTimer.className = 'offer-countdown offer-countdown-preview';
      offerTimer.dataset.offerCountdown = previewOffer.endsAt;
      offerTimer.dataset.offerLabel = this.currentLang === 'ar' ? 'العرض ينتهي خلال' : 'Offer ends in';
      offerTimer.dataset.expiredLabel = this.currentLang === 'ar' ? 'انتهى العرض' : 'Offer ended';
      modal.querySelector('.category-preview-prices').appendChild(offerTimer);
    }
    modal.querySelector('.category-preview-description').textContent = product.description || '';
    modal.querySelector('.category-preview-badge').textContent = product.badge || '';
    modal.querySelector('.category-preview-badge').style.display = product.badge ? 'inline-block' : 'none';
    updateImage();
    modal.querySelector('.category-product-overlay').addEventListener('click', () => this.closeProductDetail(false, true));
    modal.querySelector('.category-product-close').addEventListener('click', () => this.closeProductDetail());
    modal.querySelector('.category-preview-prev').addEventListener('click', () => { this.previewImageIndex = (this.previewImageIndex - 1 + this.previewImages.length) % this.previewImages.length; updateImage(); });
    modal.querySelector('.category-preview-next').addEventListener('click', () => { this.previewImageIndex = (this.previewImageIndex + 1) % this.previewImages.length; updateImage(); });
    modal.querySelectorAll('.category-preview-option').forEach(option => option.addEventListener('click', () => { option.parentNode.querySelectorAll('.category-preview-option').forEach(item => item.classList.remove('selected')); option.classList.add('selected'); if (option.dataset.unit) updatePrice(); }));
    modal.querySelectorAll('[data-qty]').forEach(button => button.addEventListener('click', () => {
      const qty = modal.querySelector('.category-preview-qty span');
      const nextQuantity = Math.max(1, parseInt(qty.textContent, 10) + parseInt(button.dataset.qty, 10));
      qty.textContent = String(nextQuantity);
      renderColorSelectors(nextQuantity);
      updatePrice();
    }));
    const getSelectedColorValue = quantity => {
      const colorsForPieces = selectedColors();
      return quantity > 1 ? colorsForPieces : (colorsForPieces[0] || null);
    };
    modal.querySelector('.category-preview-add').addEventListener('click', () => { const quantity = parseInt(modal.querySelector('.category-preview-qty span').textContent, 10) || 1; this.addToCart(product, selectedSize(), getSelectedColorValue(quantity), quantity, selectedUnit()); this.closeProductDetail(); });
    modal.querySelector('.category-preview-buy').addEventListener('click', () => { const quantity = parseInt(modal.querySelector('.category-preview-qty span').textContent, 10) || 1; this.startDirectCheckout(product, selectedSize(), getSelectedColorValue(quantity), quantity, selectedUnit()); });
    modal.querySelector('.category-preview-wish').addEventListener('click', event => { this.toggleWishlist(product); event.currentTarget.classList.toggle('active'); });
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => modal.classList.add('show'));
    if (window.LovaraOffers) window.LovaraOffers.startCountdowns(() => { if (document.getElementById('categoryProductModal')) this.openProductDetail(product.id); });
  },

  closeProductDetail(fromPopstate = false, closeWithoutBack = false) {
    const modal = document.getElementById('categoryProductModal');
    if (modal) modal.remove();
    document.body.style.overflow = '';
    if (closeWithoutBack && history.state?.lovaraProductPreview) history.replaceState({}, '', window.location.href);
    else if (!fromPopstate && history.state?.lovaraProductPreview) history.back();
  },

  pushOverlayHistory(type) {
    if (history.state?.lovaraOverlay === type) return;
    const nextState = { ...(history.state || {}), lovaraOverlay: type };
    if (history.state?.lovaraOverlay) history.replaceState(nextState, '', window.location.href);
    else history.pushState(nextState, '', window.location.href);
  },

  setupOverlayInteractions() {
    const cartOverlay = document.getElementById('cartOverlay');
    const wishlistOverlay = document.getElementById('wishlistOverlay');
    if (cartOverlay && !cartOverlay._lovaraCloseBound) {
      cartOverlay._lovaraCloseBound = true;
      cartOverlay.addEventListener('click', () => this.closeCartModal(false, true));
    }
    if (wishlistOverlay && !wishlistOverlay._lovaraCloseBound) {
      wishlistOverlay._lovaraCloseBound = true;
      wishlistOverlay.addEventListener('click', () => this.closeWishlistModal(false, true));
    }
  },

  setupPreviewHistory() {
    window.addEventListener('popstate', event => {
      const state = event.state || {};
      if (state.lovaraOverlay !== 'cart') this.closeCartModal(true);
      if (state.lovaraOverlay !== 'wishlist') this.closeWishlistModal(true);
      if (!state.lovaraProductPreview && document.getElementById('categoryProductModal')) {
        const modal = document.getElementById('categoryProductModal');
        modal.remove();
        document.body.style.overflow = '';
      }
    });
  },

  openBuyNowModal(product, isDirectBuy = false) {
    if (product.badge === 'Coming Soon' || product.comingSoon === true) {
      this.showToast(this.currentLang === 'ar' ? 'هذا المنتج سيتوفر قريباً!' : 'This product is coming soon!');
      return;
    }
    const existing = document.getElementById('buyNowModal');
    if (existing) existing.remove();
    const productSizes = this.getProductVariants(product, 'sizes');
    const productColors = this.getProductVariants(product, 'colors');
    const sizesHtml = productSizes.map((s, i) => `<label class="buy-now-option"><input type="radio" name="buySize" value="${s}" ${i === 0 ? 'checked' : ''}><span>${s}</span></label>`).join('');
    const colorsHtml = productColors.map((c, i) => `<label class="buy-now-option"><input type="radio" name="buyColor" value="${c}" ${i === 0 ? 'checked' : ''}><span style="background:${c};color:#fff;text-shadow:0 1px 2px rgba(0,0,0,0.3)">${c}</span></label>`).join('');
    const offer = window.LovaraOffers ? window.LovaraOffers.getState(product) : { active: false, price: parseFloat(product.pricePiece ?? product.price) || 0, originalPrice: parseFloat(product.pricePiece ?? product.price) || 0 };
    const modal = document.createElement('div');
    modal.id = 'buyNowModal';
    modal.className = 'buy-now-modal';
    modal.innerHTML = `<div class="buy-now-overlay" onclick="CategoryApp.closeBuyNowModal()"></div><div class="buy-now-content"><button class="buy-now-close" onclick="CategoryApp.closeBuyNowModal()"><i class="fas fa-times"></i></button><div class="buy-now-product"><img src="${product.imageUrl || 'https://via.placeholder.com/80x100?text=LOVARA'}" alt="${product.name}" onerror="this.src='https://via.placeholder.com/80x100?text=LOVARA'"><div class="buy-now-product-info"><h3>${product.name}</h3><p class="buy-now-price">${offer.active ? `<del>EGP ${offer.originalPrice.toFixed(2)}</del> ` : ''}EGP ${offer.price.toFixed(2)}</p></div></div>${sizesHtml ? `<div class="buy-now-section"><label class="buy-now-label">${this.t('selectSize')}</label><div class="buy-now-options">${sizesHtml}</div></div>` : ''}${colorsHtml ? `<div class="buy-now-section"><label class="buy-now-label">${this.t('selectColor')}</label><div class="buy-now-options">${colorsHtml}</div></div>` : ''}<button class="buy-now-btn"><i class="fas fa-${isDirectBuy ? 'bolt' : 'bag-shopping'}"></i>${isDirectBuy ? this.t('buyNow') : this.t('addToCart')}</button></div>`;
    document.body.appendChild(modal);
    modal.querySelectorAll('.buy-now-overlay, .buy-now-close').forEach(button => {
      button.addEventListener('click', () => this.closeBuyNowModal());
    });
    modal.querySelector('.buy-now-btn')?.addEventListener('click', () => {
      this.confirmBuyNow(product.id, isDirectBuy);
    });
    requestAnimationFrame(() => modal.classList.add('show'));
  },

  closeBuyNowModal() {
    const modal = document.getElementById('buyNowModal');
    if (modal) { modal.classList.remove('show'); setTimeout(() => modal.remove(), 300); }
  },

  startDirectCheckout(product, size, color, quantity = 1, pricingUnit = 'piece') { localStorage.removeItem('lovara_checkout_selection'); const unit = pricingUnit === 'dozen' ? 'dozen' : 'piece'; const selectedQuantity = Math.max(1, Number(quantity) || 1); const price = unit === 'dozen' ? (parseFloat(product.priceDozen) || parseFloat(product.price) || 0) : (window.LovaraOffers ? window.LovaraOffers.getState(product).price : (parseFloat(product.pricePiece ?? product.price) || 0)); localStorage.setItem('lovara_direct_buy', JSON.stringify({ ...product, category: product.category || product.categoryName || '', subcategory: product.subcategory || product.subCategory || '', productType: product.productType || product.type || '', price, pricePiece: parseFloat(product.pricePiece ?? product.price) || 0, priceDozen: parseFloat(product.priceDozen) || 0, pricingUnit: unit, unitLabel: unit === 'dozen' ? 'Dozen / دستة' : 'Piece / قطعة', size: size || null, color: color || null, quantity: selectedQuantity, qty: selectedQuantity, quantityDiscountEnabled: selectedQuantity > 1 })); window.location.assign('/checkout.html'); },
  confirmBuyNow(productId, isDirectBuy) {
    const product = this.products.find(p => p.id === productId);
    if (!product) return;
    if (product.badge === 'Coming Soon' || product.comingSoon === true) {
      this.showToast(this.currentLang === 'ar' ? 'هذا المنتج سيتوفر قريباً!' : 'This product is coming soon!');
      return;
    }
    const sizeEl = document.querySelector('input[name="buySize"]:checked');
    const colorEl = document.querySelector('input[name="buyColor"]:checked');
    const size = sizeEl ? sizeEl.value : null;
    const color = colorEl ? colorEl.value : null;
    this.closeBuyNowModal();
    if (isDirectBuy) this.startDirectCheckout(product, size, color, 1);
    else this.addToCart(product, size, color);
  },

  shareProduct(productId) {
    let product = this.products.find(p => p.id === productId);
    if (!product && window.carouselState && window.carouselState.products) product = window.carouselState.products.find(p => p.id === productId);
    if (!product) return;
    const shareUrl = new URL(window.location.href);
    shareUrl.searchParams.set('product', productId);
    const url = shareUrl.toString();
    if (navigator.share) { navigator.share({ title: product.name, text: `Check out ${product.name} on LOVARA!`, url }); }
    else { navigator.clipboard.writeText(url); this.showToast('Link copied to clipboard!'); }
  },

  setupCartDelegation() {
    const cartModal = document.getElementById('cartModal');
    if (!cartModal) return;
    if (cartModal._cartDelegationSet) return;
    cartModal._cartDelegationSet = true;
    cartModal.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const index = parseInt(btn.getAttribute('data-index'), 10);
      if (isNaN(index)) return;
      if (action === 'minus') { e.preventDefault(); e.stopPropagation(); this.updateQty(index, -1); }
      else if (action === 'plus') { e.preventDefault(); e.stopPropagation(); this.updateQty(index, 1); }
      else if (action === 'remove') { e.preventDefault(); e.stopPropagation(); this.removeFromCart(index); }
      else if (action === 'buy') { e.preventDefault(); e.stopPropagation(); this.buyNowFromCart(index); }
    });
  },

  setupMobileMenu() {
    const hamburger = document.getElementById('hamburger');
    const navLinks = document.getElementById('navLinks');
    const mobileOverlay = document.getElementById('mobileOverlay');
    if (hamburger) {
      hamburger.addEventListener('click', () => {
        navLinks.classList.toggle('show'); navLinks.classList.toggle('active');
        mobileOverlay.classList.toggle('show'); mobileOverlay.classList.toggle('active');
      });
    }
    if (mobileOverlay) {
      mobileOverlay.addEventListener('click', () => {
        navLinks.classList.remove('show'); navLinks.classList.remove('active');
        mobileOverlay.classList.remove('show'); mobileOverlay.classList.remove('active');
      });
    }
    document.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('show'); navLinks.classList.remove('active');
        mobileOverlay.classList.remove('show'); mobileOverlay.classList.remove('active');
      });
    });
  },

  setupBackToTop() {
    const btn = document.getElementById('backToTop');
    if (!btn) return;
    window.addEventListener('scroll', () => {
      if (window.scrollY > 500) btn.classList.add('show');
      else btn.classList.remove('show');
    });
    btn.addEventListener('click', () => { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  },

  setupSupportForm() {
    const form = document.getElementById('supportForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      const originalHTML = btn.innerHTML;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + (this.currentLang === 'ar' ? 'جاري الإرسال...' : 'Sending...');
      btn.disabled = true;
      try {
        const formData = new FormData(form);
        const data = Object.fromEntries(formData.entries());
        data._subject = 'New Support Request from LOVARA Website';
        data._template = 'table';
        data._replyto = data.email || 'no-reply@lovara.com';
        const response = await fetch('https://formsubmit.co/ajax/lovarafashon@gmail.com', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(data)
        });
        const result = await response.json();
        if (response.ok) { this.showToast(this.t('formSubmit') + ' ✓'); form.reset(); }
        else { this.showToast(result.message || (this.currentLang === 'ar' ? 'فشل الإرسال. حاولي مرة أخرى.' : 'Failed to send. Please try again.'), 'error'); }
      } catch (err) { this.showToast(this.currentLang === 'ar' ? 'خطأ في الاتصال. حاولي مرة أخرى.' : 'Network error. Please try again.', 'error'); }
      btn.innerHTML = originalHTML; btn.disabled = false;
    });
  },

  setupNewsletterForm() {
    const form = document.getElementById('newsletterForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      const originalHTML = btn.innerHTML;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>'; btn.disabled = true;
      try {
        const formData = new FormData(form);
        const data = Object.fromEntries(formData.entries());
        data._subject = 'New Newsletter Subscription - LOVARA';
        data._template = 'table';
        data._replyto = data.email || 'no-reply@lovara.com';
        const response = await fetch('https://formsubmit.co/ajax/lovarafashon@gmail.com', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(data)
        });
        const result = await response.json();
        if (response.ok) { this.showToast('Subscribed successfully!'); form.reset(); }
        else { this.showToast(result.message || 'Failed to subscribe. Please try again.', 'error'); }
      } catch (err) { this.showToast('Network error. Please try again.', 'error'); }
      btn.innerHTML = originalHTML; btn.disabled = false;
    });
  },

  showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toastMsg');
    if (!toast || !toastMsg) return;
    toastMsg.textContent = message;
    const icon = toast.querySelector('i');
    if (icon) {
      if (type === 'error') { icon.className = 'fas fa-exclamation-circle'; icon.style.color = '#e74c3c'; }
      else { icon.className = 'fas fa-check-circle'; icon.style.color = '#4CAF50'; }
    }
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  }
};

function togglePassword(inputId) {
  const input = document.getElementById(inputId);
  if (input) input.type = input.type === 'password' ? 'text' : 'password';
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => CategoryApp.init());
} else {
  CategoryApp.init();
}
window.LovaraCartCheckoutPreview = () => CategoryApp.openCartCheckoutPreview();
window.CategoryApp = CategoryApp;
