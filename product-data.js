// Browser-side Supabase data access. Configure the URL and anon key in supabase-config.js.
const PRODUCTS_KEY = 'easymartProducts';
const HERO_OFFERS_KEY = 'easymartHeroOffers';
const SALES_KEY = 'easymartSales';
const ORDERS_KEY = 'easymartOrders';
const PAYMENTS_KEY = 'easymartPayments';
const DEFAULT_HERO_IMAGE = 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQEZUxVMsB6Jkbj_ilD13NZXjvDrteQXL1a6WJauNutQA&s=10';

const defaultProducts = [
  { id: 1, name: 'Rina Cooking Oil', category: 'oil', price: 1950, size: '5 Litres', stock: 25, description: 'A versatile cooking oil for frying, baking, and everyday meal preparation.', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRRWeVzF9cdUTKwAgekz4PlooM07WMEBPjf-llNsvQK9g&s' },
  { id: 2, name: 'Ajab Atta Mark 1', category: 'flour', price: 178, size: '2 Kgs', stock: 50, description: 'Wheat flour for making chapatis, mandazi, and other homemade favourites.', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRZoqEmVe8tb2cXOTBDISPsDElmFLaMBf-4jUGKG0U1pg&s=10' },
  { id: 3, name: 'Daawat Rice', category: 'flour', price: 958, size: '5 Kgs', stock: 30, description: 'A pantry staple that pairs easily with stews, vegetables, and family meals.', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTqNbNxJN_CHSizNLyKCa6HcM9MHQmT5qn6pLBbjzP_jw&s=10' },
  { id: 4, name: 'KIFARU Matchbox', category: 'others', price: 46, size: '10 pieces', stock: 100, description: 'A handy pack of matches for everyday household use.', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQng0p911XvRFXPxKxyusk2HFyRlk55B_zkBLhsHGhgEw&s=10' },
  { id: 5, name: 'Cocoa Powder', category: 'others', price: 115, size: '300g', stock: 40, description: 'Cocoa powder for adding a rich chocolate flavour to drinks and baking.', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRnEqag81pbtFZl19qsHZd_eSY1hR3CtRwrxEKzlKQZqhOrXVU1P68v7mA&s=10' },
  { id: 6, name: 'Coca Cola', category: 'beverages', price: 209, size: '2 litres', stock: 60, description: 'A refreshing soft drink to share at meals, gatherings, or any time.', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRNY6DkNoaxM49zUpAUiyZOzEErBDlN_60Zmg2qi8xKcQ&s=10' },
  { id: 7, name: 'Colgate Total', category: 'personal', price: 190, size: '120g', stock: 35, description: 'Everyday toothpaste for your regular oral care routine.', image: 'https://ke.jumia.is/unsafe/fit-in/500x500/filters:fill(white)/product/05/4721182/1.jpg?8465' },
  { id: 8, name: 'Ajab Maize Flour', category: 'flour', price: 155, size: '2 Kgs', stock: 45, description: 'Maize flour for preparing ugali and other home-cooked meals.', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSP0DhgaEh0NrDTgHhElv1d6NasBhwi6qAU-BCnE8_1Og&s=10' },
  { id: 9, name: 'Sprite', category: 'beverages', price: 196, size: '2 litres', stock: 55, description: 'A crisp, refreshing soft drink for sharing with friends and family.', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS5d8B3gsgef2D2xBCH9K2lCislqxWsfp0J8vWXsS-glw&s=10' },
  { id: 10, name: 'Bread', category: 'others', price: 78, size: '400 gms', stock: 20, description: 'A versatile everyday loaf for breakfast, sandwiches, and snacks.', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRiyVo-cGA77Dt7vFuW6ezTQmuyR9Q-z3HXvTPI3z-13A&s=10' },
  { id: 11, name: 'Mumias Sugar', category: 'others', price: 279, size: '2 kgs', stock: 40, description: 'Sugar for sweetening tea, coffee, baking, and everyday recipes.', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT1NMe8lq--1Oeobhe2FtGXkJ5B3rHp1YKPYiKJLP3i6g&s' },
  { id: 12, name: 'Menengai Bar Soap', category: 'others', price: 158, size: '1 kg', stock: 50, description: 'A household cleaning soap for everyday washing needs.', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTFWxhnl1RkgCCHYVKm1IQH7cz27jA8Jmwh8zeocEBXuw&s' }
];

const supabaseUrl = String(window.EASYMART_SUPABASE_URL || '').trim();
const supabaseAnonKey = String(window.EASYMART_SUPABASE_ANON_KEY || '').trim();
const hasSupabaseConfig = supabaseUrl.startsWith('https://') && supabaseAnonKey.length > 20 && !supabaseUrl.includes('YOUR_') && !supabaseAnonKey.includes('YOUR_');
const supabaseClient = hasSupabaseConfig && window.supabase
    ? window.supabase.createClient(supabaseUrl, supabaseAnonKey)
    : null;

function requireSupabase() {
    if (!supabaseClient || !hasSupabaseConfig) {
        throw new Error('Set your Supabase URL and anon key in supabase-config.js first.');
    }
    return supabaseClient;
}
async function getAdminUser() {
    const client = requireSupabase();
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw new Error(sessionError.message || 'Unable to read your Supabase session.');
    if (!sessionData.session) return null;

    // Verify the persisted session with Supabase instead of trusting local storage alone.
    const { data, error } = await client.auth.getUser();
    if (error) throw new Error(error.message || 'Unable to verify your Supabase session.');
    const user = data.user;
    return user?.app_metadata?.role === 'admin' ? user : null;
}
async function requireAdmin() {
    const user = await getAdminUser();
    if (!user) throw new Error('Administrator access is required. Sign in with an authorized admin account.');
    return user;
}
async function signIn(email, password) {
    const { data, error } = await requireSupabase().auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message || 'Unable to sign in.');
    return data.user;
}
async function updatePassword(password) {
    const { data, error } = await requireSupabase().auth.updateUser({ password: String(password || '') });
    if (error) throw new Error(error.message || 'Unable to update your password.');
    return data.user;
}
async function signUp(name, email, password) {
    const { data, error } = await requireSupabase().auth.signUp({
        email,
        password,
        options: { data: { full_name: name } }
    });
    if (error) {
        if (/confirmation email|confirm email/i.test(error.message || '')) {
            throw new Error('EmailJS verification succeeded, but Supabase Auth is still trying to send a confirmation email. In Supabase Dashboard → Authentication → Providers → Email, disable Confirm email, then try signing up again.');
        }
        throw new Error(error.message || 'Unable to create your account.');
    }
    return data;
}
async function signInWithGoogle() {
    const { error } = await requireSupabase().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.href }
    });
    if (error) throw new Error(error.message || 'Unable to continue with Google.');
}
async function getCurrentUser() {
    const client = requireSupabase();
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw new Error(sessionError.message || 'Unable to read your session.');
    if (!sessionData.session) return null;
    const { data, error } = await client.auth.getUser();
    if (error) throw new Error(error.message || 'Unable to verify your session.');
    return data.user;
}
async function updateUserProfile(name) {
    const cleanName = String(name || '').trim();
    if (!cleanName) throw new Error('Enter your name before saving.');
    const { data, error } = await requireSupabase().auth.updateUser({
        data: { full_name: cleanName, name: cleanName }
    });
    if (error) throw new Error(error.message || 'Unable to update your profile.');
    return data.user;
}
async function getUserProfile() {
    const user = await getCurrentUser();
    if (!user) return null;
    const client = requireSupabase();
    return unwrap(await client.from('users').select('full_name,avatar_url').eq('id', user.id).maybeSingle());
}
async function uploadUserProfilePicture(dataUrl) {
    const user = await getCurrentUser();
    if (!user) throw new Error('Sign in before saving a profile picture.');
    const match = String(dataUrl || '').match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
    if (!match) throw new Error('Choose a valid profile picture and try again.');

    const binary = atob(match[1]);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    const client = requireSupabase();
    const objectPath = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
    const upload = await client.storage.from('profile-pictures').upload(objectPath, new Blob([bytes], { type: 'image/jpeg' }), {
        cacheControl: '3600', contentType: 'image/jpeg', upsert: false
    });
    if (upload.error) throw new Error(upload.error.message || 'Unable to upload your profile picture.');

    const publicUrl = `${client.storage.from('profile-pictures').getPublicUrl(objectPath).data.publicUrl}?v=${Date.now()}`;
    const saved = await client.from('users').update({ avatar_url: publicUrl }).eq('id', user.id).select('avatar_url').single();
    if (saved.error) {
        await client.storage.from('profile-pictures').remove([objectPath]);
        throw new Error(saved.error.message || 'Unable to save your profile picture to your account.');
    }
    return saved.data.avatar_url;
}
async function signInAdmin(email, password) {
    const user = await signIn(email, password);
    if (user?.app_metadata?.role !== 'admin') {
        await requireSupabase().auth.signOut();
        throw new Error('This account is not authorized as an administrator.');
    }
    return user;
}
async function signOut() {
    const { error } = await requireSupabase().auth.signOut();
    if (error) throw new Error(error.message || 'Unable to sign out.');
    localStorage.removeItem(SALES_KEY);
    localStorage.removeItem(ORDERS_KEY);
    notifyDataChanged('sales');
    notifyDataChanged('orders');
}
function unwrap(result) {
    if (result.error) throw new Error(result.error.message || 'Supabase request failed.');
    return result.data;
}
function readList(key, fallback = []) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return Array.isArray(value) ? value : fallback;
    } catch { return fallback; }
}
function writeList(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
function notifyDataChanged(type) { window.dispatchEvent(new CustomEvent(`${type}:updated`)); }
function getCachedHeroOffers() {
    const cached = readList(HERO_OFFERS_KEY, []);
    return cached.filter(offer => offer && Number.isFinite(Date.parse(offer.endsAt)) && Date.parse(offer.endsAt) > Date.now());
}
function cacheHeroOffers(offers) {
    const active = (Array.isArray(offers) ? offers : []).filter(offer =>
        offer && Number.isFinite(Date.parse(offer.endsAt)) && Date.parse(offer.endsAt) > Date.now()
    );
    writeList(HERO_OFFERS_KEY, active);
    notifyDataChanged('products');
    return active;
}
function getProducts() {
    const cached = readList(PRODUCTS_KEY, null) || defaultProducts.map(product => ({ ...product }));
    const offers = getCachedHeroOffers();
    return cached.map(product => {
        const offer = offers.find(item => String(item.productId) === String(product.id));
        const regularPrice = Number(product.regularPrice ?? product.price);
        const offerPrice = Number(offer?.offerPrice);
        return offer && Number.isFinite(offerPrice) && offerPrice > 0 && offerPrice < regularPrice
            ? { ...product, regularPrice, price: offerPrice, offerPrice, offerEndsAt: offer.endsAt }
            : { ...product, regularPrice };
    });
}
function getSales() { return readList(SALES_KEY); }
function getOrders() { return readList(ORDERS_KEY); }
function getPayments() { return readList(PAYMENTS_KEY); }
function mapOrder(row) {
    const payment = row.payments?.[0] || {};
    return {
        id: row.order_number,
        orderNumber: row.order_number,
        name: row.customer_name || '',
        email: row.customer_email || '',
        phone: row.phone,
        contactPhone: row.contact_phone || row.phone || '',
        deliveryAddress: row.delivery_address || '',
        subtotal: Number(row.subtotal),
        deliveryFee: Number(row.delivery_fee),
        total: Number(row.total),
        status: row.status || 'received',
        isTest: Boolean(row.is_test),
        paymentMethod: payment.method || '',
        paymentStatus: payment.status || '',
        paymentReference: payment.reference || '',
        createdAt: row.created_at,
        items: (row.order_items || []).map(item => ({
            name: item.product_name, image: item.image, price: Number(item.price),
            quantity: Number(item.quantity), total: Number(item.total)
        }))
    };
}
async function uploadSiteImage(file, folder = 'products') {
    await requireAdmin();
    if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        throw new Error('Choose a JPG, PNG, or WebP image.');
    }
    if (file.size > 5 * 1024 * 1024) throw new Error('Choose an image smaller than 5 MB.');

    const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
    const client = requireSupabase();
    const objectPath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extensions[file.type]}`;
    const { error } = await client.storage.from('site-images').upload(objectPath, file, {
        cacheControl: '3600', contentType: file.type, upsert: false
    });
    if (error) throw new Error(error.message || 'Unable to upload the image.');
    return client.storage.from('site-images').getPublicUrl(objectPath).data.publicUrl;
}
async function getHeroImage() {
    const client = requireSupabase();
    const row = unwrap(await client.from('site_settings').select('setting_value').eq('setting_key', 'hero_image_url').maybeSingle());
    return row?.setting_value || DEFAULT_HERO_IMAGE;
}
async function readSavedHeroOffers() {
    const client = requireSupabase();
    const row = unwrap(await client.from('site_settings').select('setting_value').eq('setting_key', 'hero_offer').maybeSingle());
    if (!row?.setting_value) return [];
    try {
        const parsed = JSON.parse(row.setting_value);
        const saved = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
        return saved.filter(offer => offer && Number.isFinite(Date.parse(offer.endsAt)));
    } catch {
        return [];
    }
}
async function getHeroOffers() {
    const offers = await readSavedHeroOffers();
    return cacheHeroOffers(offers);
}
async function getHeroOffer() {
    return (await getHeroOffers())[0] || null;
}
async function persistHeroOffers(offers) {
    const client = requireSupabase();
    const saved = unwrap(await client.from('site_settings').upsert({
        setting_key: 'hero_offer', setting_value: JSON.stringify(offers), updated_at: new Date().toISOString()
    }, { onConflict: 'setting_key' }).select('setting_value').single());
    const result = JSON.parse(saved.setting_value);
    cacheHeroOffers(result);
    window.dispatchEvent(new CustomEvent('hero-offer:updated', { detail: { offer: result[0] || null, offers: result } }));
    return result;
}
async function saveHeroOffer(offer) {
    await requireAdmin();
    const fields = {
        id: `offer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        productId: Number(offer?.productId),
        productName: String(offer?.productName || '').trim(),
        image: String(offer?.image || '').trim(),
        regularPrice: Number(offer?.regularPrice),
        offerPrice: Number(offer?.offerPrice),
        endsAt: String(offer?.endsAt || '')
    };
    if (!Number.isInteger(fields.productId) || fields.productId < 1 || !fields.productName || !fields.image
        || !Number.isFinite(fields.regularPrice) || fields.regularPrice <= 0
        || !Number.isFinite(fields.offerPrice) || fields.offerPrice <= 0 || fields.offerPrice >= fields.regularPrice
        || !Number.isFinite(Date.parse(fields.endsAt)) || Date.parse(fields.endsAt) <= Date.now()) {
        throw new Error('Choose a product, enter an offer price below its regular price, and set a future end date.');
    }
    const activeOffers = (await readSavedHeroOffers()).filter(existing =>
        Date.parse(existing.endsAt) > Date.now() && Number(existing.productId) !== fields.productId
    );
    const result = await persistHeroOffers([...activeOffers, fields]);
    return result.find(saved => saved.id === fields.id) || fields;
}
async function removeHeroOffer(productId) {
    await requireAdmin();
    const remaining = (await readSavedHeroOffers()).filter(offer =>
        Number(offer.productId) !== Number(productId) && Date.parse(offer.endsAt) > Date.now()
    );
    return persistHeroOffers(remaining);
}
async function clearHeroOffer() {
    await requireAdmin();
    return persistHeroOffers([]);
}
async function updateHeroImage(imageUrl) {
    await requireAdmin();
    const value = String(imageUrl || '').trim();
    if (!value || value.length > 2048) throw new Error('Enter a valid image URL (up to 2048 characters).');
    let parsed;
    try { parsed = new URL(value, window.location.href); }
    catch { throw new Error('Enter a valid image URL.'); }
    const isLocalPath = value.startsWith('/') && !value.startsWith('//');
    if (!isLocalPath && parsed.protocol !== 'https:') throw new Error('Use an HTTPS image URL or a site-relative image path.');

    const client = requireSupabase();
    const saved = unwrap(await client.from('site_settings').upsert({
        setting_key: 'hero_image_url',
        setting_value: value,
        updated_at: new Date().toISOString()
    }, { onConflict: 'setting_key' }).select('setting_value').single());
    window.dispatchEvent(new CustomEvent('hero-image:updated', { detail: { url: saved.setting_value } }));
    return saved.setting_value;
}
function mapSale(row) {
    const orderNumber = row.order_number || '';
    return {
        id: row.id,
        productId: row.product_id,
        product: row.product,
        image: row.image,
        price: Number(row.price),
        quantity: Number(row.quantity),
        total: Number(row.total),
        date: row.sold_at,
        orderNumber,
        source: row.sale_source || (orderNumber ? 'order' : 'pos'),
        paymentMethod: row.payment_method || (orderNumber ? 'mpesa' : '')
    };
}
function normalizeItems(items) {
    if (!Array.isArray(items) || !items.length) throw new Error('Add at least one product first.');
    const catalog = getProducts();
    const quantities = new Map();
    for (const item of items) {
        const productName = String(item?.product || item?.name || '').trim();
        const matchingProduct = catalog.find(product => productName && String(product.name || '').trim().toLowerCase() === productName.toLowerCase());
        const id = Number(item?.productId ?? item?.id ?? item?.product_id ?? matchingProduct?.id);
        const quantity = Number(item?.quantity);
        const size = String(item?.size || '').trim();
        if (!Number.isInteger(id) || id < 1 || !Number.isInteger(quantity) || quantity < 1) {
            throw new Error('A cart item is missing a valid product or quantity. Refresh the product list and try again.');
        }
        const key = `${id}::${size}`;
        quantities.set(key, { productId: id, quantity: (quantities.get(key)?.quantity || 0) + quantity, size });
    }
    return [...quantities.values()];
}

async function syncProductsFromDatabase() {
    const client = requireSupabase();
    const rows = unwrap(await client.from('products').select('id,name,category,price,size,size_options,stock,image,description').eq('is_active', true).order('id'));
    const products = rows.map(product => ({ ...product, id: Number(product.id), price: Number(product.price), stock: Number(product.stock), sizeOptions: Array.isArray(product.size_options) ? product.size_options : [] }));
    writeList(PRODUCTS_KEY, products);
    notifyDataChanged('products');
    return products;
}
async function syncSalesFromDatabase() {
    await requireAdmin();
    const client = requireSupabase();
    const rows = unwrap(await client.from('sales').select('*').order('sold_at', { ascending: false }));
    const sales = rows.map(mapSale);
    writeList(SALES_KEY, sales);
    notifyDataChanged('sales');
    return sales;
}
async function syncOrdersFromDatabase() {
    await requireAdmin();
    const client = requireSupabase();
    const rows = unwrap(await client.from('orders').select('*,order_items(product_name,image,price,quantity,total),payments(method,status,reference)').order('created_at', { ascending: false }));
    const orders = rows.map(mapOrder);
    writeList(ORDERS_KEY, orders);
    notifyDataChanged('orders');
    return orders;
}
async function getRecentSignups(limit = 30) {
    await requireAdmin();
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));
    const client = requireSupabase();
    return unwrap(await client.from('users')
        .select('id,email,full_name,email_confirmed_at,created_at')
        .order('created_at', { ascending: false })
        .limit(safeLimit));
}
async function subscribeSignupChanges(onChange, onStatus = () => {}) {
    await requireAdmin();
    const client = requireSupabase();
    const channel = client.channel('admin-signup-notifications')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, payload => {
            onChange?.(payload.eventType, payload.new || payload.old || null);
        })
        .subscribe(status => onStatus(status));
    return () => { client.removeChannel(channel); };
}
async function updateOrderDeliveryStatus(orderNumber, status) {
    await requireAdmin();
    if (!['received', 'approved', 'out_for_delivery', 'delivered'].includes(status)) throw new Error('Choose a valid delivery status.');
    const client = requireSupabase();
    const result = unwrap(await client.from('orders').update({ status, updated_at: new Date().toISOString() }).eq('order_number', orderNumber).select('order_number').single());
    await syncOrdersFromDatabase();
    return result;
}
async function getOrderTracking(orderNumber) {
    if (!orderNumber) return null;
    const client = requireSupabase();
    return unwrap(await client.rpc('get_order_tracking', { p_order_number: String(orderNumber) }));
}
async function getMyLatestOrder() {
    const client = requireSupabase();
    return unwrap(await client.rpc('get_my_latest_order'));
}
async function verifyOrderTrackingOtp(email, token) {
    const client = requireSupabase();
    const { data, error } = await client.functions.invoke('verify-otp', {
        body: { email, token, purpose: 'order-tracking' }
    });
    if (error) throw new Error(await getFunctionErrorMessage(error, 'Could not verify the code.'));
    if (data?.verified !== true) throw new Error(data?.error || 'That code is incorrect or expired.');
    return data.order || null;
}
async function checkDatabaseConnection() {
    const client = requireSupabase();
    const { error } = await client.from('products').select('id', { head: true, count: 'exact' });
    if (error) throw new Error(error.message);
    return { connected: true, service: 'supabase' };
}
async function addProduct(product) {
    await requireAdmin();
    const client = requireSupabase();
    const fields = validateProduct(product);
    const saved = unwrap(await client.from('products').insert(fields).select('id,name,category,price,size,size_options,stock,image,description').single());
    await syncProductsFromDatabase();
    return saved;
}
async function updateProduct(id, updates) {
    await requireAdmin();
    const client = requireSupabase();
    const fields = validateProduct(updates);
    const saved = unwrap(await client.from('products').update(fields).eq('id', id).eq('is_active', true).select('id,name,category,price,size,size_options,stock,image,description').single());
    await syncProductsFromDatabase();
    return saved;
}
function validateProduct(product) {
    const sizeOptions = Array.isArray(product.sizeOptions) ? product.sizeOptions.map(option => ({ label: String(option.label || '').trim(), price: Number(option.price) })) : [];
    const fields = { name: String(product.name || '').trim(), category: String(product.category || ''), price: Number(product.price), size: String(product.size || '').trim(), size_options: sizeOptions, stock: Number(product.stock), image: String(product.image || '').trim(), description: String(product.description || '').trim() };
    if (!fields.name || !['oil', 'flour', 'beverages', 'personal', 'herbs', 'spices', 'others'].includes(fields.category) || !Number.isFinite(fields.price) || fields.price <= 0 || !fields.size || !Number.isInteger(fields.stock) || fields.stock < 0 || !fields.image || !fields.description || sizeOptions.some(option => !option.label || !Number.isFinite(option.price) || option.price <= 0) || new Set(sizeOptions.map(option => option.label.toLowerCase())).size !== sizeOptions.length) throw new Error('Enter valid product details and ensure every size option has a unique label and positive price.');
    return fields;
}
async function deleteProduct(id) {
    await requireAdmin();
    const client = requireSupabase();
    unwrap(await client.from('products').update({ is_active: false }).eq('id', id).eq('is_active', true));
    await syncProductsFromDatabase();
}
async function recordSales(items, payment = {}) {
    await requireAdmin();
    const client = requireSupabase();
    const result = unwrap(await client.rpc('record_pos_sale', {
        p_items: normalizeItems(items),
        p_payment: { method: payment.method || 'cash', phone: payment.phone || '', reference: payment.reference || '' }
    }));
    await Promise.all([syncProductsFromDatabase(), syncSalesFromDatabase()]);
    return { ...result, storage: 'supabase' };
}
async function invokeMpesa(body) {
    const { data, error } = await requireSupabase().functions.invoke('mpesa', { body });
    if (error) throw new Error(await getFunctionErrorMessage(error, 'M-Pesa request failed.'));
    if (data?.error) throw new Error(data.error);
    return data;
}
async function saveOrder(order) {
    const client = requireSupabase();
    const result = unwrap(await client.rpc('place_order', {
        p_phone: String(order.phone || '').trim(),
        p_items: normalizeItems(order.items)
    }));
    await syncProductsFromDatabase();
    return { ...result, storage: 'supabase' };
}
async function saveTestOrder(order) {
    const client = requireSupabase();
    const customer = order.customer || order;
    const result = unwrap(await client.rpc('place_test_order', {
        p_phone: String(order.phone || '').trim(),
        p_customer_name: String(customer.name || order.name || '').trim(),
        p_customer_email: String(customer.email || order.email || '').trim(),
        p_delivery_address: String(customer.deliveryAddress || order.deliveryAddress || '').trim(),
        p_contact_phone: String(customer.phone || order.contactPhone || '').trim(),
        p_items: normalizeItems(order.items)
    }));
    return { ...result, storage: 'supabase' };
}
async function clearSales() {
    await requireAdmin();
    const client = requireSupabase();
    unwrap(await client.from('sales').delete().neq('id', 0));
    writeList(SALES_KEY, []);
    notifyDataChanged('sales');
}
async function submitContact(message) {
  const client = requireSupabase();
  const fields = { name: String(message.name || '').trim(), email: String(message.email || '').trim(), subject: String(message.subject || '').trim(), message: String(message.message || '').trim() };
  if (!fields.name || fields.name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email) || fields.email.length > 254 || !fields.subject || fields.subject.length > 180 || !fields.message || fields.message.length > 5000) {
    throw new Error('Please complete all contact fields with a valid email address. Keep your message under 5,000 characters.');
  }

  unwrap(await client.from('contact_messages').insert(fields));
  return { success: true, message: 'Thank you! Your feedback was saved for our team.' };
}
async function getContactMessages(limit = 100) {
  await requireAdmin();
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));
  const client = requireSupabase();
  return unwrap(await client.from('contact_messages')
    .select('id,name,email,subject,message,created_at')
    .order('created_at', { ascending: false })
    .limit(safeLimit));
}
async function getFunctionErrorMessage(error, fallback) {
  const response = error?.context;
  if (response && typeof response.clone === 'function') {
    try {
      const body = await response.clone().json();
      if (typeof body?.error === 'string') return body.error;
      if (typeof body?.message === 'string') return body.message;
    } catch {
      // Some gateway errors return a non-JSON response.
    }
    if (response.status) return `${fallback} (HTTP ${response.status})`;
  }
  return error?.message || fallback;
}
async function sendCustomOtp(email) {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke('send-otp', { body: { email } });
  if (error) throw new Error(await getFunctionErrorMessage(error, 'Could not send the verification code.'));
  if (!data?.success) throw new Error(data?.error || 'Could not send the verification code.');
  return data;
}
async function verifyCustomOtp(email, token) {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke('verify-otp', { body: { email, token } });
  if (error) throw new Error(await getFunctionErrorMessage(error, 'Could not verify the code.'));
  if (data?.verified !== true) throw new Error(data?.error || 'That code is incorrect or expired.');
  return data;
}
async function verifyPasswordResetOtp(email, token) {
  const client = requireSupabase();
  const { data: verification, error: verificationError } = await client.functions.invoke('verify-otp', {
    body: { email, token, purpose: 'password-reset' }
  });
  if (verificationError) throw new Error(await getFunctionErrorMessage(verificationError, 'Could not verify the code.'));
  if (verification?.verified !== true || !verification.token_hash) {
    throw new Error(verification?.error || 'That code is incorrect or expired.');
  }
  const { data, error } = await client.auth.verifyOtp({ token_hash: verification.token_hash, type: 'recovery' });
  if (error) throw new Error(error.message || 'Your code was verified, but password recovery could not be started.');
  return data.user;
}


window.EasyMartDB = {
    getProducts, getSales, getOrders, getPayments, getHeroImage, updateHeroImage, getHeroOffer, getHeroOffers, getActiveHeroOffers: getCachedHeroOffers, saveHeroOffer, removeHeroOffer, clearHeroOffer, uploadSiteImage, addProduct, updateProduct, deleteProduct,
    recordSales, invokeMpesa, clearSales, saveOrder, saveTestOrder, submitContact, getContactMessages, checkConnection: checkDatabaseConnection,
    syncProducts: syncProductsFromDatabase, syncSales: syncSalesFromDatabase,
    syncOrders: syncOrdersFromDatabase, updateOrderStatus: updateOrderDeliveryStatus, getOrderTracking, getMyLatestOrder, verifyOrderTrackingOtp,
    getRecentSignups, subscribeSignupChanges,
    sendCustomOtp, verifyCustomOtp,
         getAdminUser, signIn, signUp, updatePassword, verifyPasswordResetOtp,

    signInWithGoogle, getCurrentUser, getUserProfile, updateUserProfile, uploadUserProfilePicture, signInAdmin, signOut
};

// Public visitors only need the public product catalog. Sales are fetched after admin verification.
syncProductsFromDatabase().catch(error => console.warn('Supabase products:', error.message));
