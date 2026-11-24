import QRCode from 'qrcode';

/**
 * Generates a base64 Data URL PNG for the given ticket code.
 * 
 * @param {string} ticketCode - The ticket code to encode in the QR code.
 * @returns {Promise<string>} Base64 data URL string representing the QR code PNG image.
 */
export async function generateQRDataURL(ticketCode) {
  if (!ticketCode) {
    throw new Error('Ticket code is required to generate QR code');
  }

  return await QRCode.toDataURL(ticketCode, {
    width: 300,
    margin: 2,
    color: {
      dark: '#1e1b4b',
      light: '#ffffff'
    }
  });
}
