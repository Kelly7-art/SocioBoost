// api/webhook.js
// Nardopay calls this when a payment is completed.
// It checks the message, then sends the order to your Telegram.

const crypto = require('crypto');
const { expectedAmount } = require('./_prices');

// Make text safe for Telegram HTML
const esc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function sameSecret(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = async (req, res) => {
  // Opening this page in a browser is fine; it just says "ready"
  if (req.method !== 'POST') {
    return res.status(200).json({ received: true });
  }

  // 1. Only Nardopay knows the secret word in the address
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret || !sameSecret(req.query && req.query.key, secret)) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  // 2. Only act on completed payments
  const b = req.body || {};
  if (b.event !== 'payment.completed' || b.status !== 'completed') {
    return res.status(200).json({ ignored: true });
  }

  // 3. Check the amount against our own price list
  const m = b.metadata || {};
  const paid = Number(b.amount);
  const expected = expectedAmount(m.platform, m.service, Number(m.quantity));
  let warning = '';

  if (expected === null) {
    warning = '⚠️ No order details came with this payment. Check the Nardopay dashboard.';
  } else if (b.currency !== 'GHS') {
    warning = `⚠️ Currency is ${esc(b.currency)}, not GHS. Do NOT start this order.`;
  } else if (!process.env.TEST_AMOUNT && Math.abs(paid - expected) > 0.01) {
    warning = `⚠️ AMOUNT DOES NOT MATCH. Expected GHS ${expected}. Do NOT start this order.`;
  }

  // 4. Send the order to Telegram
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.error('Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID.');
    return res.status(500).json({ message: 'Telegram is not set up.' });
  }

  const text = [
    '🔔 <b>PAID ORDER - SOCIOBOOST</b> 🔔',
    warning ? `\n<b>${warning}</b>` : '',
    '',
    '━━━━━━━━━━━━━━━━━━━━━',
    `📱 <b>Platform:</b> ${esc(m.platform)}`,
    `🎯 <b>Service:</b> ${esc(m.service)}`,
    `📊 <b>Quantity:</b> ${esc(m.quantity)}`,
    `💰 <b>Paid:</b> ${esc(b.currency)} ${esc(b.amount)}`,
    '━━━━━━━━━━━━━━━━━━━━━',
    `🔗 <b>Link:</b> ${esc(m.link)}`,
    `👤 <b>Payer:</b> ${esc(b.payer_name)}`,
    `📧 <b>Payer email:</b> ${esc(b.payer_email)}`,
    `📧 <b>Email on form:</b> ${esc(m.email || 'Not provided')}`,
    '━━━━━━━━━━━━━━━━━━━━━',
    `🧾 <b>Order ID:</b> <code>${esc(m.order_id)}</code>`,
    `🔖 <b>Transaction:</b> <code>${esc(b.transaction_id)}</code>`,
    `🕐 <b>Time:</b> ${esc(b.created_at)}`
  ].join('\n');

  try {
    const tg = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: text, parse_mode: 'HTML' })
    });
    if (!tg.ok) {
      console.error('Telegram error:', tg.status, await tg.text());
      return res.status(500).json({ message: 'Could not send to Telegram.' });
    }
    return res.status(200).json({ received: true });
  } catch (err) {
    console.error('Webhook failed:', err);
    return res.status(500).json({ message: 'Webhook failed.' });
  }
};
