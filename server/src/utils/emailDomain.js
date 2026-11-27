import dns from 'dns/promises';

const COMMON_DOMAIN_TYPOS = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.co': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'hotmal.com': 'hotmail.com'
};

/**
 * Verifies that an email address's domain is not a known typo and has valid MX records.
 * @param {string} email
 * @returns {Promise<{ valid: boolean, reason?: string }>}
 */
export async function verifyEmailDomain(email) {
  const domain = String(email || '').split('@')[1]?.toLowerCase().trim();
  if (!domain) {
    return { valid: false, reason: 'Invalid email domain.' };
  }

  if (COMMON_DOMAIN_TYPOS[domain]) {
    return {
      valid: false,
      reason: `Did you mean @${COMMON_DOMAIN_TYPOS[domain]}? Please check your email address.`
    };
  }

  try {
    const mxRecords = await Promise.race([
      dns.resolveMx(domain),
      new Promise((_, reject) => setTimeout(() => reject(new Error('DNS_TIMEOUT')), 3000))
    ]);

    if (!Array.isArray(mxRecords) || mxRecords.length === 0) {
      return {
        valid: false,
        reason: 'Email domain cannot receive mail. Please enter a valid email address.'
      };
    }

    return { valid: true };
  } catch (err) {
    if (err.message === 'DNS_TIMEOUT') {
      // Do not block registration if DNS lookup times out transiently
      return { valid: true };
    }
    if (err.code === 'ENOTFOUND' || err.code === 'ENODATA' || err.code === 'ENOTIMP') {
      return {
        valid: false,
        reason: 'Email domain does not exist. Please enter a real email address.'
      };
    }
    return { valid: true };
  }
}
