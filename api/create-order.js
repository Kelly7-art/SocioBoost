// api/create-order.js
// Runs on Vercel (server). The browser never sees your API key.

const NARDOPAY_URL = 'https://mczqwqsvumfsneoknlep.supabase.co/functions/v1/create-payment-link-api';
const SITE = 'https://socioboost.vercel.app';
const MAX_QTY = 10000;

// Same prices as the order page. The server is the one that decides the price.
// price = cedis for every "per" units, min = smallest order.
const PRICES = {
  tiktok: {
    followers: { min: 500, price: 30, per: 500 },
    likes: { min: 1000, price: 15, per: 1000 },
    views: { min: 5000, price: 20, per: 5000 }
  },
  instagram: {
    followers: { min: 500, price: 30, per: 500 },
    likes: { min: 1000, price: 15, per: 1000 },
    views: { min: 1000, price: 12, per: 1000 }
  },
  facebook: {
    followers: { min: 500, price: 30, per: 500 },
    views: { min: 1000, price: 12, per: 1000 }
  },
  telegram: {
    subscribers: { min: 500, price: 40, per: 500 },
    reactions: { min: 1000, price: 30, per: 1000 },
    views: { min: 1000, price: 12, per: 1000 }
  },
  whatsapp: {
    followers: { min: 100, price: 35, per: 100 },
    reactions: { min: 500, price: 35, per: 500 }
  }
};

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed.' });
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
  let amount = Math.round((qty / item.per) * item.price * 100) / 100;

  // TEMPORARY TEST SWITCH: remove this line after the webhook test.
  // It only works when you add TEST_AMOUNT in Vercel. Delete that variable when done.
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
        webhook_url: SITE + '/api/webhook',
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
  
