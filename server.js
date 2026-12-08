import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

try {
  const envFile = await readFile(path.join(root, '.env'), 'utf8');
  for (const line of envFile.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) continue;
    const value = match[2].replace(/^(?:"([^"]*)"|'([^']*)')$/, (_, doubleQuoted, singleQuoted) => doubleQuoted ?? singleQuoted);
    process.env[match[1]] = value;
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const port = Number(process.env.PORT || 3000);
const contentTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon'
};
const securityHeaders = {
  'Content-Security-Policy': "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; font-src 'self' https://cdnjs.cloudflare.com data:; img-src 'self' data: blob: https:; connect-src 'self' https://cqwaplrhtjnijmcbmjpl.supabase.co wss://cqwaplrhtjnijmcbmjpl.supabase.co; frame-src https://maps.google.com https://www.google.com",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'X-DNS-Prefetch-Control': 'off',
  'X-Permitted-Cross-Domain-Policies': 'none'
};
const apiWindows = new Map();

function allowApiRequest(request, response, bucket, limit, windowMs) {
  const now = Date.now();
  const clientIp = request.socket.remoteAddress || 'unknown';
  const key = `${bucket}:${clientIp}`;
  let entry = apiWindows.get(key);
  if (!entry || now - entry.startedAt >= windowMs) {
    entry = { startedAt: now, count: 0 };
    apiWindows.set(key, entry);
  }
  entry.count += 1;
  if (apiWindows.size > 10000) {
    for (const [storedKey, stored] of apiWindows) {
      if (now - stored.startedAt >= windowMs) apiWindows.delete(storedKey);
    }
  }
  if (entry.count <= limit) return true;

  const retryAfter = Math.max(1, Math.ceil((entry.startedAt + windowMs - now) / 1000));
  response.writeHead(429, { ...securityHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': String(retryAfter) });
  response.end(JSON.stringify({ error: 'Too many requests. Please wait and try again.' }));
  return false;
}

function sendJson(response, status, data) {
  response.writeHead(status, { ...securityHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data));
}

function sendMethodNotAllowed(response, allow) {
  response.writeHead(405, { ...securityHeaders, Allow: allow });
  response.end('Method not allowed');
}

function sendForbidden(response) {
  response.writeHead(403, securityHeaders);
  response.end('Forbidden');
}

function sendNotFound(response) {
  response.writeHead(404, securityHeaders);
  response.end('Not found');
}

function sendBadRequest(response) {
  response.writeHead(400, securityHeaders);
  response.end('Bad request');
}

async function readJson(request, maxBytes = 32_000) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > maxBytes) throw new Error('Request body is too large.');
  }
  try { return JSON.parse(body || '{}'); }
  catch { throw new Error('Invalid JSON request.'); }
}

function requireDarajaConfig() {
  process.env.DARAJA_SHORTCODE ||= process.env.DARAJA_BUSINESS_SHORTCODE;
  const required = [
    'DARAJA_CONSUMER_KEY', 'DARAJA_CONSUMER_SECRET', 'DARAJA_SHORTCODE', 'DARAJA_PASSKEY',
    'DARAJA_CALLBACK_URL', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'
  ];
  const missing = required.filter(key => !process.env[key]);
  if (missing.length) throw new Error(`Configure the Daraja and Supabase server settings: ${missing.join(', ')}.`);

  let callbackUrl;
  try { callbackUrl = new URL(process.env.DARAJA_CALLBACK_URL); }
  catch { throw new Error('DARAJA_CALLBACK_URL must be a valid public HTTPS URL.'); }
  if (callbackUrl.protocol !== 'https:') throw new Error('DARAJA_CALLBACK_URL must be a public HTTPS URL.');
  if (callbackUrl.pathname === '/') callbackUrl.pathname = '/api/daraja/callback';
  process.env.DARAJA_CALLBACK_URL = callbackUrl.toString();
}

async function supabaseRpc(name, parameters) {
  const response = await fetch(`${process.env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(parameters)
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || data?.details || `Supabase request failed (${response.status}).`);
  return data;
}

async function getDarajaToken() {
  const credentials = Buffer.from(`${process.env.DARAJA_CONSUMER_KEY}:${process.env.DARAJA_CONSUMER_SECRET}`).toString('base64');
  const response = await fetch('https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials', {
    headers: { Authorization: `Basic ${credentials}` }
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error(data.errorMessage || 'Could not authenticate with Daraja sandbox.');
  return data.access_token;
}

async function verifySuccessfulDarajaPayment(checkoutRequestId) {
  const timestamp = darajaTimestamp();
  const password = Buffer.from(`${process.env.DARAJA_SHORTCODE}${process.env.DARAJA_PASSKEY}${timestamp}`).toString('base64');
  const token = await getDarajaToken();
  const response = await fetch('https://sandbox.safaricom.co.ke/mpesa/stkpushquery/v1/query', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      BusinessShortCode: process.env.DARAJA_SHORTCODE,
      Password: password,
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId
    })
  });
  const result = await response.json();
  if (!response.ok || result.ResponseCode !== '0' || String(result.ResultCode) !== '0') {
    throw new Error('Daraja could not verify this payment as completed.');
  }
}

function normalizePhone(value) {
  const phone = String(value || '').replace(/[\s+-]/g, '');
  if (/^0[17]\d{8}$/.test(phone)) return `254${phone.slice(1)}`;
  if (/^254[17]\d{8}$/.test(phone)) return phone;
  throw new Error('Enter a valid Kenyan M-Pesa number, such as 254712345678.');
}

function normalizeItems(items) {
  if (!Array.isArray(items) || !items.length || items.length > 50) throw new Error('Your cart is empty or contains too many items.');
  const quantities = new Map();
  for (const item of items) {
    const productId = Number(item.productId ?? item.id);
    const quantity = Number(item.quantity);
    const size = String(item.size || '').trim().slice(0, 80);
    if (!Number.isSafeInteger(productId) || productId < 1 || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new Error('The cart contains invalid product details.');
    }
    const key = `${productId}::${size}`;
    const combinedQuantity = (quantities.get(key)?.quantity || 0) + quantity;
    if (combinedQuantity > 99) throw new Error('The cart quantity for a product is too high.');
    quantities.set(key, { productId, quantity: combinedQuantity, size });
  }
  return [...quantities.values()];
}

function darajaTimestamp() {
  const date = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).formatToParts(date).reduce((result, part) => ({ ...result, [part.type]: part.value }), {});
  return `${parts.year}${parts.month}${parts.day}${parts.hour}${parts.minute}${parts.second}`;
}

async function initiateDarajaPayment(phone, items, customer = {}) {
  requireDarajaConfig();
  const phoneNumber = normalizePhone(phone);
  const quote = await supabaseRpc('quote_daraja_order', { p_items: items });
  const amount = Math.round(Number(quote?.total));
  if (!Number.isSafeInteger(amount) || amount < 1) throw new Error('Could not calculate a valid order total.');

  const timestamp = darajaTimestamp();
  const password = Buffer.from(`${process.env.DARAJA_SHORTCODE}${process.env.DARAJA_PASSKEY}${timestamp}`).toString('base64');
  const token = await getDarajaToken();
  const response = await fetch('https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      BusinessShortCode: process.env.DARAJA_SHORTCODE,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: amount,
      PartyA: phoneNumber,
      PartyB: process.env.DARAJA_SHORTCODE,
      PhoneNumber: phoneNumber,
      CallBackURL: process.env.DARAJA_CALLBACK_URL,
      AccountReference: 'EASYMART',
      TransactionDesc: 'Easymart order'
    })
  });
  const data = await response.json();
  if (!response.ok || data.ResponseCode !== '0' || !data.CheckoutRequestID) {
    throw new Error(data.errorMessage || data.ResponseDescription || 'Daraja did not accept the payment request.');
  }

  try {
    await supabaseRpc('register_daraja_stk_request', {
      p_checkout_request_id: data.CheckoutRequestID,
      p_phone: phoneNumber,
      p_items: items,
      p_amount: amount,
      p_customer_details: {
        name: String(customer.name || '').trim().slice(0, 100),
        email: String(customer.email || '').trim().slice(0, 254),
        phone: String(customer.phone || '').trim().slice(0, 20),
        deliveryAddress: String(customer.deliveryAddress || '').trim().slice(0, 300)
      }
    });
  } catch (error) {
    console.error('Could not register Daraja checkout:', error.message);
    throw new Error('M-Pesa was prompted, but the order could not be registered. Contact the store before retrying.');
  }
  return { checkoutRequestId: data.CheckoutRequestID, customerMessage: data.CustomerMessage || 'Check your phone and enter your M-Pesa PIN.' };
}

async function handleDarajaCallback(request, response) {
  try {
    requireDarajaConfig();
    const body = await readJson(request);
    const callback = body?.Body?.stkCallback;
    if (!callback?.CheckoutRequestID || callback.ResultCode === undefined) throw new Error('Invalid Daraja callback payload.');
    if (Number(callback.ResultCode) === 0) await verifySuccessfulDarajaPayment(callback.CheckoutRequestID);
    const metadata = callback.CallbackMetadata?.Item || [];
    const value = name => metadata.find(item => item.Name === name)?.Value;
    const result = await supabaseRpc('finalize_daraja_stk_request', {
      p_checkout_request_id: callback.CheckoutRequestID,
      p_result_code: Number(callback.ResultCode),
      p_amount: value('Amount') == null ? null : Number(value('Amount')),
      p_receipt: value('MpesaReceiptNumber') == null ? null : String(value('MpesaReceiptNumber'))
    });
    sendJson(response, 200, { ResultCode: 0, ResultDesc: result?.status === 'paid' ? 'Payment recorded.' : 'Callback received.' });
  } catch (error) {
    console.error('Daraja callback processing failed:', error.message);
    sendJson(response, 500, { ResultCode: 1, ResultDesc: 'Payment callback could not be verified or processed.' });
  }
}

async function handleRequest(request, response) {
  try {
    const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);

    if (url.pathname === '/api/daraja/callback') {
      if (request.method !== 'POST') return sendJson(response, 405, { error: 'Method not allowed.' });
      return await handleDarajaCallback(request, response);
    }

    if (url.pathname === '/api/daraja/stkpush') {
      if (request.method !== 'POST') return sendJson(response, 405, { error: 'Method not allowed.' });
      if (!allowApiRequest(request, response, 'stkpush', 10, 60_000)) return;
      const body = await readJson(request);
      const phone = normalizePhone(body.phone);
      const items = normalizeItems(body.items);
      const customer = body.customer && typeof body.customer === 'object' ? body.customer : {};
      const result = await initiateDarajaPayment(phone, items, customer);
      return sendJson(response, 200, { ...result, phone });
    }

    if (url.pathname === '/api/daraja/status') {
      if (request.method !== 'GET') return sendJson(response, 405, { error: 'Method not allowed.' });
      if (!allowApiRequest(request, response, 'status', 120, 60_000)) return;
      requireDarajaConfig();
      const checkoutRequestId = url.searchParams.get('id') || '';
      if (!/^ws_[\w-]{4,200}$/i.test(checkoutRequestId)) return sendJson(response, 400, { error: 'Invalid checkout request ID.' });
      const status = await supabaseRpc('get_daraja_stk_status', { p_checkout_request_id: checkoutRequestId });
      return sendJson(response, 200, status || { status: 'not_found' });
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return sendMethodNotAllowed(response, 'GET, HEAD');
    }
    const requestedPath = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const file = path.resolve(root, `.${requestedPath}`);
    const relativePath = path.relative(root, file);
    if (!file.startsWith(`${root}${path.sep}`) || relativePath.split(path.sep).some(part => part.startsWith('.')) || relativePath === 'server.js' || relativePath.startsWith(`lib${path.sep}`)) {
      return sendForbidden(response);
    }
    const contentType = contentTypes[path.extname(file).toLowerCase()];
    if (!contentType) return sendNotFound(response);
    const content = await readFile(file);
    response.writeHead(200, { ...securityHeaders, 'Content-Type': contentType, 'Cache-Control': 'no-cache' });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch (error) {
    const isApi = String(request.url || '').startsWith('/api/');
    if (isApi) {
      console.error('API request failed:', error.message || 'Unknown error');
      sendJson(response, 400, { error: 'Request failed. Check the submitted details and try again.' });
    } else if (error.code === 'ENOENT') sendNotFound(response);
    else sendBadRequest(response);
  }
}

createServer(handleRequest).listen(port, () => {
  console.log(`Easymart site and Daraja sandbox API listening on port ${port}`);
});
