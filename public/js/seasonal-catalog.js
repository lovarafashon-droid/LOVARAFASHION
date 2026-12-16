(function (root) {
  'use strict';

  const REMOVED_CATEGORIES = new Set([
    'sets', 'sweatshirt', 'sweatshirts', 'سويت شرت', 'سويتشيرت', 'سويتشرت',
    'lingerie', 'underwear', 'ملابس داخلية',
    'pajamas', 'pyjamas', 'بيجامات', 'بجامات',
    'hijab', 'محجبات'
  ]);

  const SEASON_ALIASES = {
    summer: 'summer', 'صيفي': 'summer', 'صيف': 'summer',
    'summer-light': 'summer-light', 'light-summer': 'summer-light', 'صيفي خفيف': 'summer-light',
    transition: 'transition', transitional: 'transition', 'انتقالي': 'transition',
    winter: 'winter', 'شتوي': 'winter',
    'winter-heavy': 'winter-heavy', 'heavy-winter': 'winter-heavy', 'شتوي ثقيل': 'winter-heavy',
    'year-round': 'year-round', evergreen: 'year-round', 'طوال العام': 'year-round',
    auto: 'auto', 'تلقائي': 'auto'
  };

  const MONTH_SEASONS = {
    1: ['winter', 'winter-heavy'],
    2: ['winter', 'transition'],
    3: ['transition', 'summer-light'],
    4: ['summer', 'summer-light'],
    5: ['summer', 'summer-light'],
    6: ['summer', 'summer-light'],
    7: ['summer', 'summer-light'],
    8: ['summer', 'transition'],
    9: ['summer-light', 'transition'],
    10: ['winter'],
    11: ['winter'],
    12: ['winter', 'winter-heavy']
  };

  function normalize(value) {
    return String(value || '').trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  }

  function isRemovedCategory(category) {
    const key = normalize(category);
    return REMOVED_CATEGORIES.has(key) || REMOVED_CATEGORIES.has(String(category || '').trim().toLowerCase());
  }

  function isRemovedProduct(product) {
    return isRemovedCategory(product && (product.category || product.categoryName || product.categoryId));
  }

  function normalizeSeason(value) {
    const raw = String(value || '').trim().toLowerCase();
    return SEASON_ALIASES[raw] || SEASON_ALIASES[normalize(raw)] || 'auto';
  }

  function inferSeason(product) {
    const explicit = normalizeSeason(product && product.season);
    if (explicit !== 'auto') return explicit;

    const category = normalize(product && (product.category || product.categoryName));
    const subcategory = normalize(product && (product.subcategory || product.subCategory));
    const name = `${product && (product.name || product.nameAr || '')} ${product && (product.nameEn || product.englishName || '')}`.toLowerCase();

    if (category === 'winter' || /شتوي|winter|hoodie|hoodies|sweater|sweaters|knitwear|جاكت|جاكيت|بلوفر|هودي|تريكو/.test(`${name} ${subcategory}`)) return 'winter';
    if (/صيفي خفيف|summer light|light summer/.test(name)) return 'summer-light';
    if (/صيف|summer/.test(name)) return 'summer';
    if (['half sleeve', 'sleeveless'].includes(subcategory)) return 'summer';
    if (subcategory === 'long sleeve') return 'transition';
    if (category === 'accessories') return 'year-round';

    // Existing catalogue defaults: ordinary apparel is treated as summer stock;
    // explicit winter/transition pieces can be changed in the admin season field.
    if (['dresses', 'tops', 'pants', 'suits'].includes(category)) return 'summer';
    return 'year-round';
  }

  function monthInCairo(date) {
    const value = date instanceof Date ? date : new Date(date || Date.now());
    const part = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', month: 'numeric' })
      .formatToParts(value)
      .find(item => item.type === 'month');
    return Number(part && part.value) || value.getUTCMonth() + 1;
  }

  function isVisibleOnStorefront(product) {
    // Seasonal filtering is disabled; only the explicitly retired categories stay hidden.
    return !isRemovedProduct(product);
  }

  // Backward-compatible alias for older pages that still call this helper by month.
  function isVisibleInMonth(product) {
    return isVisibleOnStorefront(product);
  }

  const api = {
    removedCategories: Array.from(REMOVED_CATEGORIES),
    monthSeasons: MONTH_SEASONS,
    isRemovedCategory,
    isRemovedProduct,
    inferSeason,
    monthInCairo,
    isVisibleOnStorefront,
    isVisibleInMonth
  };

  root.LovaraCatalogRules = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
