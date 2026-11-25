import nodemailer from 'nodemailer';
import { generateQRDataURL } from './qrService.js';

let cachedTestAccount = null;

/**
 * Escapes HTML special characters to prevent HTML injection in email templates.
 */
function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sends an email via a Google Apps Script Web App webhook (uses GmailApp over HTTPS).
 * @returns {Promise<Object>}
 */
async function sendViaGmailWebhook({ to, subject, html, text, qrBase64, qrFilename }) {
  const webhookUrl = process.env.GMAIL_WEBHOOK_URL;
  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to, subject, html, text, qrBase64, qrFilename })
  });

  if (!response.ok) {
    throw new Error(`Gmail webhook HTTP error ${response.status}`);
  }

  const result = await response.json().catch(() => ({ ok: true }));
  if (result && result.ok === false) {
    throw new Error(`Gmail webhook error: ${result.error}`);
  }

  console.log(`[Email] Sent via Gmail webhook to ${to}`);
  return result;
}

/**
 * Sends an email via Resend HTTP API.
 * @returns {Promise<Object|null>}
 */
async function sendViaResend({ to, subject, html, text, attachments = [] }) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromAddress = process.env.MAIL_FROM || 'Event Management System <onboarding@resend.dev>';

  const body = {
    from: fromAddress,
    to: Array.isArray(to) ? to : [to],
    subject,
    html,
    text
  };

  if (attachments.length > 0) {
    body.attachments = attachments.map(att => ({
      filename: att.filename,
      content: att.content // base64 string
    }));
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(`Resend API error ${response.status}: ${JSON.stringify(errorData)}`);
  }

  const result = await response.json();
  console.log(`[Email] Sent via Resend: ${result.id}`);
  return result;
}

/**
 * Creates and returns a Nodemailer transporter configured with environment variables.
 * Falls back to an auto-generated Ethereal test account if real SMTP credentials are not configured.
 *
 * @returns {Promise<{ transporter: nodemailer.Transporter, fromAddress: string }>}
 */
export async function createTransporter() {
  const host = process.env.MAIL_HOST || 'smtp.ethereal.email';
  const port = parseInt(process.env.MAIL_PORT || '587', 10);
  const user = process.env.MAIL_USER;
  const pass = process.env.MAIL_PASS;

  const hasConfiguredAuth =
    user &&
    pass &&
    !user.includes('your-ethereal-user') &&
    !pass.includes('your-ethereal-password');

  if (hasConfiguredAuth) {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass }
    });
    return {
      transporter,
      fromAddress: process.env.MAIL_FROM || user
    };
  }

  // Fallback to auto-created Ethereal test account for local/dev verification
  if (!cachedTestAccount) {
    cachedTestAccount = await nodemailer.createTestAccount();
    console.log(`[Email] Created Ethereal test account: ${cachedTestAccount.user}`);
  }

  const transporter = nodemailer.createTransport({
    host: cachedTestAccount.smtp.host,
    port: cachedTestAccount.smtp.port,
    secure: cachedTestAccount.smtp.secure,
    auth: {
      user: cachedTestAccount.user,
      pass: cachedTestAccount.pass
    }
  });

  return {
    transporter,
    fromAddress: process.env.MAIL_FROM || cachedTestAccount.user
  };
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
    const base64Data = qrDataURL.includes(';base64,')
      ? qrDataURL.split(';base64,').pop()
      : qrDataURL;

    const formattedStart = formatDate(event.startsAt);
    const formattedEnd = formatDate(event.endsAt);
    const safeName = escapeHtml(attendee.fullName);
    const safeTitle = escapeHtml(event.title);
    const safeVenue = escapeHtml(event.venue);
    const safeCode = escapeHtml(ticketCode);

    const subject = `Registration Confirmed: ${event.title}`;
    const text = `Hello ${attendee.fullName},\n\nYour registration for "${event.title}" is confirmed!\n\nTicket Code: ${ticketCode}\nVenue: ${event.venue}\nStarts: ${formattedStart}\nEnds: ${formattedEnd}\n\nPlease present your ticket code or QR code upon entry.\n\nThank you!`;
    const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f7fe; margin: 0; padding: 20px; }
            .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; }
            .header { background: #1d4ed8; color: #ffffff; padding: 28px; text-align: center; }
            .header h1 { margin: 0 0 8px 0; font-size: 22px; font-weight: 700; }
            .header p { margin: 0; font-size: 14px; opacity: 0.9; }
            .content { padding: 32px 28px; color: #334155; }
            .event-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin-bottom: 24px; }
            .event-detail { margin: 8px 0; font-size: 15px; }
            .event-detail strong { color: #0f172a; }
            .ticket-section { text-align: center; margin: 28px 0 16px 0; }
            .ticket-code { display: inline-block; font-size: 24px; font-weight: 800; letter-spacing: 2px; color: #1d4ed8; background: #eff6ff; padding: 10px 24px; border-radius: 6px; margin-bottom: 20px; }
            .footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 18px 28px; text-align: center; font-size: 12px; color: #64748b; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Registration Confirmed!</h1>
              <p>We are excited to see you at the event.</p>
            </div>
            <div class="content">
              <p>Hello <strong>${safeName}</strong>,</p>
              <p>You have successfully registered for <strong>${safeTitle}</strong>.</p>
              
              <div class="event-card">
                <div class="event-detail"><strong>Venue:</strong> ${safeVenue}</div>
                <div class="event-detail"><strong>Starts:</strong> ${formattedStart}</div>
                <div class="event-detail"><strong>Ends:</strong> ${formattedEnd}</div>
              </div>

              <div class="ticket-section">
                <p style="margin-bottom: 8px; color: #64748b; font-size: 14px;">Your Official Ticket Code</p>
                <div class="ticket-code">${safeCode}</div>
                <p style="margin-bottom: 12px; font-size: 13px; color: #475569;">Your QR code ticket is attached below. Present it to door staff for check-in.</p>
              </div>
            </div>
            <div class="footer">
              <p>This is an automated notification. Please do not reply directly to this email.</p>
            </div>
          </div>
        </body>
        </html>
      `;

    const inlineQrHtml = html.replace(
      'Your QR code ticket is attached below. Present it to door staff for check-in.',
      'Present this QR code to door staff for check-in:</p><img src="cid:ticket-qrcode" alt="QR Code Ticket" style="width: 220px; height: 220px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 0 auto; display: block;" /><p>'
    );

    // 1. Use Google Apps Script Gmail webhook if configured (free, sends from your Gmail to anyone)
    if (process.env.GMAIL_WEBHOOK_URL) {
      return await sendViaGmailWebhook({
        to: attendee.email,
        subject,
        html: inlineQrHtml,
        text,
        qrBase64: base64Data,
        qrFilename: `ticket-${ticketCode}.png`
      });
    }

    // 2. Use Resend API if key is configured
    if (process.env.RESEND_API_KEY) {
      return await sendViaResend({
        to: attendee.email,
        subject,
        html,
        text,
        attachments: [{
          filename: `ticket-${ticketCode}.png`,
          content: base64Data
        }]
      });
    }

    // 3. Fallback to nodemailer (local dev / SMTP)
    const { transporter, fromAddress } = await createTransporter();
    const mailOptions = {
      from: `"Event Management System" <${fromAddress}>`,
      to: `"${attendee.fullName}" <${attendee.email}>`,
      subject,
      text,
      html: inlineQrHtml,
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
    let qrBase64 = null;
    try {
      const qrDataURL = await generateQRDataURL(ticketCode);
      qrBase64 = qrDataURL.includes(';base64,')
        ? qrDataURL.split(';base64,').pop()
        : qrDataURL;
    } catch (qrErr) {
      console.warn('[Email] Could not generate QR code for promotion email:', qrErr.message);
    }

    const formattedStart = formatDate(event.startsAt);
    const formattedEnd = formatDate(event.endsAt);

    const subject = `Great News! You've Been Confirmed for: ${event.title}`;
    const text = `Hello ${attendee.fullName},\n\nA spot opened up and your registration for "${event.title}" has been promoted from the waitlist to CONFIRMED!\n\nTicket Code: ${ticketCode}\nVenue: ${event.venue}\nStarts: ${formattedStart}\nEnds: ${formattedEnd}\n\nWe look forward to seeing you there!`;
    const html = `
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

              <p style="font-size: 13px; color: #6b7280; text-align: center;">Your QR code ticket is attached to this email.</p>
            </div>
            <div class="footer">
              <p>We look forward to having you! If you can no longer attend, please notify the organizers so another person can take your spot.</p>
            </div>
          </div>
        </body>
        </html>
      `;

    const inlineQrPromoHtml = qrBase64
      ? html.replace(
          'Your QR code ticket is attached to this email.',
          `Your Check-in QR Code:</p><div style="text-align: center; margin-top: 20px;"><img src="cid:ticket-qrcode" alt="QR Code" style="width: 200px; height: 200px; border-radius: 8px; border: 1px solid #e5e7eb;" /></div><p>`
        )
      : html;

    // 1. Use Google Apps Script Gmail webhook if configured
    if (process.env.GMAIL_WEBHOOK_URL) {
      return await sendViaGmailWebhook({
        to: attendee.email,
        subject,
        html: inlineQrPromoHtml,
        text,
        qrBase64,
        qrFilename: `ticket-${ticketCode}.png`
      });
    }

    // 2. Use Resend API if key is configured
    if (process.env.RESEND_API_KEY) {
      const attachments = qrBase64
        ? [{ filename: `ticket-${ticketCode}.png`, content: qrBase64 }]
        : [];
      return await sendViaResend({ to: attendee.email, subject, html, text, attachments });
    }

    // Fallback to nodemailer
    const { transporter, fromAddress } = await createTransporter();

    let qrAttachment = [];
    let qrHtml = '';
    if (qrBase64) {
      qrAttachment = [{
        filename: `ticket-${ticketCode}.png`,
        content: qrBase64,
        encoding: 'base64',
        cid: 'ticket-qrcode'
      }];
      qrHtml = `
        <div style="text-align: center; margin-top: 20px;">
          <p style="margin-bottom: 8px; font-size: 13px; color: #4b5563;">Your Check-in QR Code:</p>
          <img src="cid:ticket-qrcode" alt="QR Code" style="width: 200px; height: 200px; border-radius: 8px; border: 1px solid #e5e7eb;" />
        </div>
      `;
    }

    const mailOptions = {
      from: `"Event Management System" <${fromAddress}>`,
      to: `"${attendee.fullName}" <${attendee.email}>`,
      subject,
      text,
      html: html.replace(
        'Your QR code ticket is attached to this email.',
        qrHtml ? `Your Check-in QR Code:</p>${qrHtml}<p>` : 'Your QR code ticket is attached to this email.'
      ),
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
