const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// Strict keys where SQL tautologies / stacked statements / comments are never legitimate input.
const STRICT_SQLI_FIELDS = new Set([
  'identifier',
  'email',
  'mobile',
  'role',
  'status',
  'category',
  'categoryName',
  'ngoId',
  'pickerId',
  'donationId',
  'orderId',
  'productId',
  'addressId',
  'campaignId',
  'token',
  'sku',
  'upiId',
  'pincode',
  'donationCode',
  'orderCode',
  'campaignCode',
]);

const SQL_INJECTION_PATTERNS = [
  /(\bUNION\s+(ALL\s+)?SELECT\b)/i,
  /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|EXEC|EXECUTE)\b[\s\S]*\b(FROM|INTO|TABLE|DATABASE|WHERE)\b)/i,
  /(;\s*(DROP|DELETE|TRUNCATE|ALTER|INSERT|UPDATE|EXEC|CREATE)\b)/i,
  /(['"`]\s*(OR|AND)\s+['"`]?\w+['"`]?\s*=\s*['"`]?\w+)/i,
  /(\b(OR|AND)\s+1\s*=\s*1\b|\bOR\s+TRUE\b)/i,
  /(\b(SLEEP|BENCHMARK|PG_SLEEP|WAITFOR\s+DELAY)\s*\()/i,
  /(\/\*[\s\S]*\*\/)/,
];

function createSecurityError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

export function hasSqlInjectionSignature(value) {
  if (typeof value !== 'string') return false;
  if (value.includes('\0')) return true;
  return SQL_INJECTION_PATTERNS.some((pattern) => pattern.test(value));
}

function inspectValue(value, source, currentKey = '', depth = 0) {
  if (depth > 15) {
    throw createSecurityError('Request payload exceeds maximum supported nesting depth.');
  }
  if (value === null || value === undefined || Buffer.isBuffer(value)) {
    return;
  }

  if (typeof value === 'string') {
    if (value.includes('\0')) {
      throw createSecurityError('Invalid null byte detected in input.');
    }
    const shouldCheckSql =
      source === 'query' ||
      source === 'params' ||
      STRICT_SQLI_FIELDS.has(currentKey);
    if (shouldCheckSql && hasSqlInjectionSignature(value)) {
      throw createSecurityError(
        `Rejected unsafe query or SQL-injection-like pattern in field "${currentKey || source}".`,
      );
    }
    return;
  }

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      inspectValue(value[i], source, currentKey, depth + 1);
    }
    return;
  }

  if (typeof value === 'object') {
    const keys = Object.keys(value);
    for (const key of keys) {
      if (FORBIDDEN_KEYS.has(key) || key.startsWith('$') || key.includes('.')) {
        throw createSecurityError(
          `Disallowed operator or key "${key}" detected in ${source}. Query operators are not permitted.`,
        );
      }
      inspectValue(value[key], source, key, depth + 1);
    }
  }
}

/**
 * Global request sanitizer blocking NoSQL operator selectors ($ne, $gt, $where, ...),
 * prototype-pollution keys, dot-path traversal keys, null bytes, and SQL injection payloads.
 */
export function injectionSanitizer(req, _res, next) {
  try {
    inspectValue(req.params, 'params');
    inspectValue(req.query, 'query');
    inspectValue(req.body, 'body');
    return next();
  } catch (err) {
    return next(err);
  }
}
