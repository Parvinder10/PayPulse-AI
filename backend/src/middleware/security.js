const SENSITIVE_KEYS = new Set(['cardNumber', 'card_number', 'pan', 'cvv', 'cvc', 'pin', 'password', 'secret']);

function stripSensitivePaymentFields(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    for (const key of Object.keys(req.body)) {
      if (SENSITIVE_KEYS.has(key)) {
        delete req.body[key];
      }
    }
  }
  next();
}

const requestWindow = new Map();

function apiRateLimiter(maxPerMin = 240) {
  return (req, res, next) => {
    const ip = req.ip || 'local';
    const now = Date.now();
    const list = (requestWindow.get(ip) || []).filter((ts) => now - ts < 60000);
    if (list.length >= maxPerMin) {
      return res.status(429).json({ message: 'Rate limit exceeded. Try again shortly.' });
    }
    list.push(now);
    requestWindow.set(ip, list);
    next();
  };
}

module.exports = { stripSensitivePaymentFields, apiRateLimiter };
