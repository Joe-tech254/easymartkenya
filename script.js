(() => {
    'use strict';

    const CART_KEY = 'cart';
    const ACCOUNT_KEY = 'accountSession';
    const productsGrid = document.querySelector('.product-grid');
    const searchInput = document.getElementById('search-input');
    const categorySelect = document.getElementById('category-select');
    const viewMoreProductsButton = document.getElementById('view-more-products');
    const INITIAL_PRODUCT_LIMIT = 8;
    let showAllProducts = false;
    let products = getCatalog();
    let cart = readCart();
    let authOverlay;
    let authMode = 'login';
    let otpPendingEmail = '';
    let pendingSignupName = '';
    let pendingSignupPassword = '';
    let pendingProfilePicture = '';
    let profileEditing = false;
    let passwordResetRequest = false;
    let passwordResetEmail = '';
    let passwordResetOtpSent = false;
    let passwordResetVerified = false;
    let verifiedAdmin = false;
    let offerPopupTimer = null;
    let offerPopupOpen = false;
    let offerPopupUserEngaged = false;

    function escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, character => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[character]);
    }

    function safeImageUrl(value) {
        const url = String(value || '').trim();
        return /^(https?:\/\/|\/|\.\/|\.\.\/|data:image\/(?:png|jpeg|webp|gif);base64,)/i.test(url) ? url : '';
    }

    function getCatalog() {
        try {
            if (typeof window.getProducts === 'function') {
                const list = window.getProducts();
                if (Array.isArray(list)) return list;
            }
        } catch (error) {
            console.warn('Unable to load the product catalog:', error);
        }
        return [];
    }

    function readCart() {
        try {
            const value = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
            return Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : [];
        } catch (error) {
            return [];
        }
    }

    function saveCart() {
        try {
            localStorage.setItem(CART_KEY, JSON.stringify(cart));
        } catch (error) {
            console.warn('Unable to save the cart:', error);
        }
        window.easymartCart = cart;
        updateCartCount();
    }

    function updateCartCount() {
        cart = readCart();
        const count = cart.reduce((total, item) => total + (Number(item.quantity) || 0), 0);
        document.querySelectorAll('#cart-count').forEach(element => {
            element.textContent = String(count);
        });
        window.easymartCart = cart;
    }

    function formatPrice(price) {
        return Number(price || 0).toLocaleString('en-KE');
    }

    let normalHeroImage = '';
    let heroOffers = [];
    let activeHeroOfferIndex = 0;
    let heroOfferCountdownTimer = null;
    let heroOfferCarouselTimer = null;
    let activeOffers = [];

    function applyHeroImage(value) {
        const hero = document.querySelector('.hero');
        if (!hero || !value) return;
        try {
            const image = new URL(String(value), window.location.href);
            if (image.protocol !== 'https:' && image.origin !== window.location.origin) return;
            normalHeroImage = image.href;
            if (!heroOffers.length) hero.style.backgroundImage = `url("${image.href}")`;
        } catch (error) {
            console.warn('Unable to apply the saved hero image:', error);
        }
    }

    function clearHeroOfferDisplay() {
        const hero = document.querySelector('.hero');
        if (!hero) return;
        heroOffers = [];
        activeHeroOfferIndex = 0;
        clearInterval(heroOfferCountdownTimer);
        clearInterval(heroOfferCarouselTimer);
        hero.querySelector('.hero-offer-slider')?.remove();
        hero.classList.remove('has-offer');
        const heroText = hero.querySelector('.hero-text');
        if (heroText) heroText.style.display = '';
        hero.style.backgroundImage = normalHeroImage ? `url("${normalHeroImage}")` : '';
    }

    function updateHeroOfferCountdown() {
        const now = Date.now();
        const stillActive = heroOffers.filter(offer => Date.parse(offer.endsAt) > now);
        if (stillActive.length !== heroOffers.length) {
            heroOffers = stillActive;
            window.dispatchEvent(new Event('products:updated'));
            if (!heroOffers.length) {
                clearHeroOfferDisplay();
                return;
            }
            activeHeroOfferIndex %= heroOffers.length;
            if (heroOffers.length < 2) {
                clearInterval(heroOfferCarouselTimer);
                heroOfferCarouselTimer = null;
            }
            renderHeroOfferSlide();
        }
        const offer = heroOffers[activeHeroOfferIndex];
        const countdown = document.querySelector('.hero-offer-countdown');
        if (!countdown || !offer) return;
        const remainingSeconds = Math.max(0, Math.floor((Date.parse(offer.endsAt) - now) / 1000));
        const values = {
            days: Math.floor(remainingSeconds / 86400),
            hours: Math.floor((remainingSeconds % 86400) / 3600),
            minutes: Math.floor((remainingSeconds % 3600) / 60),
            seconds: remainingSeconds % 60
        };
        Object.entries(values).forEach(([unit, value]) => {
            const output = countdown.querySelector(`[data-countdown="${unit}"]`);
            if (output) output.textContent = String(value).padStart(2, '0');
        });
        countdown.setAttribute('aria-label', `${values.days} days, ${values.hours} hours, ${values.minutes} minutes, and ${values.seconds} seconds remaining`);
    }

    function renderHeroOfferSlide() {
        const hero = document.querySelector('.hero');
        if (!hero || !heroOffers.length) return;
        activeHeroOfferIndex = (activeHeroOfferIndex + heroOffers.length) % heroOffers.length;
        const offer = heroOffers[activeHeroOfferIndex];
        const endTime = Date.parse(offer.endsAt);
        const image = safeImageUrl(offer.image);
        if (!Number.isFinite(endTime) || endTime <= Date.now() || !image) return;

        const heroText = hero.querySelector('.hero-text');
        if (heroText) heroText.style.display = 'none';
        hero.classList.add('has-offer');
        const escapedImage = image.replace(/["\\]/g, '\\$&');
        hero.style.backgroundImage = `linear-gradient(90deg, rgba(7, 23, 16, .9) 0%, rgba(7, 23, 16, .65) 48%, rgba(7, 23, 16, .12) 100%), url("${escapedImage}")`;

        const savedAmount = Math.max(0, Number(offer.regularPrice) - Number(offer.offerPrice));
        const endLabel = new Date(endTime).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
        const discountPercent = Number(offer.regularPrice) > 0
            ? Math.round((savedAmount / Number(offer.regularPrice)) * 100)
            : 0;
        const slider = hero.querySelector('.hero-offer-slider') || document.createElement('div');
        slider.className = 'hero-offer-slider';
        const content = document.createElement('div');
        content.className = 'hero-offer-content';
        content.innerHTML = `
            <div class="hero-offer-details">
                <span class="hero-offer-badge"><i class="fas fa-bolt" aria-hidden="true"></i> Limited-time deal</span>
                <p class="hero-offer-kicker">${heroOffers.length > 1 ? `Featured deal ${activeHeroOfferIndex + 1} of ${heroOffers.length}` : 'A fresh deal, picked for you'}</p>
                <h2>${escapeHtml(offer.productName)}</h2>
                <p class="hero-offer-copy">Stock up on your favorite essentials for less. This special price is only available for a limited time.</p>
                <div class="hero-offer-price"><strong>KSH ${formatPrice(offer.offerPrice)}</strong><del>KSH ${formatPrice(offer.regularPrice)}</del></div>
                <p class="hero-offer-saving"><i class="fas fa-tag" aria-hidden="true"></i> Save KSH ${formatPrice(savedAmount)} · ${discountPercent}% off</p>
                <div class="hero-offer-deadline">
                    <p class="hero-offer-ending"><i class="fas fa-clock" aria-hidden="true"></i><span>Offer ends <time datetime="${new Date(endTime).toISOString()}">${escapeHtml(endLabel)}</time></span></p>
                    <div class="hero-offer-countdown" role="timer" aria-live="off" aria-label="Offer countdown">
                        <span class="hero-offer-countdown-unit"><strong data-countdown="days">00</strong><small>Days</small></span>
                        <span class="hero-offer-countdown-unit"><strong data-countdown="hours">00</strong><small>Hours</small></span>
                        <span class="hero-offer-countdown-unit"><strong data-countdown="minutes">00</strong><small>Minutes</small></span>
                        <span class="hero-offer-countdown-unit"><strong data-countdown="seconds">00</strong><small>Seconds</small></span>
                    </div>
                </div>
                <a class="hero-offer-cta" href="details.html" data-offer-product-id="${escapeHtml(offer.productId)}">Shop this product <i class="fas fa-arrow-right" aria-hidden="true"></i></a>
            </div>
            <div class="hero-offer-art">
                <span class="hero-offer-discount">${discountPercent}%<small>OFF</small></span>
                <img src="${escapeHtml(image)}" alt="${escapeHtml(offer.productName)}" fetchpriority="high">
                <span class="hero-offer-art-caption"><i class="fas fa-sparkles" aria-hidden="true"></i> Limited-time price</span>
            </div>
            ${heroOffers.length > 1 ? `<div class="hero-offer-slider-controls" aria-label="Offer slides">
                <button type="button" data-offer-nav="previous" aria-label="Previous offer"><i class="fas fa-chevron-left" aria-hidden="true"></i></button>
                <span>${activeHeroOfferIndex + 1} / ${heroOffers.length}</span>
                <button type="button" data-offer-nav="next" aria-label="Next offer"><i class="fas fa-chevron-right" aria-hidden="true"></i></button>
            </div>` : ''}`;
        slider.replaceChildren(content);
        if (!slider.isConnected) hero.prepend(slider);
        slider.querySelector('.hero-offer-cta')?.addEventListener('click', event => {
            event.preventDefault();
            const product = typeof window.getProducts === 'function'
                ? window.getProducts().find(item => String(item.id) === String(offer.productId))
                : null;
            openProductDetails(product || {
                id: offer.productId,
                name: offer.productName,
                price: offer.regularPrice,
                image: offer.image
            });
        });
        slider.querySelector('[data-offer-nav="previous"]')?.addEventListener('click', () => {
            activeHeroOfferIndex--;
            renderHeroOfferSlide();
        });
        slider.querySelector('[data-offer-nav="next"]')?.addEventListener('click', () => {
            activeHeroOfferIndex++;
            renderHeroOfferSlide();
        });
        updateHeroOfferCountdown();
    }

    function renderHeroOffers(offers) {
        heroOffers = (Array.isArray(offers) ? offers : offers ? [offers] : []).filter(offer =>
            offer && Number.isFinite(Date.parse(offer.endsAt)) && Date.parse(offer.endsAt) > Date.now() && safeImageUrl(offer.image)
        );
        activeHeroOfferIndex = 0;
        clearInterval(heroOfferCountdownTimer);
        clearInterval(heroOfferCarouselTimer);
        if (!heroOffers.length) {
            clearHeroOfferDisplay();
            return;
        }
        renderHeroOfferSlide();
        heroOfferCountdownTimer = setInterval(updateHeroOfferCountdown, 1000);
        if (heroOffers.length > 1) {
            heroOfferCarouselTimer = setInterval(() => {
                activeHeroOfferIndex++;
                renderHeroOfferSlide();
            }, 7000);
        }
    }

    function renderHomepageOffers(offers) {
        const container = document.getElementById('homepage-offers');
        if (!container) return;
        const products = getCatalog();
        const active = (Array.isArray(offers) ? offers : []).filter(offer =>
            offer && Date.parse(offer.endsAt) > Date.now() && safeImageUrl(offer.image)
        );
        container.innerHTML = active.length ? active.map(offer => {
            const product = products.find(item => String(item.id) === String(offer.productId));
            const name = offer.productName || product?.name || 'Special offer';
            const image = safeImageUrl(offer.image);
            return `<article class="offer-product-card" data-offer-id="${escapeHtml(offer.productId)}">
                <img src="${escapeHtml(image)}" alt="${escapeHtml(name)}" loading="lazy" decoding="async">
                <div><span class="offer-product-tag"><i class="fas fa-bolt" aria-hidden="true"></i> Limited-time offer</span>
                <h3>${escapeHtml(name)}</h3>
                <p class="offer-product-price"><strong>KSH ${formatPrice(offer.offerPrice)}</strong><del>KSH ${formatPrice(offer.regularPrice)}</del></p>
                <button type="button" class="offer-product-link" data-offer-details="${escapeHtml(offer.productId)}">Shop this deal <i class="fas fa-arrow-right" aria-hidden="true"></i></button></div>
            </article>`;
        }).join('') : '<p class="offer-empty">No active offers right now. Check back soon for our latest deals.</p>';
        container.querySelectorAll('[data-offer-details]').forEach(button => {
            button.addEventListener('click', () => {
                const product = getCatalog().find(item => String(item.id) === button.dataset.offerDetails);
                if (product) openProductDetails(product);
            });
        });
    }

    function offerPopupKey(offer) {
        return `easymartOfferPopup:${offer.id || offer.productId}:${offer.endsAt}`;
    }

    function getUnseenPopupOffers() {
        return activeOffers.filter(offer => {
            if (!offer || !safeImageUrl(offer.image)) return false;
            try { return !sessionStorage.getItem(offerPopupKey(offer)); }
            catch (error) { return true; }
        });
    }

    function scheduleOfferPopup(isFollowUp = false) {
        if (!offerPopupUserEngaged || offerPopupOpen || offerPopupTimer || !getUnseenPopupOffers().length) return;
        const delay = isFollowUp ? 35000 + Math.random() * 45000 : 12000 + Math.random() * 28000;
        offerPopupTimer = setTimeout(() => {
            offerPopupTimer = null;
            if (document.hidden) {
                scheduleOfferPopup(true);
                return;
            }
            const offers = getUnseenPopupOffers();
            if (!offers.length) return;
            showOfferPopup(offers[Math.floor(Math.random() * offers.length)]);
        }, delay);
    }

    function showOfferPopup(offer) {
        if (!offer || !safeImageUrl(offer.image) || offerPopupOpen) return;
        const key = offerPopupKey(offer);
        try { if (sessionStorage.getItem(key)) return; } catch (error) { /* Popup can still be dismissed for this page. */ }
        offerPopupOpen = true;
        const image = safeImageUrl(offer.image);
        const overlay = document.createElement('div');
        overlay.className = 'offer-popup-overlay';
        overlay.setAttribute('role', 'presentation');
        overlay.innerHTML = `<section class="offer-popup" role="dialog" aria-modal="true" aria-labelledby="offer-popup-title">
            <button class="offer-popup-close" type="button" aria-label="Close special offer">&times;</button>
            <img class="offer-popup-image" src="${escapeHtml(image)}" alt="${escapeHtml(offer.productName)}">
            <div class="offer-popup-copy"><span class="offer-product-tag"><i class="fas fa-bolt" aria-hidden="true"></i> Special offer</span>
            <h2 id="offer-popup-title">${escapeHtml(offer.productName)}</h2><p>Get this limited-time deal while it lasts.</p>
            <p class="offer-product-price"><strong>KSH ${formatPrice(offer.offerPrice)}</strong><del>KSH ${formatPrice(offer.regularPrice)}</del></p>
            <button type="button" class="offer-product-link" data-popup-shop>Shop this deal <i class="fas fa-arrow-right" aria-hidden="true"></i></button></div></section>`;
        const close = () => {
            try { sessionStorage.setItem(key, '1'); } catch (error) { /* Ignore unavailable session storage. */ }
            offerPopupOpen = false;
            overlay.remove();
            scheduleOfferPopup(true);
        };
        overlay.querySelector('.offer-popup-close').addEventListener('click', close);
        overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
        overlay.querySelector('[data-popup-shop]').addEventListener('click', () => {
            const product = getCatalog().find(item => String(item.id) === String(offer.productId));
            close();
            if (product) openProductDetails(product);
        });
        document.addEventListener('keydown', function onEscape(event) {
            if (event.key === 'Escape' && overlay.isConnected) {
                close();
                document.removeEventListener('keydown', onEscape);
            }
        });
        document.body.appendChild(overlay);
    }

    function applyOffers(offers, showPopup = false) {
        activeOffers = (Array.isArray(offers) ? offers : offers ? [offers] : []).filter(offer =>
            offer && Number.isFinite(Date.parse(offer.endsAt)) && Date.parse(offer.endsAt) > Date.now()
        );
        products = getCatalog();
        renderProducts();
        renderHomepageOffers(activeOffers);
        if (document.querySelector('.hero')) renderHeroOffers(activeOffers);
        if (offerPopupTimer) {
            clearTimeout(offerPopupTimer);
            offerPopupTimer = null;
        }
        scheduleOfferPopup();
    }

    function loadHeroOffer() {
        const registerEngagement = () => {
            if (offerPopupUserEngaged) return;
            offerPopupUserEngaged = true;
            document.removeEventListener('pointerdown', registerEngagement);
            document.removeEventListener('keydown', registerEngagement);
            document.removeEventListener('scroll', registerEngagement);
            scheduleOfferPopup();
        };
        document.addEventListener('pointerdown', registerEngagement, { once: true, passive: true });
        document.addEventListener('keydown', registerEngagement, { once: true });
        document.addEventListener('scroll', registerEngagement, { once: true, passive: true });
        window.addEventListener('hero-offer:updated', event => applyOffers(event.detail?.offers ?? event.detail?.offer, true));
        window.addEventListener('products:updated', () => {
            products = getCatalog();
            renderProducts();
            renderHomepageOffers(activeOffers);
        });
        if (!window.EasyMartDB?.getHeroOffers) return;
        window.EasyMartDB.getHeroOffers().then(offers => applyOffers(offers, true)).catch(error => {
            console.warn('Unable to load the current offer:', error.message);
            applyOffers(window.EasyMartDB.getActiveHeroOffers?.() || [], true);
        });
    }

    function renderProducts() {
        if (!productsGrid) return;
        const query = (searchInput?.value || '').trim().toLocaleLowerCase();
        const category = categorySelect?.value || '';
        const filtered = products.filter(product => {
            const searchable = [product.name, product.category, product.size, product.description]
                .join(' ').toLocaleLowerCase();
            return (!query || searchable.includes(query)) && (!category || product.category === category);
        });

        if (!filtered.length) {
            productsGrid.innerHTML = '<p class="no-products" role="status">No products match your search. Try another name or category.</p>';
            if (viewMoreProductsButton) viewMoreProductsButton.hidden = true;
            return;
        }

        const visibleProducts = showAllProducts ? filtered : filtered.slice(0, INITIAL_PRODUCT_LIMIT);
        if (viewMoreProductsButton) {
            const hasMore = filtered.length > INITIAL_PRODUCT_LIMIT;
            viewMoreProductsButton.hidden = !hasMore;
            viewMoreProductsButton.setAttribute('aria-expanded', String(showAllProducts));
            viewMoreProductsButton.textContent = showAllProducts ? 'View fewer products' : 'View more products';
        }

        productsGrid.innerHTML = visibleProducts.map(product => {
            const image = safeImageUrl(product.image);
            return `
                <article class="card" data-product-id="${escapeHtml(product.id)}" role="link" tabindex="0" aria-label="View details for ${escapeHtml(product.name)}">
                    <img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" loading="lazy" decoding="async">
                    <h3>${escapeHtml(product.name)}</h3>
                    <p>${escapeHtml(product.size || '')}</p>
                    <h2>KSH ${formatPrice(product.price)}${product.offerPrice ? ` <del class="product-regular-price">KSH ${formatPrice(product.regularPrice)}</del>` : ''}</h2>
                    <button type="button" class="product-add-btn" data-action="add">Add to Cart</button>
                    <button type="button" class="details-btn" data-action="details">View Details</button>
                </article>`;
        }).join('');
    }

    function addToCart(productOrId, quantity = 1, selectedOption = null) {
        const product = typeof productOrId === 'object'
            ? productOrId
            : products.find(item => String(item.id) === String(productOrId));
        if (!product) return false;

        const stock = Math.max(0, Number(product.stock) || 0);
        quantity = Math.max(1, Math.min(99, Number.parseInt(quantity, 10) || 1));
        const chosenSize = selectedOption?.size || product.size || '';
        const chosenPrice = Number(selectedOption?.price ?? product.price) || 0;
        if (stock <= 0) {
            alert(`${product.name} is currently out of stock.`);
            return false;
        }

        cart = readCart();
        const quantityAlreadyInCart = cart.filter(item =>
            (item.id != null && String(item.id) === String(product.id)) || (item.id == null && item.product === product.name)
        ).reduce((total, item) => total + (Number(item.quantity) || 0), 0);
        if (quantityAlreadyInCart + quantity > stock) {
            alert(`Sorry, only ${stock} ${product.name} available across all sizes.`);
            return false;
        }
        const existing = cart.find(item =>
            ((item.id != null && String(item.id) === String(product.id)) || (item.id == null && item.product === product.name)) &&
            String(item.size || '') === String(chosenSize)
        );
        if (existing) {
            if ((Number(existing.quantity) || 0) + quantity > stock) {
                alert(`Sorry, only ${stock} ${product.name} available.`);
                return false;
            }
            existing.quantity = (Number(existing.quantity) || 0) + quantity;
            existing.id = product.id;
            existing.price = chosenPrice;
            existing.size = chosenSize;
            existing.image = product.image || '';
        } else {
            cart.push({
                id: product.id,
                product: product.name,
                price: chosenPrice,
                quantity,
                size: chosenSize,
                image: product.image || ''
            });
        }

        saveCart();
        return true;
    }

    function openProductDetails(product) {
        try {
            localStorage.setItem('productDetail', JSON.stringify(product));
            window.location.href = 'details.html';
        } catch (error) {
            alert('Unable to open these product details. Please try again.');
        }
    }

    function readAccount() {
        try {
            return JSON.parse(localStorage.getItem(ACCOUNT_KEY) || 'null');
        } catch (error) {
            return null;
        }
    }

    function profilePictureStorageKey(email) {
        return `easymartProfilePicture:${String(email || '').trim().toLowerCase()}`;
    }

    function readStoredProfilePicture(email) {
        try {
            return localStorage.getItem(profilePictureStorageKey(email)) || '';
        } catch (error) {
            return '';
        }
    }

    function resizeProfilePicture(file) {
        return new Promise((resolve, reject) => {
            if (!file) return resolve('');
            if (!file.type.startsWith('image/')) return reject(new Error('Choose an image file for your profile picture.'));
            if (file.size > 8 * 1024 * 1024) return reject(new Error('Choose an image smaller than 8 MB.'));
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Unable to read that image. Please choose another.'));
            reader.onload = () => {
                const image = new Image();
                image.onerror = () => reject(new Error('That image could not be opened.'));
                image.onload = () => {
                    const maxSize = 256;
                    const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.max(1, Math.round(image.width * scale));
                    canvas.height = Math.max(1, Math.round(image.height * scale));
                    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL('image/jpeg', 0.78));
                };
                image.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    function updateProfileIcon() {
        const account = readAccount();
        document.querySelectorAll('.profile').forEach(profile => {
            const picture = safeImageUrl(account?.profilePicture || account?.avatar_url);
            profile.innerHTML = account && picture
                ? `<img class="profile-avatar" src="${escapeHtml(picture)}" alt="">`
                : '<i class="fas fa-user" aria-hidden="true"></i>';
            profile.setAttribute('aria-label', account ? 'Open your account' : 'Sign in or create an account');
            profile.title = account ? `Account: ${account.name || account.email || 'signed in'}` : 'Sign in or create an account';
        });
        updateAdminVisibility();
    }

    function updateAdminVisibility() {
        const isAdmin = verifiedAdmin && readAccount()?.role === 'admin';
        document.querySelectorAll('a[href="admin.html"]').forEach(link => {
            link.hidden = !isAdmin;
            link.style.display = isAdmin ? '' : 'none';
            link.setAttribute('aria-hidden', String(!isAdmin));
        });
    }

    function refreshAccountFromAuth() {
        if (!window.EasyMartDB?.getCurrentUser) return;
        window.EasyMartDB.getCurrentUser().then(async user => {
            verifiedAdmin = user?.app_metadata?.role === 'admin';
            if (!user) {
                localStorage.removeItem(ACCOUNT_KEY);
            } else {
                const metadata = user.user_metadata || {};
                let profile = null;
                try { profile = await window.EasyMartDB.getUserProfile?.(); } catch (error) { /* Keep Auth metadata as a fallback if profile lookup is unavailable. */ }
                let profilePicture = profile?.avatar_url || readStoredProfilePicture(user.email) || metadata.avatar_url || '';
                if (!profile?.avatar_url && profilePicture.startsWith('data:image/') && window.EasyMartDB.uploadUserProfilePicture) {
                    profilePicture = await window.EasyMartDB.uploadUserProfilePicture(profilePicture);
                    try { localStorage.removeItem(profilePictureStorageKey(user.email)); } catch (error) { /* The database copy is already saved. */ }
                }
                localStorage.setItem(ACCOUNT_KEY, JSON.stringify({
                    email: user.email || '',
                    name: profile?.full_name || metadata.full_name || metadata.name || user.email || 'Easymart customer',
                    profilePicture,
                    role: user.app_metadata?.role === 'admin' ? 'admin' : 'customer'
                }));
            }
            updateProfileIcon();
        }).catch(() => {
            // Keep the UI usable when Supabase is temporarily unavailable; admin access remains hidden.
            verifiedAdmin = false;
            const account = readAccount();
            if (account?.role === 'admin') {
                account.role = 'customer';
                localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
            }
            updateProfileIcon();
        });
    }

    function ensureAuthOverlay() {
        if (authOverlay) return authOverlay;
        authOverlay = document.createElement('div');
        authOverlay.className = 'auth-overlay';
        authOverlay.hidden = true;
        authOverlay.innerHTML = '<section class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title"></section>';
        document.body.appendChild(authOverlay);
        authOverlay.addEventListener('click', event => {
            if (event.target === authOverlay) closeAuthModal();
        });
        authOverlay.addEventListener('submit', handleAuthSubmit);
        authOverlay.addEventListener('click', handleAuthClick);
        authOverlay.addEventListener('change', handleAuthChange);
        authOverlay.addEventListener('input', handleOtpInput);
        authOverlay.addEventListener('keydown', handleOtpKeydown);
        authOverlay.addEventListener('paste', handleOtpPaste);
        return authOverlay;
    }

    function authMessage(message = '', isError = false) {
        const element = authOverlay?.querySelector('#auth-message');
        if (!element) return;
        element.textContent = message;
        element.style.color = isError ? '#c62828' : '#087c47';
        element.setAttribute('role', isError ? 'alert' : 'status');
    }

    async function handleAuthChange(event) {
        if (event.target.id !== 'profile-photo-input') return;
        const file = event.target.files?.[0];
        if (!file) return;
        try {
            pendingProfilePicture = await resizeProfilePicture(file);
            const preview = authOverlay.querySelector('#profile-photo-preview');
            preview.src = pendingProfilePicture;
            preview.hidden = false;
            authOverlay.querySelector('#profile-photo-label').textContent = file.name;
            authMessage('Profile picture selected.');
        } catch (error) {
            pendingProfilePicture = '';
            event.target.value = '';
            authMessage(error.message, true);
        }
    }

    function otpCodeInputMarkup(label) {
        const digits = Array.from({ length: 6 }, (_, index) => `
            <input class="otp-digit" type="text" inputmode="numeric" pattern="[0-9]" maxlength="1"
                autocomplete="${index === 0 ? 'one-time-code' : 'off'}" aria-label="Digit ${index + 1} of 6" required>`).join('');
        return `<label class="auth-input-group otp-entry"><span>${label}</span>
            <div class="otp-code-inputs" role="group" aria-label="${label}">${digits}</div>
            <input class="otp-code-value" type="hidden" name="token" value=""></label>`;
    }

    function syncOtpCode(group) {
        const value = [...group.querySelectorAll('.otp-digit')].map(input => input.value).join('');
        group.querySelector('[name="token"]').value = value;
    }

    function handleOtpInput(event) {
        const input = event.target.closest('.otp-digit');
        if (!input) return;
        const group = input.closest('.otp-entry');
        const fields = [...group.querySelectorAll('.otp-digit')];
        const index = fields.indexOf(input);
        const digits = input.value.replace(/\\D/g, '');

        if (digits.length > 1) {
            [...digits].slice(0, fields.length - index).forEach((digit, offset) => {
                fields[index + offset].value = digit;
            });
            fields[Math.min(index + digits.length, fields.length - 1)]?.focus();
        } else {
            input.value = digits.slice(-1);
            if (input.value) fields[index + 1]?.focus();
        }
        syncOtpCode(group);
    }

    function handleOtpKeydown(event) {
        const input = event.target.closest('.otp-digit');
        if (!input) return;
        const fields = [...input.closest('.otp-entry').querySelectorAll('.otp-digit')];
        const index = fields.indexOf(input);
        if (event.key === 'ArrowLeft' && fields[index - 1]) {
            event.preventDefault();
            fields[index - 1].focus();
        } else if (event.key === 'ArrowRight' && fields[index + 1]) {
            event.preventDefault();
            fields[index + 1].focus();
        } else if (event.key === 'Backspace' && !input.value && fields[index - 1]) {
            event.preventDefault();
            fields[index - 1].value = '';
            fields[index - 1].focus();
            syncOtpCode(input.closest('.otp-entry'));
        }
    }

    function handleOtpPaste(event) {
        const input = event.target.closest('.otp-digit');
        if (!input) return;
        const digits = event.clipboardData?.getData('text').replace(/\\D/g, '');
        if (!digits) return;
        event.preventDefault();
        const group = input.closest('.otp-entry');
        const fields = [...group.querySelectorAll('.otp-digit')];
        const index = fields.indexOf(input);
        [...digits].slice(0, fields.length - index).forEach((digit, offset) => {
            fields[index + offset].value = digit;
        });
        fields[Math.min(index + digits.length, fields.length - 1)]?.focus();
        syncOtpCode(group);
    }

    function renderAuthModal() {
        const modal = ensureAuthOverlay().querySelector('.auth-modal');
        const account = readAccount();
        const profilePicture = safeImageUrl(account?.profilePicture || account?.avatar_url);
        if (account && !otpPendingEmail) {
            modal.classList.remove('is-otp-step', 'auth-split', 'signup-mode');
            modal.innerHTML = `
                <button class="auth-close" type="button" data-auth-action="close" aria-label="Close">&times;</button>
                <div class="auth-modal-header"><i class="fas fa-circle-user account-icon"></i><h2 id="auth-title">Your account</h2><p>Welcome to Easymart.</p></div>
                ${profileEditing ? `
                    <form class="account-edit-form" id="profile-edit-form" data-form="profile-edit">
                        <label for="profile-name">Full name</label>
                        <input id="profile-name" name="name" type="text" autocomplete="name" maxlength="100" value="${escapeHtml(account.name || '')}" required>
                        <label class="profile-photo-upload" for="profile-photo-input">
                            <i class="fas fa-camera" aria-hidden="true"></i>
                            <span id="profile-photo-label">Change profile picture <small>(optional)</small></span>
                            <input id="profile-photo-input" name="profilePicture" type="file" accept="image/*" aria-label="Change profile picture">
                            <img id="profile-photo-preview" src="${escapeHtml(safeImageUrl(account.profilePicture || account.avatar_url))}" alt="Profile picture preview" ${account.profilePicture || account.avatar_url ? '' : 'hidden'}>
                        </label>
                        <div class="account-edit-actions">
                            <button class="auth-btn" type="submit">Save changes</button>
                            <button class="auth-resend-btn" type="button" data-auth-action="cancel-profile-edit">Cancel</button>
                        </div>
                    </form>` : `
                    <section class="account-view-card" aria-label="Account profile">
                        <div class="account-view-topline"><span><i class="fas fa-shield-halved" aria-hidden="true"></i> Account overview</span><span class="account-view-status">${account.role === 'admin' ? 'Administrator' : 'Active'}</span></div>
                        <div class="account-view-identity">
                            <div class="account-view-avatar">
                                ${profilePicture
                                    ? `<img src="${escapeHtml(profilePicture)}" alt="${escapeHtml(account.name || 'Your')} profile picture">`
                                    : '<i class="fas fa-user" aria-hidden="true"></i>'}
                            </div>
                            <div class="account-view-copy">
                                <span class="account-view-eyebrow">WELCOME BACK</span>
                                <h3>${escapeHtml(account.name || 'Easymart customer')}</h3>
                                <p>${escapeHtml(account.email || '')}</p>
                            </div>
                        </div>
                    </section>
                    <section class="account-details account-view-details" aria-label="Account details">
                        <h3>Personal information</h3>
                        <div><span class="account-detail-label"><i class="fas fa-user" aria-hidden="true"></i> Full name</span><strong>${escapeHtml(account.name || 'Easymart customer')}</strong></div>
                        <div><span class="account-detail-label"><i class="fas fa-envelope" aria-hidden="true"></i> Email address</span><strong>${escapeHtml(account.email || '')}</strong></div>
                    </section>
                    <button class="auth-btn account-edit-trigger" type="button" data-auth-action="edit-profile"><i class="fas fa-user-pen" aria-hidden="true"></i> Edit profile</button>`}
                <p id="auth-message" aria-live="polite"></p>
                <button class="account-logout-btn" type="button" data-auth-action="logout"><i class="fas fa-sign-out-alt"></i> Sign out</button>`;
            return;
        }

        if (passwordResetRequest) {
            modal.classList.remove('auth-split', 'signup-mode', 'is-otp-step');
            let recoveryStep = `
                <form class="auth-form active password-reset-request-form" data-form="password-reset-request">
                    <label class="auth-input-group"><span>Email address</span><input name="email" type="email" autocomplete="email" placeholder="you@example.com" value="${escapeHtml(passwordResetEmail)}" required></label>
                    <button class="auth-btn" type="submit">Send verification code</button>
                </form>`;
            let recoveryDescription = 'Enter the email address linked to your account and we’ll send you a 6-digit verification code.';
            if (passwordResetOtpSent && !passwordResetVerified) {
                recoveryDescription = `Enter the 6-digit code sent to <strong>${escapeHtml(passwordResetEmail)}</strong>.`;
                recoveryStep = `
                    <form class="auth-form active" data-form="password-reset-otp">
                        ${otpCodeInputMarkup('Email verification code')}
                        <button class="auth-btn" type="submit">Verify code</button>
                    </form>
                    <button class="auth-resend-btn" type="button" data-auth-action="resend-password-reset-otp">Resend code</button>
                    <button class="auth-resend-btn" type="button" data-auth-action="change-password-reset-email">Use a different email</button>`;
            } else if (passwordResetVerified) {
                recoveryDescription = 'Your email is verified. Choose a new password for your account.';
                recoveryStep = `
                    <form class="auth-form active" data-form="password-reset-update">
                        <label class="auth-input-group"><span>New password</span><input name="password" type="password" autocomplete="new-password" minlength="6" placeholder="At least 6 characters" required></label>
                        <label class="auth-input-group"><span>Confirm new password</span><input name="confirmPassword" type="password" autocomplete="new-password" minlength="6" placeholder="Enter your password again" required></label>
                        <button class="auth-btn" type="submit">Update password</button>
                    </form>`;
            }
            modal.innerHTML = `
                <button class="auth-close" type="button" data-auth-action="close" aria-label="Close">&times;</button>
                <div class="auth-modal-header"><i class="fas fa-envelope-circle-check account-icon" aria-hidden="true"></i><h2 id="auth-title">Reset your password</h2><p>${recoveryDescription}</p></div>
                ${recoveryStep}
                <button class="auth-resend-btn" type="button" data-auth-action="back-to-login"><i class="fas fa-arrow-left" aria-hidden="true"></i> Back to sign in</button>
                <p id="auth-message" aria-live="polite"></p>`;
            return;
        }

        if (otpPendingEmail) {
            modal.classList.remove('auth-split', 'signup-mode');
            modal.classList.add('is-otp-step');
            modal.innerHTML = `
                <button class="auth-close" type="button" data-auth-action="close" aria-label="Close">&times;</button>
                <div class="auth-modal-header">
                    <i class="fas fa-envelope-circle-check account-icon" aria-hidden="true"></i>
                    <h2 id="auth-title">Verify your email</h2>
                    <p>Enter the 6-digit code we sent to <strong>${escapeHtml(otpPendingEmail)}</strong>.</p>
                </div>
                <form class="auth-form active" id="signup-otp-form" data-form="signup-otp">
                    ${otpCodeInputMarkup('Email verification code')}
                    <button class="auth-btn" type="submit">Verify email</button>
                </form>
                <p class="otp-help">Check your inbox and spam folder. The code expires after a short time.</p>
                <button class="auth-resend-btn" type="button" data-auth-action="resend-signup-otp">Resend code</button>
                <button class="auth-resend-btn" type="button" data-auth-action="change-signup-email">Use a different email</button>
                <p id="auth-message" aria-live="polite"></p>`;
            return;
        }

        modal.classList.add('auth-split');
        modal.classList.toggle('signup-mode', authMode === 'signup');
        modal.classList.remove('is-otp-step');
        modal.innerHTML = `
            <button class="auth-close" type="button" data-auth-action="close" aria-label="Close">&times;</button>
            <section class="auth-brand-panel" aria-live="polite">
                <span class="auth-brand-mark"><i class="fas fa-leaf" aria-hidden="true"></i> Easymart</span>
                <div class="auth-brand-copy auth-welcome-login">
                    <span class="auth-brand-kicker">GOOD FOOD. GOOD DAYS.</span>
                    <h2>Hello, Friend!</h2>
                    <p>Enter your personal details and start your journey with us.</p>
                    <button class="auth-ghost-btn" type="button" data-auth-mode="signup">Sign Up</button>
                </div>
                <div class="auth-brand-copy auth-welcome-signup">
                    <span class="auth-brand-kicker">WELCOME BACK</span>
                    <h2>Welcome Back!</h2>
                    <p>To keep connected with us, please log in with your personal info.</p>
                    <button class="auth-ghost-btn" type="button" data-auth-mode="login">Sign In</button>
                </div>
                <div class="auth-brand-basket" aria-hidden="true"><i class="fas fa-basket-shopping"></i></div>
                <span class="auth-brand-foot"><i class="fas fa-circle-check"></i> Freshness you can count on</span>
            </section>
            <section class="auth-form-panel auth-login-panel" aria-label="Sign in">
                <div class="auth-content">
                    <span style="color:black" class="auth-brand-kicker">YOUR FRESH START</span>
                    <h2 class="auth-form-title" id="auth-title">Sign In</h2>
                    <button class="google-auth-btn" type="button" data-auth-action="google">
                        <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z"/><path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.9 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3c1.6-4.9 6.1-8.5 11.4-8.5Z"/></svg>
                        Continue with Google
                    </button>
                    <div class="auth-divider"><span>or use your email</span></div>
                    <form class="auth-form ${authMode === 'login' ? 'active' : ''}" id="login-form" data-form="login">
                        <label class="auth-input-group"><span>Email address</span><input name="email" type="email" autocomplete="email" placeholder="you@example.com" required></label>
                        <label class="auth-input-group"><span>Password</span><span class="auth-password-wrap"><input name="password" type="password" autocomplete="current-password" placeholder="Enter your password" required><button class="password-visibility" type="button" data-auth-action="toggle-password" aria-label="Show password"><i class="fas fa-eye" aria-hidden="true"></i></button></span></label>
                        <button class="auth-forgot-link" type="button" data-auth-action="forgot-password">Forgot your password?</button>
                        <button class="auth-btn" type="submit">Sign In</button>
                    </form>
                </div>
            </section>
            <section class="auth-form-panel auth-signup-panel" aria-label="Create account">
                <div class="auth-content">
                    <span style="color:black;" class="auth-brand-kicker">JOIN THE FRESH SIDE</span>
                    <h2 class="auth-form-title">Create Account</h2>
                    <button class="google-auth-btn" type="button" data-auth-action="google">
                        <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z"/><path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.9 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3c1.6-4.9 6.1-8.5 11.4-8.5Z"/></svg>
                        Sign up with Google
                    </button>
                    <div class="auth-divider"><span>or register with email</span></div>
                    <form class="auth-form ${authMode === 'signup' ? 'active' : ''}" id="signup-form" data-form="signup">
                        <label class="auth-input-group"><span>Full name</span><input name="name" type="text" autocomplete="name" placeholder="Your full name" required></label>
                        <label class="auth-input-group"><span>Email address</span><input name="email" type="email" autocomplete="email" placeholder="you@example.com" required></label>
                        <label class="auth-input-group"><span>Password</span><span class="auth-password-wrap"><input name="password" type="password" autocomplete="new-password" minlength="6" placeholder="At least 6 characters" required><button class="password-visibility" type="button" data-auth-action="toggle-password" aria-label="Show password"><i class="fas fa-eye" aria-hidden="true"></i></button></span></label>
                        <label class="profile-photo-upload" for="profile-photo-input"><i class="fas fa-camera" aria-hidden="true"></i><span id="profile-photo-label">Add a profile photo <small>(optional)</small></span><input id="profile-photo-input" name="profilePicture" type="file" accept="image/*" aria-label="Choose profile picture"><img id="profile-photo-preview" alt="Profile picture preview" hidden></label>
                        <button class="auth-btn" type="submit">Sign Up</button>
                        <p class="otp-help">We’ll email you a 6-digit code to verify your address.</p>
                    </form>
                </div>
            </section>
            <p id="auth-message" class="auth-global-message" aria-live="polite"></p>
            <p class="auth-privacy-note"><i class="fas fa-lock" aria-hidden="true"></i> Your details stay private and secure.</p>`;
    }

    function openAuthModal(mode = 'login') {
        authMode = mode === 'signup' ? 'signup' : 'login';
        profileEditing = false;
        pendingProfilePicture = '';
        passwordResetRequest = false;
        passwordResetOtpSent = false;
        passwordResetVerified = false;
        renderAuthModal();
        authOverlay.hidden = false;
        document.body.style.overflow = 'hidden';
        authOverlay.querySelector('input')?.focus();
    }

    function closeAuthModal() {
        if (!authOverlay) return;
        authOverlay.hidden = true;
        document.body.style.overflow = '';
    }

    function setAuthBusy(form, busy) {
        form?.querySelectorAll('button').forEach(button => { button.disabled = busy; });
    }

    async function finishSignIn(user, options = {}) {
        const metadata = user?.user_metadata || {};
        const email = user?.email || '';
        const localPicture = readStoredProfilePicture(email);
        const stagedPicture = pendingProfilePicture || (localPicture.startsWith('data:image/') ? localPicture : '');
        let profile = null;
        try { profile = await window.EasyMartDB.getUserProfile?.(); } catch (error) { /* Auth metadata remains a fallback if the profile table is unavailable. */ }
        let profilePicture = profile?.avatar_url || metadata.avatar_url || localPicture;
        if (stagedPicture) {
            if (typeof window.EasyMartDB.uploadUserProfilePicture !== 'function') {
                throw new Error('Profile-picture storage is unavailable. Apply the latest Supabase schema and try again.');
            }
            profilePicture = await window.EasyMartDB.uploadUserProfilePicture(stagedPicture);
            try { localStorage.removeItem(profilePictureStorageKey(email)); } catch (error) { /* The database copy is already saved. */ }
        }
        const account = {
            email,
            name: profile?.full_name || metadata.full_name || metadata.name || email || 'Easymart customer',
            profilePicture,
            role: user?.app_metadata?.role === 'admin' ? 'admin' : 'customer'
        };
        pendingProfilePicture = '';
        verifiedAdmin = account.role === 'admin';
        localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
        updateProfileIcon();
        closeAuthModal();
        window.dispatchEvent(new CustomEvent('easymart:auth-changed'));

        if (account.role === 'admin' && typeof window.showAdminDashboard === 'function') {
            try {
                await window.showAdminDashboard();
            } catch (error) {
                localStorage.removeItem(ACCOUNT_KEY);
                verifiedAdmin = false;
                updateProfileIcon();
                document.getElementById('admin-error')?.replaceChildren(document.createTextNode(error.message));
                openAuthModal('login');
            }
        } else if (options.showLatestOrder && account.role === 'customer'
            && window.location.pathname.split('/').pop() !== 'cart.html') {
            window.location.assign(new URL('cart.html?showOrder=1', window.location.href).href);
        }
    }

    async function handleAuthSubmit(event) {
        const form = event.target.closest('form[data-form]');
        if (!form) return;
        event.preventDefault();
        if (!window.EasyMartDB) {
            authMessage('Account services are unavailable. Check the Supabase configuration and try again.', true);
            return;
        }
        const values = Object.fromEntries(new FormData(form));
        setAuthBusy(form, true);
        authMessage('Please wait…');
        try {
            if (form.dataset.form === 'password-reset-request') {
                passwordResetEmail = String(values.email || '').trim().toLowerCase();
                await window.EasyMartDB.sendCustomOtp(passwordResetEmail);
                passwordResetOtpSent = true;
                renderAuthModal();
                authOverlay.querySelector('[data-form="password-reset-otp"] .otp-digit')?.focus();
                authMessage('If an account exists for that email, a verification code is on its way. Check your inbox and spam folder.');
            } else if (form.dataset.form === 'password-reset-otp') {
                const token = String(values.token || '').trim();
                if (!/^\d{6}$/.test(token)) throw new Error('Enter the 6-digit code from your email.');
                await window.EasyMartDB.verifyPasswordResetOtp(passwordResetEmail, token);
                passwordResetVerified = true;
                renderAuthModal();
                authOverlay.querySelector('[data-form="password-reset-update"] [name="password"]')?.focus();
                authMessage('Your email is verified. You can now choose a new password.');
            } else if (form.dataset.form === 'password-reset-update') {
                const password = String(values.password || '');
                if (password !== String(values.confirmPassword || '')) throw new Error('Your passwords do not match.');
                await window.EasyMartDB.updatePassword(password);
                passwordResetRequest = false;
                passwordResetOtpSent = false;
                passwordResetVerified = false;
                passwordResetEmail = '';
                await window.EasyMartDB.signOut();
                renderAuthModal();
                authMessage('Your password has been updated. Sign in with your new password.');
            } else if (form.dataset.form === 'signup-otp') {
                const token = String(values.token || '').trim();
                if (!/^\d{6}$/.test(token)) throw new Error('Enter the 6-digit code from your email.');
                await window.EasyMartDB.verifyCustomOtp(otpPendingEmail, token);
                const email = otpPendingEmail;
                const name = pendingSignupName;
                const password = pendingSignupPassword;
                if (!name || !password) throw new Error('Your signup details are missing. Please start signup again.');

                const result = await window.EasyMartDB.signUp(name, email, password);
                const user = result?.session
                    ? (await window.EasyMartDB.getCurrentUser()) || result.user
                    : await window.EasyMartDB.signIn(email, password);
                otpPendingEmail = '';
                pendingSignupName = '';
                pendingSignupPassword = '';
                await finishSignIn(user);
            } else if (form.dataset.form === 'profile-edit') {
                if (typeof window.EasyMartDB.updateUserProfile !== 'function') {
                    throw new Error('Profile editing is unavailable. Please refresh and try again.');
                }
                const account = readAccount();
                if (!account?.email) throw new Error('Your account session could not be found. Please sign in again.');
                let savedPicture = account.profilePicture || '';
                if (pendingProfilePicture) {
                    if (typeof window.EasyMartDB.uploadUserProfilePicture !== 'function') {
                        throw new Error('Profile-picture storage is unavailable. Apply the latest Supabase schema and try again.');
                    }
                    savedPicture = await window.EasyMartDB.uploadUserProfilePicture(pendingProfilePicture);
                    try { localStorage.removeItem(profilePictureStorageKey(account.email)); } catch (error) { /* The database copy is already saved. */ }
                }
                const user = await window.EasyMartDB.updateUserProfile(values.name);
                const metadata = user?.user_metadata || {};
                account.name = metadata.full_name || metadata.name || values.name.trim();
                account.profilePicture = savedPicture || metadata.avatar_url || '';
                account.role = user?.app_metadata?.role === 'admin' ? 'admin' : 'customer';
                pendingProfilePicture = '';
                profileEditing = false;
                localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
                updateProfileIcon();
                renderAuthModal();
                authMessage('Your profile has been updated.');
            } else if (form.dataset.form === 'login') {
                const isAdminPage = Boolean(document.getElementById('admin-login'));
                const user = isAdminPage
                    ? await window.EasyMartDB.signInAdmin(values.email.trim(), values.password)
                    : await window.EasyMartDB.signIn(values.email.trim(), values.password);
                const verifiedUser = await window.EasyMartDB.getCurrentUser();
                await finishSignIn(verifiedUser || user, { showLatestOrder: true });
            } else if (form.dataset.form === 'signup') {
                const pictureFile = values.profilePicture;
                pendingProfilePicture = pictureFile && pictureFile.size
                    ? await resizeProfilePicture(pictureFile)
                    : pendingProfilePicture;
                const email = values.email.trim().toLowerCase();
                otpPendingEmail = email;
                pendingSignupName = values.name.trim();
                pendingSignupPassword = values.password;
                renderAuthModal();
                authOverlay.querySelector('#signup-otp-form .otp-digit')?.focus();
                try {
                    await window.EasyMartDB.sendCustomOtp(email);
                    authMessage('A verification code has been sent to your email.');
                } catch (error) {
                    authMessage(error.message || 'Could not send the verification code. Use Resend code to try again.', true);
                }
            }
        } catch (error) {
            authMessage(error.message || 'Unable to complete your request. Please try again.', true);
        } finally {
            setAuthBusy(form, false);
        }
    }

    async function handleAuthClick(event) {
        const modeButton = event.target.closest('[data-auth-mode]');
        if (modeButton) {
            authMode = modeButton.dataset.authMode;
            if (authMode !== 'signup') pendingProfilePicture = '';
            const modal = authOverlay.querySelector('.auth-modal');
            modal.classList.toggle('signup-mode', authMode === 'signup');
            modal.querySelector('#login-form')?.classList.toggle('active', authMode === 'login');
            modal.querySelector('#signup-form')?.classList.toggle('active', authMode === 'signup');
            return;
        }
        const actionButton = event.target.closest('[data-auth-action]');
        if (!actionButton) return;
        const action = actionButton.dataset.authAction;
        if (action === 'toggle-password') {
            const input = actionButton.closest('.auth-password-wrap')?.querySelector('input');
            if (input) {
                const showing = input.type === 'password';
                input.type = showing ? 'text' : 'password';
                actionButton.setAttribute('aria-label', showing ? 'Hide password' : 'Show password');
                actionButton.innerHTML = `<i class="fas fa-eye${showing ? '-slash' : ''}" aria-hidden="true"></i>`;
            }
            return;
        }
        if (action === 'forgot-password') {
            passwordResetEmail = authOverlay.querySelector('#login-form [name="email"]')?.value.trim() || '';
            passwordResetRequest = true;
            passwordResetOtpSent = false;
            passwordResetVerified = false;
            renderAuthModal();
            authOverlay.querySelector('#password-reset-request-form [name="email"]')?.focus();
            return;
        }
        if (action === 'back-to-login') {
            passwordResetRequest = false;
            passwordResetOtpSent = false;
            passwordResetVerified = false;
            passwordResetEmail = '';
            renderAuthModal();
            authOverlay.querySelector('#login-form [name="email"]')?.focus();
            return;
        }
        if (action === 'change-password-reset-email') {
            passwordResetOtpSent = false;
            passwordResetVerified = false;
            renderAuthModal();
            authOverlay.querySelector('[data-form="password-reset-request"] [name="email"]')?.focus();
            return;
        }
        if (action === 'resend-password-reset-otp') {
            actionButton.disabled = true;
            try {
                await window.EasyMartDB.sendCustomOtp(passwordResetEmail);
                authMessage('A new verification code has been sent.');
            } catch (error) {
                authMessage(error.message || 'Unable to resend the code. Please try again.', true);
            } finally {
                if (actionButton.isConnected) actionButton.disabled = false;
            }
            return;
        }
        if (action === 'close') closeAuthModal();
        if (action === 'change-signup-email') {
            otpPendingEmail = '';
            pendingSignupName = '';
            pendingSignupPassword = '';
            authMode = 'signup';
            renderAuthModal();
            authOverlay.querySelector('#signup-form [name="email"]')?.focus();
            return;
        }
        if (action === 'resend-signup-otp') {
            actionButton.disabled = true;
            try {
                await window.EasyMartDB.sendCustomOtp(otpPendingEmail);
                authMessage('A new verification code has been sent.');
            } catch (error) {
                authMessage(error.message || 'Unable to resend the code. Please try again.', true);
            } finally {
                if (actionButton.isConnected) actionButton.disabled = false;
            }
            return;
        }
        if (action === 'edit-profile') {
            profileEditing = true;
            pendingProfilePicture = '';
            renderAuthModal();
            authOverlay.querySelector('#profile-name')?.focus();
            return;
        }
        if (action === 'cancel-profile-edit') {
            profileEditing = false;
            pendingProfilePicture = '';
            renderAuthModal();
            return;
        }
        if (action === 'google') {
            try {
                await window.EasyMartDB.signInWithGoogle();
            } catch (error) {
                authMessage(error.message, true);
            }
        }
        if (action === 'logout') {
            actionButton.disabled = true;
            try {
                await window.EasyMartDB.signOut();
                window.stopAdminSignupRealtime?.();
                verifiedAdmin = false;
                localStorage.removeItem(ACCOUNT_KEY);
                updateProfileIcon();
                closeAuthModal();
                if (document.getElementById('admin-dashboard')?.style.display !== 'none' && document.getElementById('admin-dashboard')) {
                    document.getElementById('admin-dashboard').style.display = 'none';
                    document.getElementById('admin-login').style.display = 'block';
                }
            } catch (error) {
                actionButton.disabled = false;
                authMessage(error.message, true);
            }
        }
    }

    function setupHeroHeader() {
        const header = document.querySelector('body.home-page header');
        const hero = document.querySelector('body.home-page .hero');
        if (!header || !hero) return;

        const updateHeader = () => {
            const heroBounds = hero.getBoundingClientRect();
            const headerBounds = header.getBoundingClientRect();
            header.classList.toggle('over-hero', heroBounds.bottom > headerBounds.bottom);
        };

        window.addEventListener('scroll', updateHeader, { passive: true });
        window.addEventListener('resize', updateHeader);
        updateHeader();
    }

    function setupMobileNavigation() {
        const header = document.querySelector('header');
        const nav = header?.querySelector('nav');
        const icons = header?.querySelector('.icons');
        if (!header || !nav || !icons || header.querySelector('.menu-toggle')) return;
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'menu-toggle';
        toggle.setAttribute('aria-label', 'Open navigation menu');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.innerHTML = '<i class="fas fa-bars" aria-hidden="true"></i>';
        icons.after(toggle);

        const mobileNav = document.createElement('nav');
        mobileNav.className = 'mobile-nav';
        mobileNav.setAttribute('aria-label', 'Mobile navigation');
        mobileNav.innerHTML = '<button class="close-btn" type="button" aria-label="Close navigation">&times;</button>';
        nav.querySelectorAll('a').forEach(link => mobileNav.appendChild(link.cloneNode(true)));
        document.body.appendChild(mobileNav);

        const overlay = document.createElement('div');
        overlay.className = 'overlay';
        document.body.appendChild(overlay);
        const close = () => {
            mobileNav.classList.remove('active');
            overlay.classList.remove('active');
            toggle.setAttribute('aria-expanded', 'false');
        };
        toggle.addEventListener('click', () => {
            mobileNav.classList.add('active');
            overlay.classList.add('active');
            toggle.setAttribute('aria-expanded', 'true');
        });
        mobileNav.querySelector('.close-btn').addEventListener('click', close);
        overlay.addEventListener('click', close);
        mobileNav.addEventListener('click', event => {
            if (event.target.closest('a')) close();
        });
    }

    function updateCategoryDropdown(dropdown, value) {
        const input = dropdown.querySelector('input[type="hidden"]');
        const selectedOption = [...dropdown.querySelectorAll('.category-dropdown-option')]
            .find(option => option.dataset.value === String(value));
        if (!input || !selectedOption) return;

        input.value = selectedOption.dataset.value;
        dropdown.querySelector('.category-dropdown-value').textContent = selectedOption.textContent.trim();
        dropdown.querySelectorAll('.category-dropdown-option').forEach(option => {
            option.setAttribute('aria-selected', String(option === selectedOption));
        });
        const list = dropdown.querySelector('.category-dropdown-list');
        const toggle = dropdown.querySelector('.category-dropdown-toggle');
        list.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        input.dispatchEvent(new Event('change', { bubbles: true }));
    }

    window.setCategoryDropdownValue = (inputId, value) => {
        const input = document.getElementById(inputId);
        const dropdown = input?.closest('[data-category-dropdown]');
        if (dropdown) updateCategoryDropdown(dropdown, value);
    };

    function init() {
        updateCartCount();
        updateProfileIcon();
        setupMobileNavigation();
        setupHeroHeader();
        renderProducts();
        refreshAccountFromAuth();

        if (document.querySelector('.hero') && window.EasyMartDB?.getHeroImage) {
            window.EasyMartDB.getHeroImage().then(applyHeroImage).catch(error => {
                console.warn('Unable to load the saved hero image:', error.message);
            });
            window.addEventListener('hero-image:updated', event => applyHeroImage(event.detail?.url));
        }
        loadHeroOffer();

        searchInput?.addEventListener('input', () => {
            showAllProducts = false;
            renderProducts();
        });
        categorySelect?.addEventListener('change', () => {
            showAllProducts = false;
            renderProducts();
        });
        viewMoreProductsButton?.addEventListener('click', () => {
            showAllProducts = !showAllProducts;
            renderProducts();

            requestAnimationFrame(() => {
                const target = showAllProducts
                    ? productsGrid.children[INITIAL_PRODUCT_LIMIT]
                    : productsGrid.querySelector('.card');
                target?.scrollIntoView({
                    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                    block: 'start'
                });
            });
        });
        document.addEventListener('click', event => {
            const option = event.target.closest('.category-dropdown-option');
            if (option) {
                updateCategoryDropdown(option.closest('[data-category-dropdown]'), option.dataset.value);
                return;
            }
            const toggle = event.target.closest('.category-dropdown-toggle');
            if (toggle) {
                const dropdown = toggle.closest('[data-category-dropdown]');
                const list = dropdown.querySelector('.category-dropdown-list');
                list.hidden = !list.hidden;
                toggle.setAttribute('aria-expanded', String(!list.hidden));
                return;
            }
            document.querySelectorAll('.category-dropdown-list:not([hidden])').forEach(list => {
                list.hidden = true;
                list.closest('[data-category-dropdown]')?.querySelector('.category-dropdown-toggle')?.setAttribute('aria-expanded', 'false');
            });
        });
        document.addEventListener('keydown', event => {
            if (event.key !== 'Escape') return;
            document.querySelectorAll('.category-dropdown-list:not([hidden])').forEach(list => {
                list.hidden = true;
                const toggle = list.closest('[data-category-dropdown]')?.querySelector('.category-dropdown-toggle');
                toggle?.setAttribute('aria-expanded', 'false');
                toggle?.focus();
            });
        });
        productsGrid?.addEventListener('click', event => {
            const card = event.target.closest('[data-product-id]');
            if (!card) return;
            const product = products.find(item => String(item.id) === card.dataset.productId);
            if (!product) return;

            const button = event.target.closest('[data-action]');
            if (button?.dataset.action === 'add') {
                if (addToCart(product)) {
                    button.textContent = 'Added ✓';
                    button.classList.add('is-clicked');
                    setTimeout(() => {
                        if (button.isConnected) {
                            button.textContent = 'Add to Cart';
                            button.classList.remove('is-clicked');
                        }
                    }, 900);
                }
                return;
            }

            openProductDetails(product);
        });
        productsGrid?.addEventListener('keydown', event => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            const card = event.target.closest('.card[data-product-id]');
            if (!card || event.target !== card) return;
            event.preventDefault();
            const product = products.find(item => String(item.id) === card.dataset.productId);
            if (product) openProductDetails(product);
        });

        document.querySelectorAll('#cart-icon').forEach(icon => {
            icon.setAttribute('role', 'link');
            icon.setAttribute('tabindex', '0');
            icon.setAttribute('aria-label', 'Open shopping cart');
            const goToCart = () => { window.location.href = 'cart.html'; };
            icon.addEventListener('click', goToCart);
            icon.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    goToCart();
                }
            });
        });

        document.querySelectorAll('.profile').forEach(profile => {
            profile.addEventListener('click', event => {
                event.preventDefault();
                if (readAccount()) renderAuthModal();
                else openAuthModal('login');
                if (readAccount()) {
                    authOverlay.hidden = false;
                    document.body.style.overflow = 'hidden';
                }
            });
        });

        window.addEventListener('storage', event => {
            if (event.key === CART_KEY) updateCartCount();
            if (event.key === ACCOUNT_KEY) updateProfileIcon();
            if (event.key === 'easymartProducts') {
                products = getCatalog();
                renderProducts();
            }
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') closeAuthModal();
        });
    }

    window.openAuthModal = openAuthModal;
    window.updateProfileIcon = updateProfileIcon;
    window.updateAdminVisibility = updateAdminVisibility;
    window.EasyMart = { addToCart, updateCartCount, renderProducts, openAuthModal };
    window.easymartCart = cart;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
