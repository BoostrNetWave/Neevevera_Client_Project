/**
 * Shared input-sanitization & field-whitelisting helpers.
 */

/**
 * Escapes regex metacharacters and caps length to prevent ReDoS on MongoDB regex queries.
 */
export function escapeRegex(value, maxLen = 100) {
  const str = String(value ?? '').trim().slice(0, maxLen);
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Returns a new object containing only whitelisted keys from `source`.
 */
export function pickFields(source, allowedKeys) {
  if (!source || typeof source !== 'object') return {};
  const out = {};
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) {
      out[key] = source[key];
    }
  }
  return out;
}

/**
 * Strips executable HTML vectors (<script>, <iframe>, <object>, <embed>, <svg>,
 * inline event handlers, and javascript:/vbscript:/data:text/html URIs) on write.
 */
export function stripUnsafeHtml(html) {
  if (!html || typeof html !== 'string') return '';
  return html
    .replace(/<(script|style|iframe|object|embed|svg|math|form)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|form)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html):[\s\S]*?\2/gi, '$1=$2#$2');
}
