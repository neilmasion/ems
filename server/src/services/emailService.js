import nodemailer from 'nodemailer';
import { generateQRDataURL } from './qrService.js';

/**
 * Creates and returns a Nodemailer transporter configured with environment variables.
 * 
 * @returns {nodemailer.Transporter}
 */
export function createTransporter() {
  const host = process.env.MAIL_HOST || 'smtp.ethereal.email';
  const port = parseInt(process.env.MAIL_PORT || '587', 10);
  const user = process.env.MAIL_USER;
  const pass = process.env.MAIL_PASS;

  const config = {
    host,
    port,
    secure: port === 465,
    auth: user && pass ? { user, pass } : undefined
  };

  return nodemailer.createTransport(config);
}

/**
 * Formats a date for email presentation.
 * 
 * @param {Date|string} date 
 * @returns {string}
 */
function formatDate(date) {
  try {
    return new Date(date).toLocaleString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short'
    });
  } catch {
    return String(date);
  }
}

/**
 * Sends a registration confirmation email with event details and inline QR code.
 * 
 * @param {Object} attendee - { fullName, email }
 * @param {Object} event - { title, venue, startsAt, endsAt, description }
 * @param {string} ticketCode - Unique ticket code
 * @param {string} qrDataURL - Base64 PNG data URL of the QR code
 * @returns {Promise<Object>} Send mail result
 */
export async function sendRegistrationEmail(attendee, event, ticketCode, qrDataURL) {
  try {
    const transporter = createTransporter();
    const fromAddress = process.env.MAIL_FROM || process.env.MAIL_USER || 'no-reply@ems.local';

    const base64Data = qrDataURL.includes(';base64,')
      ? qrDataURL.split(';base64,').pop()
      : qrDataURL;

    const formattedStart = formatDate(event.startsAt);
    const formattedEnd = formatDate(event.endsAt);

    const mailOptions = {
      from: `"Event Management System" <${fromAddress}>`,
      to: `"${attendee.fullName}" <${attendee.email}>`,
      subject: `Registration Confirmed: ${event.title}`,
      text: `Hello ${attendee.fullName},\n\nYour registration for "${event.title}" is confirmed!\n\nTicket Code: ${ticketCode}\nVenue: ${event.venue}\nStarts: ${formattedStart}\nEnds: ${formattedEnd}\n\nPlease present your ticket code or QR code upon entry.\n\nThank you!`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f3f4f6; margin: 0; padding: 20px; }
            .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
            .header { background: #1e1b4b; color: #ffffff; padding: 28px; text-align: center; }
            .header h1 { margin: 0 0 8px 0; font-size: 22px; font-weight: 700; }
            .header p { margin: 0; font-size: 14px; opacity: 0.9; }
            .content { padding: 32px 28px; color: #374151; }
            .event-card { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin-bottom: 24px; }
            .event-detail { margin: 8px 0; font-size: 15px; }
            .event-detail strong { color: #111827; }
            .ticket-section { text-align: center; margin: 28px 0 16px 0; }
            .ticket-code { display: inline-block; font-size: 24px; font-weight: 800; letter-spacing: 2px; color: #4338ca; background: #e0e7ff; padding: 10px 24px; border-radius: 6px; margin-bottom: 20px; }
            .qr-image { width: 220px; height: 220px; border-radius: 8px; border: 1px solid #e5e7eb; margin: 0 auto; display: block; }
            .footer { background: #f9fafb; border-top: 1px solid #e5e7eb; padding: 18px 28px; text-align: center; font-size: 12px; color: #6b7280; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Registration Confirmed!</h1>
              <p>We are excited to see you at the event.</p>
            </div>
            <div class="content">
              <p>Hello <strong>${attendee.fullName}</strong>,</p>
              <p>You have successfully registered for <strong>${event.title}</strong>.</p>
              
              <div class="event-card">
                <div class="event-detail"><strong>Venue:</strong> ${event.venue}</div>
                <div class="event-detail"><strong>Starts:</strong> ${formattedStart}</div>
                <div class="event-detail"><strong>Ends:</strong> ${formattedEnd}</div>
              </div>

              <div class="ticket-section">
                <p style="margin-bottom: 8px; color: #6b7280; font-size: 14px;">Your Official Ticket Code</p>
                <div class="ticket-code">${ticketCode}</div>
                <p style="margin-bottom: 12px; font-size: 13px; color: #4b5563;">Present this QR code to door staff for check-in:</p>
                <img src="cid:ticket-qrcode" alt="QR Code Ticket" class="qr-image" />
              </div>
            </div>
            <div class="footer">
              <p>This is an automated notification. Please do not reply directly to this email.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      attachments: [
        {
          filename: `ticket-${ticketCode}.png`,
          content: base64Data,
          encoding: 'base64',
          cid: 'ticket-qrcode'
        }
      ]
    };

    const info = await transporter.sendMail(mailOptions);
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log(`[Email] Registration preview URL: ${previewUrl}`);
    }
    return info;
  } catch (error) {
    console.error(`[Email] Failed to send registration email to ${attendee.email}:`, error.message);
    // Return null rather than crashing the registration flow
    return null;
  }
}

/**
 * Sends a promotion notification email when an attendee is promoted from the waitlist to confirmed.
 * 
 * @param {Object} attendee - { fullName, email }
 * @param {Object} event - { title, venue, startsAt, endsAt }
 * @param {string} ticketCode - Unique ticket code
 * @returns {Promise<Object>} Send mail result
 */
export async function sendPromotionEmail(attendee, event, ticketCode) {
  try {
    const transporter = createTransporter();
    const fromAddress = process.env.MAIL_FROM || process.env.MAIL_USER || 'no-reply@ems.local';

    let qrAttachment = [];
    let qrHtml = '';

    try {
      const qrDataURL = await generateQRDataURL(ticketCode);
      const base64Data = qrDataURL.includes(';base64,')
        ? qrDataURL.split(';base64,').pop()
        : qrDataURL;

      qrAttachment = [
        {
          filename: `ticket-${ticketCode}.png`,
          content: base64Data,
          encoding: 'base64',
          cid: 'ticket-qrcode'
        }
      ];
      qrHtml = `
        <div style="text-align: center; margin-top: 20px;">
          <p style="margin-bottom: 8px; font-size: 13px; color: #4b5563;">Your Check-in QR Code:</p>
          <img src="cid:ticket-qrcode" alt="QR Code" style="width: 200px; height: 200px; border-radius: 8px; border: 1px solid #e5e7eb;" />
        </div>
      `;
    } catch (qrErr) {
      console.warn('[Email] Could not generate QR code for promotion email:', qrErr.message);
    }

    const formattedStart = formatDate(event.startsAt);
    const formattedEnd = formatDate(event.endsAt);

    const mailOptions = {
      from: `"Event Management System" <${fromAddress}>`,
      to: `"${attendee.fullName}" <${attendee.email}>`,
      subject: `Great News! You've Been Confirmed for: ${event.title}`,
      text: `Hello ${attendee.fullName},\n\nA spot opened up and your registration for "${event.title}" has been promoted from the waitlist to CONFIRMED!\n\nTicket Code: ${ticketCode}\nVenue: ${event.venue}\nStarts: ${formattedStart}\nEnds: ${formattedEnd}\n\nWe look forward to seeing you there!`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f3f4f6; margin: 0; padding: 20px; }
            .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
            .header { background: #047857; color: #ffffff; padding: 28px; text-align: center; }
            .header h1 { margin: 0 0 8px 0; font-size: 22px; font-weight: 700; }
            .header p { margin: 0; font-size: 14px; opacity: 0.9; }
            .content { padding: 32px 28px; color: #374151; }
            .badge { display: inline-block; background-color: #d1fae5; color: #065f46; font-weight: 700; font-size: 13px; padding: 4px 12px; border-radius: 9999px; margin-bottom: 16px; }
            .event-card { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin-bottom: 24px; }
            .event-detail { margin: 8px 0; font-size: 15px; }
            .event-detail strong { color: #111827; }
            .ticket-section { text-align: center; margin: 24px 0; }
            .ticket-code { display: inline-block; font-size: 24px; font-weight: 800; letter-spacing: 2px; color: #047857; background: #d1fae5; padding: 10px 24px; border-radius: 6px; }
            .footer { background: #f9fafb; border-top: 1px solid #e5e7eb; padding: 18px 28px; text-align: center; font-size: 12px; color: #6b7280; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>You're Off the Waitlist!</h1>
              <p>A spot opened up and your ticket is now confirmed.</p>
            </div>
            <div class="content">
              <span class="badge">STATUS: CONFIRMED</span>
              <p>Hello <strong>${attendee.fullName}</strong>,</p>
              <p>A registered attendee has cancelled their spot, and you have been promoted from the waitlist to <strong>confirmed</strong> for <strong>${event.title}</strong>.</p>
              
              <div class="event-card">
                <div class="event-detail"><strong>Venue:</strong> ${event.venue}</div>
                <div class="event-detail"><strong>Starts:</strong> ${formattedStart}</div>
                <div class="event-detail"><strong>Ends:</strong> ${formattedEnd}</div>
              </div>

              <div class="ticket-section">
                <p style="margin-bottom: 8px; color: #6b7280; font-size: 14px;">Your Ticket Code</p>
                <div class="ticket-code">${ticketCode}</div>
              </div>

              ${qrHtml}
            </div>
            <div class="footer">
              <p>We look forward to having you! If you can no longer attend, please notify the organizers so another person can take your spot.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      attachments: qrAttachment
    };

    const info = await transporter.sendMail(mailOptions);
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log(`[Email] Promotion preview URL: ${previewUrl}`);
    }
    return info;
  } catch (error) {
    console.error(`[Email] Failed to send promotion email to ${attendee.email}:`, error.message);
    return null;
  }
}
