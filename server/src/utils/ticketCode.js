import crypto from 'crypto';

/**
 * Generates a unique ticket code.
 * Uses crypto.randomBytes(6), converts to base36 uppercase, and formats as XXX-XXXXXX (e.g., CDM-7K3P9Q).
 * 
 * @param {string} [prefix] Optional prefix for the first 3 characters.
 * @returns {string} Formatted ticket code.
 */
export function generateTicketCode(prefix) {
  const bytes = crypto.randomBytes(6);
  const base36 = BigInt('0x' + bytes.toString('hex'))
    .toString(36)
    .toUpperCase()
    .padStart(9, '0');

  const codeString = base36.slice(-9);
  const part1 = prefix
    ? prefix.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3).padEnd(3, 'X')
    : codeString.slice(0, 3);
  const part2 = codeString.slice(3, 9);

  return `${part1}-${part2}`;
}
