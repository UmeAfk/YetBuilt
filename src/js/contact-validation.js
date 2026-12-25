'use strict';

// One set of rules for the browser form and the collection API.
((root) => {
  function normaliseName(value) {
    return typeof value === 'string' ? value.normalize('NFKC').trim().replace(/\s+/gu, ' ') : '';
  }

  function validName(value) {
    const name = normaliseName(value);
    const letters = Array.from(name.replace(/[^\p{L}]/gu, '').toLocaleLowerCase());
    return name.length >= 2 && name.length <= 100 && letters.length >= 2
      && /^[\p{L}\p{M}]+(?:(?:[.'’-] ?| )[\p{L}\p{M}]+)*\.?$/u.test(name)
      && !(letters.length > 2 && letters.every(letter => letter === letters[0]));
  }

  function nationalMobile(value) {
    if (typeof value !== 'string') return '';
    const text = value.normalize('NFKC').trim();
    if (/[^\d+\s().-]/u.test(text)) return '';
    let digits = text.replace(/[\s().-]/gu, '');
    if (digits.startsWith('+91')) digits = digits.slice(3);
    else if (digits.startsWith('0091')) digits = digits.slice(4);
    else if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
    return /^\d{10}$/.test(digits) ? digits : '';
  }

  function validMobile(value) {
    const digits = nationalMobile(value);
    if (!/^[6-9]\d{9}$/.test(digits)) return false;
    // Reject repeated digits/blocks and obvious ascending/descending dummy runs.
    if (/^(\d{1,5})\1+$/.test(digits) || /(\d)\1{6}/.test(digits)) return false;
    if ('01234567890123456789'.includes(digits) || '98765432109876543210'.includes(digits)) return false;
    return true;
  }

  function formatMobile(value) {
    const digits = value.replace(/\D/g, '').slice(0, 10);
    return [digits.slice(0,4), digits.slice(4,7), digits.slice(7,10)].filter(Boolean).join(' ');
  }

  // randomUUID is restricted to secure contexts. Local previews on a LAN
  // can still use the browser's cryptographic random bytes.
  function randomId() {
    if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  }

  const validation = Object.freeze({ normaliseName, validName, nationalMobile, validMobile, formatMobile, randomId });
  if (typeof module === 'object' && module.exports) module.exports = validation;
  else root.MayfairContact = validation;
})(globalThis);
