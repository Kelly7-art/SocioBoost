// api/create-order.js
// Runs on Vercel (server). The browser never sees your API key.

const { PRICES, MAX_QTY, expectedAmount } = require('./_prices');

const NARDOPAY_URL = 'https://mczqwqsvumfsneoknlep.supabase.co/functions/v1/create-payment-link-api';
const SITE = 'https://socioboost.vercel.app';

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed.' });
  }

  // The webhook needs a secret word, so nobody can fake a "paid" message
  if (!process.env.WEBHOOK_SECRET || !process.env.NARDOPAY_KEY) {
    console.error('Missing NARDOPAY_KEY or WEBHOOK_SECRET in Vercel settings.');
    return res.status(500).json({ message: 'The shop is not ready yet.' });
  }

  const { platform, service, link, quantity, email } = req.body || {};

  // 1. Check what the customer sent
  const item = PRICES[platform] && PRICES[platform][service];
  const qty = Number(quantity);

  if (!item || !Number.isInteger(qty) || qty < item.min || qty > MAX_QTY) {
    return res.status(400).json({ message: 'This order is not valid.' });
  }
  if (!/^https?:\/\/\S+\.\S+/i.test(String(link || '')) || String(link).length > 500) {
    return res.status(400).json({ message: 'The link is not valid.' });
  }

  // 2. Work out the price on the server
  let amount = expectedAmount(platform, service, qty);

  // TEMPORARY TEST SWITCH: works only if TEST_AMOUNT is set in Vercel.
  // Delete that variable (and this line) when your tests are done.
  if (process.env.TEST_AMOUNT) amount = Number(process.env.TEST_AMOUNT);

  // 3. Make our own order number
  const orderId = 'SB-' + Date.now().toString(36).toUpperCase() +
    Math.random().toString(36).slice(2, 6).toUpperCase();

  // 4. Ask Nardopay for a payment link
  try {
    const response = await fetch(NARDOPAY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + process.env.NARDOPAY_KEY
      },
      body: JSON.stringify({
        link_type: 'payment',
        product_name: `Socioboost - ${qty.toLocaleString('en-US')} ${platform} ${service}`,
        amount: amount,
        amount_mode: 'fixed',
        metadata: {
          order_id: orderId,
          platform: platform,
          service: service,
          quantity: qty,
          link: String(link),
          email: String(email || '').slice(0, 200)
        },
        webhook_url: SITE + '/api/webhook?key=' + encodeURIComponent(process.env.WEBHOOK_SECRET),
        redirect_url: SITE + '/pay.html'
      })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.url) {
      console.error('Nardopay error:', response.status, data);
      return res.status(502).json({ message: 'We could not start your payment.' });
    }

    return res.status(200).json({ url: data.url, orderId: orderId });
  } catch (err) {
    console.error('create-order failed:', err);
    return res.status(502).json({ message: 'We could not start your payment.' });
  }
};
      
