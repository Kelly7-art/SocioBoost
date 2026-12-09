// api/_prices.js
// One shared price list for create-order.js and webhook.js.
// The "_" at the start tells Vercel this is not a public page.

const MAX_QTY = 10000;

// price = cedis for every "per" units, min = smallest order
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

function expectedAmount(platform, service, qty) {
  const item = PRICES[platform] && PRICES[platform][service];
  if (!item || !Number.isFinite(qty)) return null;
  return Math.round((qty / item.per) * item.price * 100) / 100;
}

module.exports = { PRICES, MAX_QTY, expectedAmount };
