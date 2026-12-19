(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const message = $('storeMessage');
  const content = $('storeContent');
  const hero = $('storeHero');
  const productsEl = $('storeProducts');
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  const getDate = value => value?.toDate ? value.toDate() : (value instanceof Date ? value : new Date(value));

  let currentStore = null;
  let currentStoreId = '';
  let allProducts = [];
  let activeCategory = 'all';
  let toastTimer = null;
  let subscriptionTimer = null;
  let saleCountdownTimer = null;

  function showMessage(title, body, icon = 'fa-circle-info') {
    if (subscriptionTimer) {
      clearInterval(subscriptionTimer);
      subscriptionTimer = null;
    }
    message.classList.remove('hidden');
    message.innerHTML = `<i class="fas ${icon}"></i><h1>${escapeHtml(title)}</h1><p>${escapeHtml(body)}</p>`;
    hero.classList.add('hidden');
    content.classList.add('hidden');
  }

  function startSubscriptionCountdown(expiry) {
    const countdown = $('storeSubscriptionCountdown');
    const expiryMs = expiry.getTime();
    const render = () => {
      const remaining = expiryMs - Date.now();
      if (remaining <= 0) {
        showMessage('المتجر غير متاح حاليًا', 'انتهت مدة اشتراك هذا المتجر. يرجى العودة لاحقًا أو التواصل مع الإدارة.', 'fa-lock');
        return;
      }
      const totalSeconds = Math.floor(remaining / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      if (countdown) countdown.innerHTML = `<i class="fas fa-hourglass-half"></i> متبقي ${days} يوم ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    };
    render();
    subscriptionTimer = setInterval(render, 1000);
  }

  function whatsappHref(phone, storeName, productName) {
    let digits = String(phone || '').replace(/\D/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    else if (digits.startsWith('0')) digits = `20${digits.slice(1)}`;
    const text = `مرحبًا، أود الاستفسار عن ${productName || 'منتجات'} من متجر ${storeName || ''}`;
    return digits.length >= 8 ? `https://api.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(text)}` : 'https://api.whatsapp.com/send';
  }

  function currentProductPrice(product, now = Date.now()) {
    const canDiscount = !!window.LovaraPartnerPlans?.[currentStore?.subscriptionPlan]?.discounts;
    const rawEnd = product?.saleEndsAt;
    const endsAt = rawEnd?.toMillis ? rawEnd.toMillis() : rawEnd?.toDate ? rawEnd.toDate().getTime() : Number(rawEnd) || 0;
    const salePrice = Number(product?.salePrice) || 0;
    const regularPrice = Number(product?.price) || 0;
    const saleActive = canDiscount && salePrice > 0 && salePrice < regularPrice && endsAt > now;
    return { price: saleActive ? salePrice : regularPrice, saleActive, endsAt };
  }

  function countdownLabel(endTime) {
    const remaining = Math.max(0, Number(endTime) - Date.now());
    if (!remaining) return 'انتهى العرض';
    const totalSeconds = Math.floor(remaining / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `ينتهي خلال ${days}ي ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  function startSaleCountdown() {
    if (saleCountdownTimer) clearInterval(saleCountdownTimer);
    const update = () => {
      let expired = false;
      document.querySelectorAll('[data-sale-countdown]').forEach(element => {
        const end = Number(element.dataset.saleCountdown || 0);
        element.textContent = countdownLabel(end);
        if (end <= Date.now()) expired = true;
      });
      if (expired) {
        clearInterval(saleCountdownTimer);
        saleCountdownTimer = null;
        renderProducts();
      }
    };
    update();
    if (document.querySelector('[data-sale-countdown]')) saleCountdownTimer = setInterval(update, 1000);
  }

  function listOptionValues(values, maximum = 30) {
    return Array.isArray(values)
      ? [...new Set(values.map(value => String(value || '').trim()).filter(Boolean))].slice(0, maximum)
      : [];
  }

  function colorsFor(product) { return listOptionValues(product.colors, 20); }
  function sizesFor(product) { return listOptionValues(product.sizes, 30); }
  function imagesFor(product) {
    const values = Array.isArray(product?.imageUrls) ? product.imageUrls : [];
    return [...new Set([...values, product?.imageUrl || product?.image || ''].map(value => String(value || '').trim()).filter(Boolean))];
  }
  function quantityOffer(product, quantity) {
    const offers = Array.isArray(product?.offers) ? product.offers : [];
    return offers.filter(offer => Number(offer.quantity) >= 2 && Number(offer.quantity) <= quantity && Number(offer.discountAmount) > 0)
      .sort((a, b) => Number(b.quantity) - Number(a.quantity))[0] || null;
  }
  function priceForQuantity(product, quantity) {
    const unit = currentProductPrice(product).price;
    const offer = quantityOffer(product, quantity);
    return offer ? Math.max(0, (unit * quantity - Number(offer.discountAmount)) / quantity) : unit;
  }

  function renderColorSelectors(card, colors, quantity) {
    const wrap = card.querySelector('[data-piece-colors]');
    if (!wrap) return;
    if (!colors.length) {
      wrap.innerHTML = '';
      return;
    }
    const previous = [...wrap.querySelectorAll('[data-piece-color]')].map(select => select.value);
    const selected = Array.from({ length: quantity }, (_, index) => previous[index] || colors[0]);
    wrap.innerHTML = selected.map((color, index) => `
      <label class="piece-color-row">
        <span>لون القطعة ${index + 1}</span>
        <select data-piece-color aria-label="لون القطعة ${index + 1}">
          ${colors.map(option => `<option value="${escapeHtml(option)}" ${option === color ? 'selected' : ''}>${escapeHtml(option)}</option>`).join('')}
        </select>
      </label>`).join('');
  }

  function checkoutUrl() {
    const storeId = encodeURIComponent(currentStoreId);
    return `/store/${storeId}/checkout?store=${storeId}`;
  }

  function closeProductPreview() {
    const modal = document.getElementById('storeProductPreview');
    if (!modal) return;
    modal.remove();
    document.body.style.overflow = '';
  }

  function openProductPreview(product) {
    if (!product) return;
    const images = imagesFor(product);
    const image = images[0] || '';
    const offer = currentProductPrice(product);
    const colors = colorsFor(product);
    const sizes = sizesFor(product);
    const modal = document.createElement('div');
    modal.id = 'storeProductPreview';
    modal.className = 'product-preview-overlay';
    modal.setAttribute('role', 'presentation');
    modal.innerHTML = `
      <section class="product-preview-panel" role="dialog" aria-modal="true" aria-labelledby="previewProductName" dir="rtl">
        <button class="preview-close" type="button" data-preview-close aria-label="إغلاق المعاينة"><i class="fas fa-xmark"></i></button>
        <div class="preview-image-wrap">${image ? `<img data-preview-image src="${escapeHtml(image)}" alt="${escapeHtml(product.name || 'صورة المنتج')}" onerror="this.style.display='none'">` : '<div class="preview-no-image"><i class="fas fa-image"></i></div>'}${images.length > 1 ? `<button type="button" class="preview-image-nav preview-image-prev" data-preview-prev aria-label="الصورة السابقة"><i class="fas fa-chevron-right"></i></button><button type="button" class="preview-image-nav preview-image-next" data-preview-next aria-label="الصورة التالية"><i class="fas fa-chevron-left"></i></button><div class="preview-thumbnails">${images.map((url, index) => `<button type="button" data-preview-thumb="${index}" class="${index === 0 ? 'active' : ''}"><img src="${escapeHtml(url)}" alt="صورة ${index + 1}"></button>`).join('')}</div>` : ''}</div>
        <div class="preview-details">
          ${product.category ? `<span class="preview-category">${escapeHtml(product.category)}</span>` : ''}
          <h2 id="previewProductName">${escapeHtml(product.name || 'منتج')}</h2>
          ${product.description ? `<p class="preview-description">${escapeHtml(product.description)}</p>` : ''}
          ${Array.isArray(product.offers) && product.offers.length ? `<div class="quantity-offers">${product.offers.map(item => `<span>اشترِ ${Number(item.quantity)} ووفّر ${Number(item.discountAmount).toFixed(2)} جنيه</span>`).join('')}</div>` : ''}
          <div class="preview-price">${offer.saleActive ? `<del>EGP ${Number(product.price).toFixed(2)}</del>` : ''}<strong>EGP ${offer.price.toFixed(2)}</strong>${offer.saleActive ? `<span>عرض خاص</span><small data-sale-countdown="${offer.endsAt}">${escapeHtml(countdownLabel(offer.endsAt))}</small>` : ''}</div>
          <div class="preview-variants">
            <label class="preview-quantity"><span>الكمية</span><input data-product-qty type="number" min="1" max="${colors.length ? 20 : 99}" step="1" value="1" aria-label="الكمية"></label>
            ${sizes.length ? `<label class="preview-size"><span>المقاس</span><select data-product-size aria-label="المقاس">${sizes.map(size => `<option value="${escapeHtml(size)}">${escapeHtml(size)}</option>`).join('')}</select></label>` : ''}
            <div data-piece-colors></div>
          </div>
          <div class="preview-actions">
            <button class="preview-add" type="button" data-preview-add><i class="fas fa-bag-shopping"></i> أضف للسلة</button>
            <button class="preview-buy" type="button" data-preview-buy><i class="fas fa-bolt"></i> شراء الآن</button>
          </div>
        </div>
      </section>`;

    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
    let selectedImageIndex = 0;
    const selectPreviewImage = index => {
      selectedImageIndex = (index + images.length) % images.length;
      const image = images[selectedImageIndex];
      const target = modal.querySelector('[data-preview-image]');
      if (target && image) target.src = image;
      modal.querySelectorAll('[data-preview-thumb]').forEach(item => item.classList.toggle('active', Number(item.dataset.previewThumb) === selectedImageIndex));
    };
    modal.querySelectorAll('[data-preview-thumb]').forEach(button => button.addEventListener('click', () => {
      const index = Number(button.dataset.previewThumb);
      selectPreviewImage(index);
    }));
    modal.querySelector('[data-preview-prev]')?.addEventListener('click', () => selectPreviewImage(selectedImageIndex - 1));
    modal.querySelector('[data-preview-next]')?.addEventListener('click', () => selectPreviewImage(selectedImageIndex + 1));
    /* Keep arrow-key navigation available when the preview is open. */
    modal.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight') selectPreviewImage(selectedImageIndex - 1);
      if (event.key === 'ArrowLeft') selectPreviewImage(selectedImageIndex + 1);
    });
    startSaleCountdown();
    renderColorSelectors(modal, colors, 1);
    modal.querySelector('[data-preview-close]')?.addEventListener('click', closeProductPreview);
    modal.addEventListener('click', event => {
      if (event.target === modal) closeProductPreview();
    });
    const quantityField = modal.querySelector('[data-product-qty]');
    quantityField?.addEventListener('input', () => {
      const maximum = colors.length ? 20 : 99;
      const quantity = Math.min(maximum, Math.max(1, Math.floor(Number(quantityField.value) || 1)));
      quantityField.value = String(quantity);
      renderColorSelectors(modal, colors, quantity);
    });
    modal.querySelector('[data-preview-add]')?.addEventListener('click', () => {
      if (addToCart(product, modal)) closeProductPreview();
    });
    modal.querySelector('[data-preview-buy]')?.addEventListener('click', () => {
      if (!addToCart(product, modal)) return;
      closeProductPreview();
      window.location.assign(checkoutUrl());
    });
    modal.querySelector('.preview-close')?.focus();
  }

  function renderProduct(product, store) {
    const card = document.createElement('article');
    card.className = 'card';
    card.dataset.productId = product.id;
    card.style.cursor = 'pointer';

    const images = imagesFor(product);
    const image = images[0] || '';
    const offer = currentProductPrice(product);
    const colors = colorsFor(product);
    const sizes = sizesFor(product);
    const category = String(product.category || '').trim();
    const priceHtml = offer.saleActive
      ? `<div class="price"><del>EGP ${Number(product.price).toFixed(2)}</del><strong>EGP ${offer.price.toFixed(2)}</strong><small>عرض</small></div>`
      : `<div class="price"><strong>EGP ${offer.price.toFixed(2)}</strong></div>`;
    const sizeHtml = sizes.length
      ? `<div class="variant-line"><span class="variant-label">المقاس</span><select class="size-select" data-product-size aria-label="المقاس">${sizes.map(size => `<option value="${escapeHtml(size)}">${escapeHtml(size)}</option>`).join('')}</select></div>`
      : '';
    const variantHtml = `
      <div class="variant-area">
        <div class="variant-line"><span class="variant-label">الكمية</span><label class="variant-quantity"><input data-product-qty type="number" min="1" max="99" step="1" value="1" aria-label="الكمية"></label></div>
        ${sizeHtml}
        <div class="piece-colors" data-piece-colors></div>
        ${colors.length ? '<small class="variant-label">اختاري لونًا لكل قطعة.</small>' : ''}
      </div>`;
    const saleBadge = offer.saleActive ? `<span class="sale-badge">عرض خاص</span><small class="sale-countdown" data-sale-countdown="${offer.endsAt}">${escapeHtml(countdownLabel(offer.endsAt))}</small>` : '';
    const contactUrl = whatsappHref(store.supportPhone, store.storeName, product.name);

    card.innerHTML = `
      <div class="product-media">
        <img class="product-image" loading="lazy" decoding="async" src="${escapeHtml(image)}" alt="${escapeHtml(product.name || 'منتج')}" onerror="this.style.opacity='.35'">
        ${saleBadge}
        <a class="product-contact" aria-label="اسأل عن المنتج عبر واتساب" href="${escapeHtml(contactUrl)}"><i class="fab fa-whatsapp"></i></a>
      </div>
      <div class="card-body">
        ${category ? `<div class="product-category">${escapeHtml(category)}</div>` : ''}
        <h3>${escapeHtml(product.name || 'منتج')}</h3>
        <p class="desc">${escapeHtml(product.description || '')}</p>
        ${priceHtml}
        ${Array.isArray(product.offers) && product.offers.length ? `<div class="quantity-offers">${product.offers.map(item => `<span>اشترِ ${Number(item.quantity)} ووفّر ${Number(item.discountAmount).toFixed(2)} جنيه</span>`).join('')}</div>` : ''}
        ${variantHtml}
        <div class="card-actions">
          <button class="add-cart" type="button" data-add-cart><i class="fas fa-bag-shopping"></i> ${escapeHtml(currentStore.addCartButtonText || 'أضف للسلة')}</button>
          <button class="buy-now" type="button" data-buy-product><i class="fas fa-bolt"></i> ${escapeHtml(currentStore.buyButtonText || 'شراء الآن')}</button>
          <button class="preview-product" type="button" data-preview-product><i class="fas fa-eye"></i> معاينة المنتج</button>
        </div>
      </div>`;

    renderColorSelectors(card, colors, 1);
    card.querySelector('[data-product-qty]').addEventListener('input', event => {
      const field = event.currentTarget;
      const limit = colors.length ? 20 : 99;
      const quantity = Math.min(limit, Math.max(1, Math.floor(Number(field.value) || 1)));
      field.value = String(quantity);
      renderColorSelectors(card, colors, quantity);
    });
    card.querySelector('[data-add-cart]').addEventListener('click', () => addToCart(product, card));
    card.querySelector('[data-buy-product]').addEventListener('click', () => {
      if (!addToCart(product, card)) return;
      window.location.assign(checkoutUrl());
    });
    card.querySelector('[data-preview-product]').addEventListener('click', () => openProductPreview(product));
    card.addEventListener('click', event => {
      if (event.target.closest('button, a, input, select, label')) return;
      openProductPreview(product);
    });
    return card;
  }

  function renderFeaturedHero(product) {
    if (!product) return;
    const heroButton = $('storeHeroButton');
    const image = imagesFor(product)[0] || '';
    $('storeName').textContent = product.name || 'منتج مميز';
    $('storeIntro').textContent = [product.description || 'منتج مميز من هذا المتجر.', ...(Array.isArray(product.offers) ? product.offers.slice(0, 3).map(item => `اشترِ ${Number(item.quantity)} ووفّر ${Number(item.discountAmount).toFixed(2)} جنيه`) : [])].filter(Boolean).join(' · ');
    if (image) $('storeImage').src = image;
    $('storeImage').alt = `صورة ${product.name || 'المنتج المميز'}`;
    if (heroButton) {
      heroButton.innerHTML = '<i class="fas fa-eye"></i> معاينة المنتج المميز';
      heroButton.href = '#featured-product';
      heroButton.onclick = event => { event.preventDefault(); openProductPreview(product); };
    }
    document.querySelector('.hero .eyebrow')?.replaceChildren(document.createTextNode('منتج مميز في هذا المتجر'));
  }

  function renderStoreBrand(store) {
    const name = String(store?.storeName || 'المتجر').trim();
    const logo = $('storeBrandLogo');
    $('storeBrandName').textContent = name;
    $('storeCartBrand').textContent = name;
    const storeUrl = `/store/${encodeURIComponent(String(store?.slug || store?.id || ''))}`;
    $('storeBrand').href = storeUrl;
    $('storeHomeLink').href = storeUrl;
    $('storeBrand').setAttribute('aria-label', `الصفحة الرئيسية لـ ${name}`);
    document.querySelector('.hero .eyebrow')?.replaceChildren(document.createTextNode(name));
    if (logo && store?.imageUrl) {
      logo.src = store.imageUrl;
      logo.alt = `شعار ${name}`;
      logo.classList.remove('hidden');
    }
  }

  function renderProducts() {
    if (!productsEl) return;
    const query = String($('storeSearch')?.value || '').trim().toLocaleLowerCase('ar');
    let products = allProducts.filter(product => {
      const searchText = [product.name, product.description, product.category]
        .map(value => String(value || '').toLocaleLowerCase('ar')).join(' ');
      const categoryMatches = activeCategory === 'all' || String(product.category || '').trim() === activeCategory;
      return categoryMatches && (!query || searchText.includes(query));
    });

    const sort = $('storeSort')?.value || 'newest';
    const featuredFirst = (a, b) => Number(b.featured === true) - Number(a.featured === true);
    if (sort === 'price-asc') products.sort((a, b) => featuredFirst(a, b) || (currentProductPrice(a).price - currentProductPrice(b).price));
    else if (sort === 'price-desc') products.sort((a, b) => featuredFirst(a, b) || (currentProductPrice(b).price - currentProductPrice(a).price));
    else if (sort === 'name') products.sort((a, b) => featuredFirst(a, b) || String(a.name || '').localeCompare(String(b.name || ''), 'ar'));
    else products.sort((a, b) => {
      const featured = featuredFirst(a, b);
      if (featured) return featured;
      const aTime = a.createdAt?.toMillis ? a.createdAt.toMillis() : Number(a.createdAt || 0);
      const bTime = b.createdAt?.toMillis ? b.createdAt.toMillis() : Number(b.createdAt || 0);
      return bTime - aTime;
    });

    productsEl.innerHTML = '';
    if (!products.length) {
      const hasAnyProducts = allProducts.length > 0;
      productsEl.innerHTML = `<div class="empty-products"><i class="fas ${hasAnyProducts ? 'fa-magnifying-glass' : 'fa-box-open'}"></i><p>${hasAnyProducts ? 'لا توجد منتجات تطابق هذا الاختيار.' : 'لم يضف المتجر منتجات بعد.'}</p></div>`;
    } else {
      products.forEach(product => productsEl.appendChild(renderProduct(product, currentStore)));
    }
    startSaleCountdown();
    const count = $('storeResultCount');
    if (count) count.textContent = `${products.length} منتج`;
  }

  function renderProductPromos() {
    const container = $('storeProductPromos');
    if (!container) return;
    const latestProducts = [...allProducts]
      .sort((a, b) => {
        const aTime = a.createdAt?.toMillis ? a.createdAt.toMillis() : Number(a.createdAt || 0);
        const bTime = b.createdAt?.toMillis ? b.createdAt.toMillis() : Number(b.createdAt || 0);
        return bTime - aTime;
      })
      .slice(0, 2);
    container.innerHTML = latestProducts.map(product => {
      const image = String(product.imageUrl || product.image || '');
      const offer = currentProductPrice(product);
      return `<article class="store-product-promo" data-promo-product="${escapeHtml(product.id)}">
        <button class="store-product-promo-close" type="button" data-promo-close aria-label="إغلاق إعلان ${escapeHtml(product.name || 'المنتج')}"><i class="fas fa-xmark"></i></button>
        <button class="store-product-promo-main" type="button" data-promo-preview>
          <span class="store-product-promo-image">${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.name || 'المنتج')}" loading="lazy">` : '<i class="fas fa-image"></i>'}</span>
          <span class="store-product-promo-copy"><small>منتج جديد</small><strong>${escapeHtml(product.name || 'منتج')}</strong><em>EGP ${offer.price.toFixed(2)}</em><span>معاينة المنتج</span></span>
        </button>
      </article>`;
    }).join('');
    container.classList.toggle('has-promos', latestProducts.length > 0);
    container.querySelectorAll('[data-promo-preview]').forEach(button => button.addEventListener('click', () => {
      const product = allProducts.find(item => item.id === button.closest('[data-promo-product]')?.dataset.promoProduct);
      openProductPreview(product);
    }));
    container.querySelectorAll('[data-promo-close]').forEach(button => button.addEventListener('click', event => {
      event.stopPropagation();
      button.closest('.store-product-promo')?.remove();
      if (!container.querySelector('.store-product-promo')) container.classList.remove('has-promos');
    }));
  }

  function renderCategoryFilters() {
    const container = $('storeCategoryFilters');
    if (!container) return;
    const categories = [...new Set(allProducts.map(product => String(product.category || '').trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'ar'));
    const filters = [{ id: 'all', label: 'كل المنتجات' }, ...categories.map(category => ({ id: category, label: category }))];
    if (!filters.some(filter => filter.id === activeCategory)) activeCategory = 'all';
    container.innerHTML = filters.map(filter => `
      <button class="filter-chip ${filter.id === activeCategory ? 'active' : ''}" type="button" data-category-filter="${escapeHtml(filter.id)}">
        ${escapeHtml(filter.label)}
      </button>`).join('');
    container.querySelectorAll('[data-category-filter]').forEach(button => button.addEventListener('click', () => {
      activeCategory = button.dataset.categoryFilter || 'all';
      renderCategoryFilters();
      renderProducts();
    }));
  }

  function shopCartKey(storeId = currentStoreId) {
    return `lovara_shop_cart:${encodeURIComponent(String(storeId || ''))}`;
  }

  function readCart(storeId = currentStoreId) {
    try {
      const cart = JSON.parse(localStorage.getItem(shopCartKey(storeId)) || '[]');
      return Array.isArray(cart) ? cart : [];
    } catch (_) { return []; }
  }

  function migrateLegacyPartnerCart(storeId, storeSlug) {
    let legacy = [];
    try { legacy = JSON.parse(localStorage.getItem('lovara_cart') || '[]') || []; } catch (_) {}
    if (!Array.isArray(legacy) || !legacy.length) return readCart(storeId);
    const moved = [];
    const remaining = [];
    legacy.forEach(item => {
      const itemStoreId = String(item?.storeId || item?.storeSlug || '').trim();
      if (itemStoreId === storeId || itemStoreId === storeSlug) moved.push({ ...item, storeId });
      else remaining.push(item);
    });
    if (!moved.length) return readCart(storeId);

    localStorage.setItem('lovara_cart', JSON.stringify(remaining));
    const cart = readCart(storeId);
    moved.forEach(item => {
      const existing = cart.find(row => row.id === item.id
        && String(row.storeId || '') === storeId
        && JSON.stringify(row.size || '-') === JSON.stringify(item.size || '-')
        && JSON.stringify(row.color || '-') === JSON.stringify(item.color || '-'));
      if (existing) {
        const quantity = Math.min(99, Math.max(1, Number(existing.qty || existing.quantity) || 1)
          + Math.max(1, Number(item.qty || item.quantity) || 1));
        existing.qty = quantity;
        existing.quantity = quantity;
      } else cart.push(item);
    });
    localStorage.setItem(shopCartKey(storeId), JSON.stringify(cart));
    try { window.dispatchEvent(new StorageEvent('storage', { key: 'lovara_cart', newValue: JSON.stringify(remaining) })); } catch (_) {}
    return cart;
  }

  function updateCartCount(cart = readCart()) {
    const count = cart.reduce((sum, item) => sum + Math.max(1, Number(item.qty || item.quantity) || 1), 0);
    const countEl = $('storeCartCount');
    if (countEl) countEl.textContent = String(count);
  }

  function renderStoreCart(cart = readCart()) {
    const itemsEl = $('storeCartItems');
    const totalEl = $('storeCartTotal');
    const checkoutButton = $('storeCartCheckout');
    if (!itemsEl) return;
    updateCartCount(cart);
    const total = cart.reduce((sum, item) => sum + (Number(item.price) || 0) * Math.max(1, Number(item.qty || item.quantity) || 1), 0);
    if (totalEl) totalEl.textContent = `EGP ${total.toFixed(2)}`;
    if (checkoutButton) checkoutButton.disabled = cart.length === 0;
    if (!cart.length) {
      itemsEl.innerHTML = '<div class="store-cart-empty"><i class="fas fa-bag-shopping"></i><strong>السلة فارغة</strong><p>اختاري منتجات من المتجر وستظهر هنا.</p></div>';
      return;
    }
    itemsEl.innerHTML = cart.map((item, index) => {
      const quantity = Math.max(1, Number(item.qty || item.quantity) || 1);
      const size = Array.isArray(item.size) ? item.size.join('، ') : String(item.size || '');
      const color = Array.isArray(item.color) ? item.color.join('، ') : String(item.color || '');
      const details = [size && size !== '-' ? `المقاس: ${size}` : '', color && color !== '-' ? `اللون: ${color}` : ''].filter(Boolean).join(' · ');
      const image = item.imageUrl || item.image || 'https://via.placeholder.com/160x200?text=Store';
      return `<article class="store-cart-item">
        <img class="store-cart-item-image" src="${escapeHtml(image)}" alt="${escapeHtml(item.name || 'منتج')}" onerror="this.src='https://via.placeholder.com/160x200?text=Store'">
        <div class="store-cart-item-info"><h3>${escapeHtml(item.name || 'منتج')}</h3><p class="store-cart-item-meta">${details ? escapeHtml(details) : 'منتج من المتجر'}</p><span class="store-cart-item-price">EGP ${((Number(item.price) || 0) * quantity).toFixed(2)}</span><div class="store-cart-item-actions"><button type="button" data-cart-qty data-index="${index}" data-delta="-1" aria-label="تقليل الكمية">−</button><span>${quantity}</span><button type="button" data-cart-qty data-index="${index}" data-delta="1" aria-label="زيادة الكمية">+</button><button type="button" class="cart-remove" data-cart-remove data-index="${index}">حذف</button></div></div>
      </article>`;
    }).join('');
  }

  function openStoreCart() {
    const modal = $('storeCartModal');
    if (!modal) return;
    renderStoreCart();
    modal.hidden = false;
    requestAnimationFrame(() => modal.classList.add('show'));
    document.body.classList.add('cart-modal-open');
    modal.querySelector('[data-cart-close]')?.focus();
  }

  function closeStoreCart() {
    const modal = $('storeCartModal');
    if (!modal) return;
    modal.classList.remove('show');
    modal.hidden = true;
    document.body.classList.remove('cart-modal-open');
  }

  function saveStoreCart(cart) {
    localStorage.setItem(shopCartKey(currentStoreId), JSON.stringify(cart));
    renderStoreCart(cart);
    try { window.dispatchEvent(new StorageEvent('storage', { key: shopCartKey(currentStoreId), newValue: JSON.stringify(cart) })); } catch (_) {}
  }

  function setupStoreCart() {
    $('storeCartLink')?.addEventListener('click', event => {
      event.preventDefault();
      openStoreCart();
    });
    const modal = $('storeCartModal');
    modal?.addEventListener('click', event => {
      if (event.target === modal) closeStoreCart();
    });
    modal?.querySelector('[data-cart-close]')?.addEventListener('click', closeStoreCart);
    modal?.querySelector('[data-cart-continue]')?.addEventListener('click', closeStoreCart);
    modal?.querySelector('#storeCartCheckout')?.addEventListener('click', () => {
      if (!readCart().length) return;
      window.location.assign(checkoutUrl());
    });
    $('storeCartItems')?.addEventListener('click', event => {
      const button = event.target.closest('[data-cart-qty], [data-cart-remove]');
      if (!button) return;
      const index = Number(button.dataset.index);
      const cart = readCart();
      if (!Number.isInteger(index) || index < 0 || index >= cart.length) return;
      if (button.hasAttribute('data-cart-remove')) cart.splice(index, 1);
      else {
        const item = cart[index];
        const quantity = Math.max(1, Number(item.qty || item.quantity) || 1) + Number(button.dataset.delta || 0);
        if (quantity <= 0) cart.splice(index, 1);
        else item.qty = item.quantity = Math.min(99, quantity);
      }
      saveStoreCart(cart);
    });
  }

  function showToast(text) {
    const toast = $('storeToast');
    if (!toast) return;
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  function addToCart(product, card) {
    if (!currentStore || !product?.id || !card) return false;
    const colors = colorsFor(product);
    const sizes = sizesFor(product);
    const maxQuantity = colors.length ? 20 : 99;
    const quantity = Math.min(maxQuantity, Math.max(1, Math.floor(Number(card.querySelector('[data-product-qty]')?.value) || 1)));
    const selectedColors = colors.length
      ? [...card.querySelectorAll('[data-piece-color]')].map(select => select.value)
      : Array(quantity).fill('-');
    if (colors.length && selectedColors.length !== quantity) {
      showToast('اختاري لونًا لكل قطعة.');
      return false;
    }
    const selectedSize = String(card.querySelector('[data-product-size]')?.value || sizes[0] || '-');
    if (sizes.length && !sizes.includes(selectedSize)) {
      showToast('اختاري مقاسًا متاحًا.');
      return false;
    }

    const unitsByColor = new Map();
    selectedColors.forEach(color => unitsByColor.set(color || colors[0] || '-', (unitsByColor.get(color || colors[0] || '-') || 0) + 1));
    const cart = readCart();
    for (const [color, qty] of unitsByColor) {
      const item = {
        id: product.id,
        productId: product.id,
        storeId: currentStore.id,
        storeName: String(currentStore.storeName || 'المتجر'),
        storeSlug: String(currentStore.slug || currentStore.id),
        name: String(product.name || 'منتج'),
        price: priceForQuantity(product, qty),
        image: String(product.imageUrl || product.image || ''),
        imageUrl: String(product.imageUrl || product.image || ''),
        category: String(product.category || ''),
        description: String(product.description || ''),
        quantity: qty,
        qty,
        size: selectedSize,
        color: color || '-'
      };
      const existing = cart.find(row => row.id === item.id
        && (row.storeId || '') === item.storeId
        && String(row.size || '-') === item.size
        && String(row.color || '-') === item.color);
      if (existing) {
        const nextQuantity = Math.min(99, Math.max(1, Number(existing.qty || existing.quantity) || 1) + qty);
        existing.qty = nextQuantity;
        existing.quantity = nextQuantity;
      } else cart.push(item);
    }

    localStorage.setItem(shopCartKey(currentStore.id), JSON.stringify(cart));
    renderStoreCart(cart);
    try { window.dispatchEvent(new StorageEvent('storage', { key: shopCartKey(currentStore.id), newValue: JSON.stringify(cart) })); } catch (_) {}
    showToast(`تمت إضافة ${quantity} قطعة من ${product.name || 'المنتج'} إلى السلة`);
    return true;
  }

  function setupAccountMenu() {
    const wrap = $('accountWrap');
    const button = $('accountButton');
    button?.addEventListener('click', () => {
      const open = !wrap.classList.contains('open');
      wrap.classList.toggle('open', open);
      button.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', event => {
      if (wrap && !wrap.contains(event.target)) {
        wrap.classList.remove('open');
        button?.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        wrap?.classList.remove('open');
        button?.setAttribute('aria-expanded', 'false');
      }
    });
    if (typeof firebase !== 'undefined' && firebase.auth) {
      firebase.auth().onAuthStateChanged(user => {
        const label = $('accountLabel');
        if (label) label.textContent = user ? 'حسابي' : 'دخول / حسابي';
      });
    }
  }

  async function init() {
    setupAccountMenu();
    setupStoreCart();
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        closeProductPreview();
        closeStoreCart();
      }
    });
    $('storeSearch')?.addEventListener('input', renderProducts);
    $('storeSort')?.addEventListener('change', renderProducts);
    window.addEventListener('storage', event => {
      if (currentStoreId && event.key === shopCartKey(currentStoreId)) renderStoreCart();
    });

    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const rawSlug = pathParts.length > 1 && pathParts[pathParts.length - 2] === 'store'
      ? pathParts[pathParts.length - 1]
      : new URLSearchParams(location.search).get('slug');
    let slug = '';
    try { slug = decodeURIComponent(rawSlug || '').trim(); }
    catch (_) { slug = String(rawSlug || '').trim(); }

    if (!slug || typeof firebase === 'undefined' || !firebase.firestore) {
      return showMessage('المتجر غير متاح', 'تعذر العثور على رابط متجر صالح.');
    }
    currentStoreId = slug;
    const cartLink = $('storeCartLink');
    if (cartLink) cartLink.href = checkoutUrl();
    updateCartCount();

    try {
      const firestore = firebase.firestore();
      const shopSnapshot = await firestore.collection('shops').doc(slug).get();
      if (!shopSnapshot.exists) return showMessage('المتجر غير متاح', 'لم يتم العثور على هذا المتجر أو أن الاشتراك متوقف.', 'fa-store-slash');

      const store = { id: shopSnapshot.id, ...shopSnapshot.data() };
      const expiry = getDate(store.expiresAt);
      if (store.active !== true || !Number.isFinite(expiry.getTime()) || expiry <= new Date()) {
        return showMessage('المتجر متوقف حاليًا', 'انتهت مدة الاشتراك أو أوقف الأدمن المتجر.');
      }

      currentStore = store;
      renderStoreBrand(store);
      const plan = window.LovaraPartnerPlans?.[store.subscriptionPlan];
      if (plan?.storeBranding || plan?.advancedStorefront) {
        if (/^#[0-9a-f]{6}$/i.test(store.themeColor || '')) {
          document.documentElement.style.setProperty('--accent', store.themeColor);
          document.documentElement.style.setProperty('--accent-soft', `${store.themeColor}1a`);
        }
        if (typeof store.announcementText === 'string' && store.announcementText.trim()) {
          $('storeAnnouncement').textContent = store.announcementText;
        }
        if (typeof store.heroButtonText === 'string' && store.heroButtonText.trim()) $('storeHeroButton').lastChild.textContent = ` ${store.heroButtonText}`;
        if (typeof store.contactButtonText === 'string' && store.contactButtonText.trim()) $('storeContactButton').textContent = store.contactButtonText;
      }
      if (plan?.advancedStorefront) {
        if (typeof store.heroTitle === 'string' && store.heroTitle.trim()) $('storeName').textContent = store.heroTitle;
        if (typeof store.heroDescription === 'string' && store.heroDescription.trim()) $('storeIntro').textContent = store.heroDescription;
      }
      const storeCart = migrateLegacyPartnerCart(store.id, String(store.slug || store.id));
      updateCartCount(storeCart);
      const productSnapshot = await firestore.collection('shops').doc(slug).collection('products').get();
      allProducts = productSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      document.title = String(store.storeName || 'المتجر').trim();
      if (!plan?.advancedStorefront || !String(store.heroTitle || '').trim()) $('storeName').textContent = store.storeName || 'المتجر';
      const storeImage = $('storeImage');
      storeImage.src = store.imageUrl || '';
      storeImage.alt = `صورة ${store.storeName || 'المتجر'}`;
      $('storeWhatsApp').href = whatsappHref(store.supportPhone, store.storeName, '');
      $('storeNavContact').href = whatsappHref(store.supportPhone, store.storeName, '');
      $('productsTitle').textContent = `تسوق منتجات ${store.storeName || 'المتجر'}`;
      startSubscriptionCountdown(expiry);
      renderCategoryFilters();
      renderProducts();
      renderProductPromos();
      message.classList.add('hidden');
      hero.classList.remove('hidden');
      content.classList.remove('hidden');
    } catch (error) {
      console.error('[LOVARA store]', error);
      showMessage('تعذر تحميل المتجر', error.code === 'permission-denied' ? 'المتجر غير متاح حاليًا.' : 'تحقق من الاتصال وحاول مرة أخرى.');
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
