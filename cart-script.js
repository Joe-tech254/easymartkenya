let cartState = readCartState();
let paymentInProgress = false;
window.easymartCart = cartState;

const paymentSupabase = window.supabase?.createClient(
    window.EASYMART_SUPABASE_URL,
    window.EASYMART_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
);

async function invokeMpesa(body) {
    if (!paymentSupabase) throw new Error('Supabase payment service is not configured.');
    const { data, error } = await paymentSupabase.functions.invoke('mpesa', { body });
    if (error) {
        let message = data?.error || error.message || 'M-Pesa request failed.';
        const response = error.context;
        if (!data && response && typeof response.clone === 'function') {
            try {
                const details = await response.clone().json();
                if (details?.error || details?.message) message = details.error || details.message;
            } catch {
                // Keep the SDK's message if the function response is not JSON.
            }
        }
        throw new Error(message);
    }
    if (data?.error) throw new Error(data.error);
    return data;
}

const cartGrid = document.querySelector('.cart-grid-new');
const cartTotal = document.getElementById('cart-total');
const cartCount = document.getElementById('cart-count');
const clearCartBtn = document.getElementById('clear-cart');
const checkoutBtn = document.getElementById('checkout-btn');
const modal = document.getElementById('checkout-modal');
const closeModal = document.querySelector('.close-modal');
const payBtn = document.getElementById('pay-btn');
const phoneInput = document.getElementById('mpesa-phone');
const paymentModeNote = document.getElementById('payment-mode-note');
const paymentHeading = document.getElementById('payment-heading');
const checkoutStatus = document.getElementById('checkout-status');
const checkoutTotalEl = document.getElementById('checkout-total');
const checkoutItemCountEl = document.getElementById('checkout-item-count');
const checkoutSubtotalEl = document.getElementById('checkout-subtotal');
const checkoutDeliveryEl = document.getElementById('checkout-delivery');
const summarySubtotal = document.getElementById('summary-subtotal');
const summaryDelivery = document.getElementById('summary-delivery');
const trackingModal = document.getElementById('tracking-modal');
const closeTrackingBtn = document.getElementById('close-tracking');
const trackOrderBtn = document.getElementById('track-order-btn');
const trackingOrderId = document.getElementById('tracking-order-id');
const customerNameInput = document.getElementById('customer-name');
const customerEmailInput = document.getElementById('customer-email');
const customerPhoneInput = document.getElementById('customer-phone');
const deliveryAddressInput = document.getElementById('delivery-address');
const printReceiptBtn = document.getElementById('print-receipt-btn');
const orderLookup = document.getElementById('order-lookup');
const orderLookupEmailForm = document.getElementById('order-lookup-email-form');
const orderLookupOtpForm = document.getElementById('order-lookup-otp-form');
const orderLookupEmail = document.getElementById('order-lookup-email');
const orderLookupCode = document.getElementById('order-lookup-code');
const orderLookupStatus = document.getElementById('order-lookup-status');
const trackingDetails = document.getElementById('tracking-details');
let trackingLookupEmail = '';

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
}

function readStoredValue(key) {
    try { return localStorage.getItem(key); } catch (error) { return null; }
}

function writeStoredValue(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (error) { return false; }
}

function removeStoredValue(key) {
    try { localStorage.removeItem(key); } catch (error) { /* Storage may be unavailable. */ }
}

function readCartState() {
    try {
        const stored = JSON.parse(readStoredValue('cart') || '[]');
        if (!Array.isArray(stored)) return [];
        return stored.map(item => {
            if (!item || typeof item !== 'object') return null;
            const product = String(item.product ?? item.name ?? '').trim();
            const quantity = Number(item.quantity);
            const price = Number(item.price);
            if (!product || !Number.isSafeInteger(quantity) || quantity < 1 || !Number.isFinite(price) || price < 0) return null;
            return { id: item.id ?? null, product, quantity, price, size: String(item.size || ''), image: safeCartImage(item.image) };
        }).filter(Boolean);
    } catch (error) {
        return [];
    }
}

function safeCartImage(value) {
    const image = String(value || '').trim();
    if (/^(\/|\.\/|\.\.\/)/.test(image) && !image.startsWith('//')) return image;
    try {
        const url = new URL(image, window.location.href);
        return url.protocol === 'https:' || url.origin === window.location.origin ? url.href : '';
    } catch (error) {
        return '';
    }
}

function cartImageFallback(productName) {
    const isOil = /rina|cooking oil/i.test(productName);
    const label = isOil ? 'RINA' : 'EASYMART';
    const description = isOil ? 'COOKING OIL' : 'PRODUCT';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect width="240" height="240" rx="24" fill="#f4f0df"/><ellipse cx="120" cy="205" rx="62" ry="12" fill="#d9d1b9"/><path d="M95 45h40v19l17 15v105a12 12 0 0 1-12 12h-50a12 12 0 0 1-12-12V79l17-15z" fill="#e8a72e" stroke="#bd7c16" stroke-width="4"/><path d="M102 45h26v13h-26z" fill="#274245"/><rect x="85" y="98" width="70" height="67" rx="7" fill="#274245"/><text x="120" y="124" text-anchor="middle" font-family="Arial,sans-serif" font-size="15" font-weight="700" fill="#fff">${label}</text><text x="120" y="143" text-anchor="middle" font-family="Arial,sans-serif" font-size="8" font-weight="700" fill="#dfd6ae">${description}</text><text x="120" y="155" text-anchor="middle" font-family="Arial,sans-serif" font-size="7" fill="#fff">5 LITRES</text></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function getLatestOrder() {
    try { return JSON.parse(readStoredValue('easymartLatestOrder') || 'null'); }
    catch (error) { return null; }
}

function getAccountDetails() {
    try { return JSON.parse(readStoredValue('accountSession') || 'null') || {}; }
    catch (error) { return {}; }
}

async function syncLatestOrderForAccount() {
    if (!window.EasyMartDB?.getCurrentUser || !window.EasyMartDB?.getMyLatestOrder) return null;
    try {
        const user = await window.EasyMartDB.getCurrentUser();
        if (!user) return null;
        const order = await window.EasyMartDB.getMyLatestOrder();
        if (order) {
            writeStoredValue('easymartLatestOrder', JSON.stringify(order));
        } else {
            const savedOrder = getLatestOrder();
            if (savedOrder?.email?.toLowerCase() !== user.email?.toLowerCase()) {
                removeStoredValue('easymartLatestOrder');
            }
        }
        updateTrackingButton();
        return order || null;
    } catch (error) {
        console.warn('Could not load the latest order for this account:', error.message);
        return null;
    }
}

function prefillCustomerDetails() {
    const account = getAccountDetails();
    if (customerNameInput && !customerNameInput.value) customerNameInput.value = account.name || '';
    if (customerEmailInput && !customerEmailInput.value) customerEmailInput.value = account.email || '';
    if (customerPhoneInput && !customerPhoneInput.value) customerPhoneInput.value = account.phone || '';
}

function getCustomerDetails() {
    return {
        name: customerNameInput?.value.trim() || '',
        email: customerEmailInput?.value.trim() || '',
        phone: customerPhoneInput?.value.trim() || '',
        deliveryAddress: deliveryAddressInput?.value.trim() || ''
    };
}

function printOrderReceipt(order = getLatestOrder()) {
    if (!order) return;
    const items = Array.isArray(order.items) ? order.items : [];
    const customer = order.customer || order;
    const money = value => `KSH ${Number(value || 0).toLocaleString('en-KE')}`;
    const rows = items.map(item => {
        const rawName = String(item.name || item.product || 'Item');
        const savedNameSize = rawName.match(/\\s+\\(([^()]*)\\)$/)?.[1] || '';
        const size = String(item.size || savedNameSize).trim();
        const name = size && rawName.endsWith(` (${size})`) ? rawName.slice(0, -(size.length + 3)) : rawName;
        return `<tr><td>${escapeHtml(name)}${size ? `<small class="receipt-size">Size: ${escapeHtml(size)}</small>` : ''}</td>
        <td>${Number(item.quantity || 0)}</td><td>${money(item.price)}</td>
        <td>${money(Number(item.price || 0) * Number(item.quantity || 0))}</td></tr>`;
    }).join('');
    const date = order.createdAt ? new Date(order.createdAt).toLocaleString('en-KE') : new Date().toLocaleString('en-KE');
    const receipt = window.open('', '_blank', 'width=760,height=850');
    if (!receipt) {
        alert('Allow pop-ups to print your receipt.');
        return;
    }
    receipt.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Easymart receipt ${escapeHtml(order.id || '')}</title>
        <style>body{position:relative;isolation:isolate;font:14px Arial,sans-serif;color:#23352b;margin:36px auto;max-width:760px;padding:0 24px}body::before{content:"EASMART";position:fixed;inset:0;display:grid;place-items:center;z-index:-1;color:rgba(19,131,77,.09);font-size:clamp(58px,14vw,120px);font-weight:900;letter-spacing:8px;transform:rotate(-32deg);pointer-events:none}header{display:flex;justify-content:space-between;align-items:start;border-bottom:2px solid #13834d;padding-bottom:18px}h1{margin:0;color:#13834d;font-size:28px}h2{margin:26px 0 8px;font-size:18px}p{margin:6px 0;color:#56645c}.meta{text-align:right}table{width:100%;border-collapse:collapse;margin-top:22px}th,td{padding:11px 8px;border-bottom:1px solid #dce5df;text-align:left}th{background:#edf7f0;color:#245a45}.receipt-size{display:block;margin-top:5px;color:#17643e;font-size:12px;font-weight:700}.amount{text-align:right}.totals{width:min(340px,100%);margin:20px 0 0 auto}.totals p{display:flex;justify-content:space-between;padding:7px 0}.totals .grand{border-top:2px solid #13834d;font-size:18px;font-weight:bold;color:#173a2a}.thanks{margin-top:30px;padding:16px;background:#edf7f0;border-radius:10px;text-align:center}@page{size:A5 portrait;margin:12mm}@media print{body{margin:0;padding:0;max-width:none}}</style></head><body>
        <header><div><h1>Easymart</h1><p>Order receipt</p></div><div class="meta"><strong>Order ${escapeHtml(order.id || '—')}</strong><p>${escapeHtml(date)}</p><p>${escapeHtml(order.paymentStatus || order.status || 'Order received')}</p></div></header>
        <h2>Customer and delivery</h2><p>${escapeHtml(customer.name || 'Customer')}</p><p>${escapeHtml(customer.email || '')}</p><p>Delivery contact: ${escapeHtml(customer.phone || order.contactPhone || order.phone || '')}</p><p>Delivery location: ${escapeHtml(customer.deliveryAddress || order.deliveryAddress || '')}</p><p>M-Pesa number: ${escapeHtml(order.phone || '')}</p>
        <h2>Order items</h2><table><thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${rows || '<tr><td colspan="4">Item details are unavailable.</td></tr>'}</tbody></table>
        <div class="totals"><p><span>Subtotal</span><strong>${money(order.subtotal)}</strong></p><p><span>Delivery</span><strong>${Number(order.deliveryFee || 0) === 0 ? 'Free' : money(order.deliveryFee)}</strong></p><p class="grand"><span>Total paid</span><strong>${money(order.total)}</strong></p></div>
        <p>Payment: ${escapeHtml(order.paymentMethod || 'M-Pesa')}${order.paymentReference ? ` · Reference: ${escapeHtml(order.paymentReference)}` : ''}</p><div class="thanks">Thank you for shopping with Easymart!</div>
        <script>window.addEventListener('load',()=>{window.print();});<\/script></body></html>`);
    receipt.document.close();
}

function applyTrackingStatus(status) {
    const steps = [...document.querySelectorAll('.tracking-step')];
    const lines = [...document.querySelectorAll('.tracking-line')];
    const statusIndex = ({ received: 1, approved: 2, out_for_delivery: 3, delivered: 4 })[status] || 1;
    const labels = ['Order received', 'Admin approval', 'Out for delivery', 'Delivered'];
    steps.forEach((step, index) => {
        step.classList.toggle('completed', index < statusIndex || statusIndex === 4);
        step.classList.toggle('active', index === statusIndex && statusIndex < 4);
        const heading = step.querySelector('strong');
        if (heading) heading.textContent = labels[index];
    });
    lines.forEach((line, index) => line.classList.toggle('completed', index < statusIndex || statusIndex === 4));
    const title = document.getElementById('tracking-title');
    const descriptions = {
        received: 'Order received — waiting for admin approval.',
        approved: 'Your order has been approved for delivery.',
        out_for_delivery: 'Your order is out for delivery.',
        delivered: 'Your order has been delivered.'
    };
    if (title) title.textContent = descriptions[status] || descriptions.received;
}

function showTrackingOrder(order) {
    if (!order || !trackingModal) return;
    writeStoredValue('easymartLatestOrder', JSON.stringify(order));
    if (trackingOrderId) trackingOrderId.textContent = order.id || order.orderNumber || '—';
    if (orderLookup) orderLookup.hidden = true;
    if (trackingDetails) trackingDetails.hidden = false;
    applyTrackingStatus(order.status || 'received');
}

async function openTracking() {
    if (!trackingModal) return;
    trackingModal.style.display = 'flex';
    let order = getLatestOrder();
    let signedInUser = null;
    try {
        signedInUser = await window.EasyMartDB?.getCurrentUser?.();
        if (signedInUser && window.EasyMartDB?.getMyLatestOrder) {
            const remoteOrder = await window.EasyMartDB.getMyLatestOrder();
            const cachedOrder = getLatestOrder();
            const cachedEmail = String(cachedOrder?.email || cachedOrder?.customer?.email || '').toLowerCase();
            order = remoteOrder || (cachedEmail === String(signedInUser.email || '').toLowerCase() ? cachedOrder : null);
        }
    } catch (error) {
        console.warn('Could not load your latest order:', error.message);
    }

    if (!order) {
        if (orderLookup) orderLookup.hidden = Boolean(signedInUser);
        if (trackingDetails) trackingDetails.hidden = true;
        const title = document.getElementById('tracking-title');
        if (title) title.textContent = signedInUser ? 'No latest order was found for this account' : 'Track your latest order';
        return;
    }
    if (!order.isDemo && window.EasyMartDB?.getOrderTracking) {
        try {
            const current = await window.EasyMartDB.getOrderTracking(order.id || order.orderNumber);
            if (current?.status) order = { ...order, ...current };
        } catch (error) {
            console.warn('Could not refresh tracking status:', error.message);
        }
    }
    showTrackingOrder(order);
}

function updateTrackingButton() {
    if (trackOrderBtn) trackOrderBtn.hidden = false;
}

function updatePaymentMode() {
    if (paymentModeNote) {
        paymentModeNote.innerHTML = '<i class="fas fa-circle-info"></i><span><strong>M-Pesa STK Push</strong><br>Enter your M-Pesa PIN on your phone when the payment prompt arrives. Keep this page open while payment is confirmed.</span>';
    }
    if (paymentHeading) paymentHeading.textContent = 'M-Pesa payment';
    if (payBtn) payBtn.innerHTML = '<i class="fas fa-mobile-screen-button"></i> Pay with M-Pesa';
}

function updateCartCount() {
    if (cartCount) {
        cartCount.textContent = cartState.reduce(
            (sum, item) => sum + item.quantity,
            0
        );
    }
}

function getCartTotals() {
    const subtotal = cartState.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    const deliveryFee = subtotal > 2000 ? 0 : 150;

    return {
        subtotal,
        deliveryFee,
        grandTotal: subtotal + deliveryFee
    };
}

function displayCart() {
    if (!cartGrid) return;

    cartGrid.innerHTML = '';

    if (cartState.length === 0) {
        cartGrid.innerHTML = `
            <div class="empty-cart">
                <i class="fas fa-shopping-cart"></i>
                <h2>Your cart is empty</h2>
                <p>Looks like you haven't added anything to your cart yet.</p>
              
            </div>
        `;

        if (cartTotal) cartTotal.textContent = 'KSH 0';
        if (summarySubtotal) summarySubtotal.textContent = 'KSH 0';
        if (summaryDelivery) summaryDelivery.textContent = 'KSH 0';
        if (checkoutTotalEl) checkoutTotalEl.textContent = 'KSH 0';
        if (checkoutItemCountEl) checkoutItemCountEl.textContent = '0';
        if (checkoutSubtotalEl) checkoutSubtotalEl.textContent = 'KSH 0';
        if (checkoutDeliveryEl) checkoutDeliveryEl.textContent = 'KSH 0';
        if (checkoutBtn) checkoutBtn.disabled = true;

        return;
    }

    const products = getProducts();
    cartState.forEach((item, index) => {
        const prod = products.find(product => item.id != null && String(product.id) === String(item.id))
            || products.find(product => product.name === item.product);
        const maxStock = prod ? Math.max(0, Number(prod.stock) || 0) : item.quantity;
        const chosenOption = prod?.sizeOptions?.find(option => String(option.label) === item.size);
        const expectedPrice = Number(chosenOption?.price ?? prod?.price);
        if (Number.isFinite(expectedPrice)) item.price = expectedPrice;
        const image = safeCartImage(prod?.image || item.image);
        const productName = escapeHtml(item.product);
        const fallbackImage = cartImageFallback(item.product);
        const price = Number(item.price) || 0;
        
        const cartCard = document.createElement('div');
        cartCard.className = 'cart-item-card';

        cartCard.innerHTML = `
            <img src="${escapeHtml(image || fallbackImage)}" alt="${productName}" class="cart-item-image" loading="lazy" decoding="async" referrerpolicy="no-referrer">

            <div class="cart-item-info">
                <h3>${productName}</h3>
                ${item.size ? `<p class="cart-item-size">Size: ${escapeHtml(item.size)}</p>` : ''}
                <p class="cart-item-price">
                    KSH ${price.toLocaleString('en-KE')}${prod?.offerPrice ? ` <del class="cart-regular-price">KSH ${Number(prod.regularPrice).toLocaleString('en-KE')}</del>` : ''}
                </p>

                <div class="cart-item-quantity">
                    <button class="quantity-btn" onclick="updateQuantity(${index}, -1)">−</button>
                    <span class="quantity-display">${item.quantity}</span>
                    <button class="quantity-btn" onclick="updateQuantity(${index}, 1)" ${item.quantity >= maxStock ? 'disabled' : ''}>+</button>
                </div>

                <p class="cart-item-subtotal">
                    Subtotal: KSH ${(price * item.quantity).toLocaleString('en-KE')}
                </p>
                ${item.quantity >= maxStock ? '<p style="color:#ff4757;font-size:13px;margin-top:5px;">Max stock reached</p>' : ''}
            </div>

            <button class="cart-item-remove" onclick="removeItem(${index})">
                <i class="fas fa-trash-alt"></i> Remove
            </button>
        `;

        const cartImage = cartCard.querySelector('.cart-item-image');
        cartImage.addEventListener('error', () => {
            cartImage.onerror = null;
            cartImage.src = fallbackImage;
        }, { once: true });
        cartGrid.appendChild(cartCard);
    });
 
    writeStoredValue('cart', JSON.stringify(cartState));
    window.easymartCart = cartState;
    const { subtotal, deliveryFee, grandTotal } = getCartTotals();

    if (cartTotal) {
        cartTotal.textContent = `KSH ${grandTotal.toLocaleString()}`;
    }

    if (summarySubtotal) {
        summarySubtotal.textContent = `KSH ${subtotal.toLocaleString()}`;
    }

    if (summaryDelivery) {
        summaryDelivery.textContent = deliveryFee === 0
            ? 'Free'
            : `KSH ${deliveryFee.toLocaleString()}`;
    }

    if (checkoutTotalEl) {
        checkoutTotalEl.textContent = `KSH ${grandTotal.toLocaleString()}`;
    }

    if (checkoutItemCountEl) {
        checkoutItemCountEl.textContent = cartState.reduce((sum, item) => sum + item.quantity, 0);
    }

    if (checkoutSubtotalEl) {
        checkoutSubtotalEl.textContent = `KSH ${subtotal.toLocaleString()}`;
    }

    if (checkoutDeliveryEl) {
        checkoutDeliveryEl.textContent = deliveryFee === 0 ? 'Free' : `KSH ${deliveryFee.toLocaleString()}`;
    }

    if (checkoutBtn) checkoutBtn.disabled = false;
}

function updateQuantity(index, change) {
    const item = cartState[index];
    if (!item || !Number.isInteger(change) || change === 0) return;
    const products = getProducts();
    const prod = products.find(product => item.id != null && String(product.id) === String(item.id))
        || products.find(product => product.name === item.product);
    const maxStock = prod ? Math.max(0, Number(prod.stock) || 0) : 99;
    const quantitiesForProduct = cartState.filter((cartItem, cartIndex) => cartIndex !== index && String(cartItem.id) === String(item.id))
        .reduce((total, cartItem) => total + cartItem.quantity, 0);
    const nextQuantity = item.quantity + change;

    if (nextQuantity + quantitiesForProduct > maxStock) {
        alert('Sorry, only ' + maxStock + ' available across all sizes.');
        return;
    }
    if (nextQuantity <= 0) {
        removeItem(index);
        return;
    }

    item.quantity = nextQuantity;
    writeStoredValue('cart', JSON.stringify(cartState));
    window.easymartCart = cartState;
    displayCart();
    updateCartCount();
}

function removeItem(index) {
    if (!Number.isInteger(index) || index < 0 || index >= cartState.length) return;
    cartState.splice(index, 1);
    window.easymartCart = cartState;
    writeStoredValue('cart', JSON.stringify(cartState));
    displayCart();
    updateCartCount();
}

window.updateQuantity = updateQuantity;
window.removeItem = removeItem;

if (clearCartBtn) {
    clearCartBtn.addEventListener('click', () => {
        if (cartState.length === 0) return;

        if (confirm('Are you sure you want to clear your cart?')) {
            cartState = [];
            window.easymartCart = cartState;
            removeStoredValue('cart');

            displayCart();
            updateCartCount();
        }
    });
}

if (checkoutBtn) {
    checkoutBtn.addEventListener('click', () => {
        if (cartState.length === 0) {
            alert('Your cart is empty!');
            return;
        }

        const { subtotal, deliveryFee, grandTotal } = getCartTotals();

        if (checkoutTotalEl) checkoutTotalEl.textContent = `KSH ${grandTotal.toLocaleString()}`;
        if (checkoutItemCountEl) checkoutItemCountEl.textContent = cartState.reduce((sum, item) => sum + item.quantity, 0);
        if (checkoutSubtotalEl) checkoutSubtotalEl.textContent = `KSH ${subtotal.toLocaleString()}`;
        if (checkoutDeliveryEl) checkoutDeliveryEl.textContent = deliveryFee === 0 ? 'Free' : `KSH ${deliveryFee.toLocaleString()}`;

        prefillCustomerDetails();
        if (modal) modal.style.display = 'flex';
    });
}

if (trackOrderBtn) {
    trackOrderBtn.addEventListener('click', openTracking);
}

orderLookupEmailForm?.addEventListener('submit', async event => {
    event.preventDefault();
    const email = orderLookupEmail?.value.trim().toLowerCase() || '';
    const submit = orderLookupEmailForm.querySelector('button[type="submit"]');
    if (!email || !window.EasyMartDB?.sendCustomOtp) return;
    trackingLookupEmail = '';
    submit.disabled = true;
    if (orderLookupStatus) orderLookupStatus.textContent = 'Sending a verification code…';
    try {
        await window.EasyMartDB.sendCustomOtp(email);
        trackingLookupEmail = email;
        if (orderLookupOtpForm) orderLookupOtpForm.hidden = false;
        if (orderLookupStatus) orderLookupStatus.textContent = 'If an order is available for that email, a 6-digit code is on its way. Check your inbox and spam folder.';
        orderLookupCode?.focus();
    } catch (error) {
        if (orderLookupStatus) orderLookupStatus.textContent = error.message || 'Could not send the code. Please try again.';
    } finally {
        submit.disabled = false;
    }
});

orderLookupOtpForm?.addEventListener('submit', async event => {
    event.preventDefault();
    const token = orderLookupCode?.value.trim() || '';
    const submit = orderLookupOtpForm.querySelector('button[type="submit"]');
    if (!/^\d{6}$/.test(token)) {
        if (orderLookupStatus) orderLookupStatus.textContent = 'Enter the 6-digit code from your email.';
        return;
    }
    if (!trackingLookupEmail || !window.EasyMartDB?.verifyOrderTrackingOtp) {
        if (orderLookupStatus) orderLookupStatus.textContent = 'Request a verification code first.';
        return;
    }
    submit.disabled = true;
    if (orderLookupStatus) orderLookupStatus.textContent = 'Verifying code and finding your order…';
    try {
        const order = await window.EasyMartDB.verifyOrderTrackingOtp(trackingLookupEmail, token);
        if (!order) {
            if (orderLookupStatus) orderLookupStatus.textContent = 'No order was found for that email address.';
            return;
        }
        orderLookupCode.value = '';
        showTrackingOrder(order);
    } catch (error) {
        if (orderLookupStatus) orderLookupStatus.textContent = error.message || 'Could not verify the code. Please try again.';
    } finally {
        submit.disabled = false;
    }
});

if (closeTrackingBtn) {
    closeTrackingBtn.addEventListener('click', () => {
        if (trackingModal) trackingModal.style.display = 'none';
    });
}

if (printReceiptBtn) {
    printReceiptBtn.addEventListener('click', () => printOrderReceipt());
}

if (closeModal) {
    closeModal.addEventListener('click', () => {
        if (paymentInProgress) return;
        if (modal) modal.style.display = 'none';
        if (checkoutStatus) checkoutStatus.innerHTML = '';

        if (payBtn) {
            payBtn.disabled = false;
            updatePaymentMode();
        }
    });
}

window.addEventListener('click', event => {
    if (event.target === modal && modal && !paymentInProgress) {
        modal.style.display = 'none';
    }
    if (event.target === trackingModal && trackingModal) {
        trackingModal.style.display = 'none';
    }
});

if (payBtn) {
    payBtn.addEventListener('click', async () => {
        if (paymentInProgress) return;
        const phone = phoneInput.value.trim();
        const pendingKey = 'easymartPendingDarajaCheckout';
        let pending;

        if (!phone) {
            alert('Please enter your M-Pesa phone number.');
            phoneInput?.focus();
            return;
        }
        const customerFields = [customerNameInput, customerEmailInput, customerPhoneInput, deliveryAddressInput].filter(Boolean);
        const invalidCustomerField = customerFields.find(field => !field.checkValidity());
        if (invalidCustomerField) {
            invalidCustomerField.reportValidity();
            invalidCustomerField.focus();
            return;
        }
        if (!/^((\+?254)|0)[17]\d{8}$/.test(customerPhoneInput.value.replace(/[\s-]/g, ''))) {
            alert('Enter a valid Kenyan delivery contact number, such as 0712345678.');
            customerPhoneInput.focus();
            return;
        }
        paymentInProgress = true;
        payBtn.disabled = true;
        payBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Connecting to M-Pesa…';

        try {
            pending = JSON.parse(readStoredValue(pendingKey) || 'null');
            if (!pending?.checkoutRequestId) {
                checkoutStatus.innerHTML = '<div class="payment-progress" role="status"><span class="payment-spinner"><i class="fas fa-circle-notch"></i></span><strong>Sending the M-Pesa prompt…</strong><small>Keep this page open.</small></div>';
                const initiated = await invokeMpesa({
                    action: 'initiate',
                    phone,
                    customer: getCustomerDetails(),
                    items: cartState.map(item => ({ productId: item.id, quantity: item.quantity, size: item.size || '' }))
                });
                pending = {
                    checkoutRequestId: initiated.checkoutRequestId,
                    phone: initiated.phone,
                    customer: getCustomerDetails(),
                    items: cartState.map(item => ({ name: item.product, product: item.product, price: Number(item.price), quantity: Number(item.quantity), size: item.size || '', image: item.image || '' })),
                    totals: getCartTotals()
                };
                writeStoredValue(pendingKey, JSON.stringify(pending));
            }

            checkoutStatus.innerHTML = `
                <div class="payment-progress" role="status">
                    <span class="payment-spinner"><i class="fas fa-circle-notch"></i></span>
                    <strong>Enter your M-Pesa PIN on your phone.</strong>
                    <small>The payment status will update automatically. Do not close this page.</small>
                </div>
            `;

            checkoutStatus.innerHTML = `
                <div class="payment-progress" role="status">
                    <span class="payment-spinner"><i class="fas fa-circle-notch"></i></span>
                    <strong>Waiting for your M-Pesa PIN approval…</strong>
                    <small>Approve the prompt on your phone. We’ll check the payment status shortly.</small>
                </div>
            `;
            await new Promise(resolve => setTimeout(resolve, 3000));
            const result = await invokeMpesa({ action: 'status', checkoutRequestId: pending.checkoutRequestId });
            const status = result?.status || 'pending';
            if (status === 'not_found') throw new Error('This payment request could not be found. Please contact the store before retrying.');
            if (status === 'failed') throw new Error('M-Pesa did not confirm the payment. You can try checkout again.');
            if (status === 'paid') {
                const order = {
                    id: result.orderId,
                    createdAt: new Date().toISOString(),
                    phone: pending.phone,
                    contactPhone: pending.customer?.phone || getCustomerDetails().phone,
                    customer: pending.customer || getCustomerDetails(),
                    name: pending.customer?.name || getCustomerDetails().name,
                    email: pending.customer?.email || getCustomerDetails().email,
                    deliveryAddress: pending.customer?.deliveryAddress || getCustomerDetails().deliveryAddress,
                    items: pending.items || cartState.map(item => ({ name: item.product, product: item.product, price: Number(item.price), quantity: Number(item.quantity), image: item.image || '' })),
                    subtotal: Number(pending.totals?.subtotal ?? getCartTotals().subtotal),
                    deliveryFee: Number(pending.totals?.deliveryFee ?? getCartTotals().deliveryFee),
                    total: Number(result.total),
                    paymentMethod: 'M-Pesa',
                    paymentStatus: 'paid',
                    paymentReference: result.receipt,
                    status: 'received',
                    isDemo: false
                };
                writeStoredValue('easymartLatestOrder', JSON.stringify(order));
                removeStoredValue(pendingKey);
                cartState = [];
                window.easymartCart = cartState;
                removeStoredValue('cart');
                displayCart();
                updateCartCount();
                updateTrackingButton();
                checkoutStatus.innerHTML = `
                    <div class="payment-success" role="status">
                        <i class="fas fa-circle-check"></i>
                        <strong>Payment confirmed</strong>
                        <span>Your M-Pesa payment and order are confirmed.</span>
                        <small>M-Pesa receipt: ${escapeHtml(result.receipt || '')}</small>
                    </div>
                `;
                setTimeout(() => {
                    openTracking();
                    if (modal) modal.style.display = 'none';
                    checkoutStatus.innerHTML = '';
                }, 2500);
                return;
            }

            checkoutStatus.innerHTML = `
                <div class="payment-progress" role="status">
                    <span class="payment-spinner"><i class="fas fa-circle-notch"></i></span>
                    <strong>Enter your M-Pesa PIN on your phone to continue.</strong>
                    <small>We’re waiting for payment confirmation. Keep this page open; it will update automatically.</small>
                </div>
            `;
            setTimeout(() => {
                if (modal?.style.display === 'flex' && readStoredValue(pendingKey)) payBtn?.click();
            }, 5000);
        } catch (error) {
            if (pending?.checkoutRequestId && /did not confirm/i.test(error.message)) {
                removeStoredValue(pendingKey);
            }
            checkoutStatus.innerHTML = `
                <p class="status-processing" role="status">
                    <i class="fas fa-times-circle"></i>
                    ${escapeHtml(error.message)}
                </p>
            `;
        } finally {
            paymentInProgress = false;
            payBtn.disabled = false;
            payBtn.innerHTML = pending?.checkoutRequestId
                ? '<i class="fas fa-mobile-screen-button"></i> Check M-Pesa payment'
                : '<i class="fas fa-mobile-screen-button"></i> Pay with M-Pesa';
        }
    });
}

customerPhoneInput?.addEventListener('input', () => {
    if (phoneInput && !phoneInput.value) phoneInput.value = customerPhoneInput.value;
});
window.addEventListener('easymart:orders-updated', updateTrackingButton);
window.addEventListener('products:updated', () => {
    cartState = readCartState();
    displayCart();
});
window.addEventListener('storage', event => {
    if (event.key === 'easymartDemoOrders') {
        const latest = getLatestOrder();
        let orders = [];
        try { orders = JSON.parse(readStoredValue('easymartDemoOrders') || '[]'); } catch (error) { orders = []; }
        const updated = orders.find(order => order.id === latest?.id);
        if (updated) writeStoredValue('easymartLatestOrder', JSON.stringify(updated));
        updateTrackingButton();
        if (trackingModal?.style.display === 'flex') openTracking();
    }
});

window.addEventListener('easymart:auth-changed', async () => {
    const order = await syncLatestOrderForAccount();
    if (order && trackingModal) {
        trackingModal.style.display = 'flex';
        await openTracking();
    }
});

document.addEventListener('DOMContentLoaded', () => {
    displayCart();
    updateCartCount();
    updateTrackingButton();
    updatePaymentMode();
    syncLatestOrderForAccount();

    const pageUrl = new URL(window.location.href);
    if (pageUrl.searchParams.get('showOrder') === '1') {
        pageUrl.searchParams.delete('showOrder');
        window.history.replaceState({}, '', pageUrl);
        openTracking();
    }
});