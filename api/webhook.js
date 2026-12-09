// api/webhook.js
// STEP A (temporary): only LOG what Nardopay sends. It does not start any order.
// After we see the real message, we replace this with the real version.

module.exports = async (req, res) => {
  console.log('WEBHOOK METHOD:', req.method);
  console.log('WEBHOOK HEADERS:', JSON.stringify(req.headers));
  console.log('WEBHOOK BODY:', JSON.stringify(req.body));

  // Always answer 200 so Nardopay knows we got it
  return res.status(200).json({ received: true });
};
