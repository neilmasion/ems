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
  const fromAddress = process.env.MAIL_FROM || 'convene <onboarding@resend.dev>';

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
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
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
    const safeEmail = escapeHtml(attendee.email);
    const safeTitle = escapeHtml(event.title);
    const safeVenue = escapeHtml(event.venue);
    const safeCode = escapeHtml(ticketCode);

    const subject = `Your Ticket: ${event.title} (${ticketCode})`;
    const text = `Hello ${attendee.fullName},\n\nYour registration for "${event.title}" is confirmed!\n\nTicket Code: ${ticketCode}\nVenue: ${event.venue}\nStarts: ${formattedStart} (PHT)\nEnds: ${formattedEnd} (PHT)\n\nPlease present your ticket code or QR code upon entry.\n\nThank you!`;
    const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
        </head>
        <body style="margin:0;padding:24px;background-color:#f4f7fe;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:680px;margin:0 auto;">
            <tr>
              <td style="padding-bottom:14px;">
                <p style="margin:0 0 4px 0;font-size:15px;font-weight:700;color:#0f172a;">Registration Confirmed!</p>
                <p style="margin:0;font-size:13px;color:#64748b;">Present this ticket or QR code at the venue entrance.</p>
              </td>
            </tr>
            <tr>
              <td>
                <!-- Physical-Style White Event Ticket -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#ffffff;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;">
                  <tr>
                    <!-- Left Main Ticket Body -->
                    <td width="64%" valign="top" style="padding:26px 24px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                        <tr>
                          <td valign="top">
                            <h1 style="margin:0 0 8px 0;font-size:21px;font-weight:900;text-transform:uppercase;letter-spacing:-0.3px;color:#020617;line-height:1.15;">
                              ${safeTitle}
                            </h1>
                          </td>
                          <td valign="top" align="right" style="padding-left:8px;white-space:nowrap;">
                            <span style="display:inline-block;background-color:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;font-size:11px;font-weight:700;padding:3px 10px;border-radius:9999px;">
                              &#8226; Confirmed
                            </span>
                          </td>
                        </tr>
                      </table>

                      <div style="margin-top:12px;font-family:'Courier New',Courier,monospace;font-size:12px;color:#334155;text-transform:uppercase;letter-spacing:0.5px;line-height:1.5;">
                        <div>${escapeHtml(formattedStart)} PHT</div>
                        <div style="color:#475569;">${safeVenue}</div>
                      </div>

                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:26px;padding-top:14px;border-top:1px solid #f1f5f9;">
                        <tr>
                          <td valign="bottom" style="font-family:'Courier New',Courier,monospace;">
                            <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#0f172a;">${safeName}</div>
                            <div style="font-size:11px;color:#64748b;">${safeEmail}</div>
                          </td>
                          <td valign="bottom" align="right" style="font-family:'Courier New',Courier,monospace;font-size:11px;font-weight:700;color:#0f172a;text-transform:uppercase;white-space:nowrap;">
                            GENERAL ADMISSION &middot; FREE
                          </td>
                        </tr>
                      </table>
                    </td>

                    <!-- Right White QR Stub with Dashed Perforation -->
                    <td width="36%" valign="middle" align="center" style="padding:22px 18px;border-left:2px dashed #cbd5e1;background-color:#ffffff;text-align:center;">
                      {{QR_BLOCK}}
                      <div style="margin-top:8px;font-family:'Courier New',Courier,monospace;font-size:12px;font-weight:700;letter-spacing:2px;color:#0f172a;">
                        ${safeCode}
                      </div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding-top:14px;text-align:center;font-size:11px;color:#94a3b8;">
                EMS &middot; Cebu Local Time (UTC+8) &middot; Automated ticket notification
              </td>
            </tr>
          </table>
        </body>
        </html>
      `;

    const inlineQrHtml = html.replace(
      '{{QR_BLOCK}}',
      '<img src="cid:ticket-qrcode" alt="QR Code Ticket" width="150" height="150" style="display:block;margin:0 auto;width:150px;height:150px;" />'
    );
    const attachmentOnlyHtml = html.replace(
      '{{QR_BLOCK}}',
      '<div style="padding:18px 8px;border:1px solid #e2e8f0;border-radius:8px;font-size:11px;color:#64748b;">QR Code attached</div>'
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
        html: attachmentOnlyHtml,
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
      from: `"convene" <${fromAddress}>`,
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
      from: `"convene" <${fromAddress}>`,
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

/**
 * Sends a staff invitation email with a single-use account setup link.
 * @returns {Promise<{ sent: boolean, previewUrl?: string }>}
 */
export async function sendStaffInviteEmail({ email, role, inviterName, inviteUrl, expiresAt }) {
  try {
    const roleLabel = role === 'organizer' ? 'Organizer' : 'Door staff';
    const expiresLabel = new Date(expiresAt).toLocaleString('en-US', {
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
    const safeInviter = escapeHtml(inviterName || 'An administrator');
    const safeRole = escapeHtml(roleLabel);
    const safeUrl = escapeHtml(inviteUrl);

    const subject = `${inviterName || 'An administrator'} invited you to join Convene as ${roleLabel.toLowerCase()}`;
    const text =
      `${inviterName || 'An administrator'} invited you to join Convene as ${roleLabel.toLowerCase()}.\n\n` +
      `Set your password to activate your Staff Portal account:\n${inviteUrl}\n\n` +
      `Role: ${roleLabel}\n` +
      `Invited by: ${inviterName || 'An administrator'}\n` +
      `Link expires: ${expiresLabel} (UTC+8)\n\n` +
      `This link works once.\n\n` +
      `Not expecting this? You can ignore this email and no account will be created.`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8" /></head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; background-color: #f4f7fe; margin: 0; padding: 32px 16px;">
        <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 36px 32px;">
          <div style="font-size: 20px; font-weight: 800; letter-spacing: -0.02em; color: #1d4ed8; margin-bottom: 24px;">
            convene
          </div>

          <h1 style="margin: 0 0 10px; font-size: 22px; font-weight: 700; line-height: 1.3; color: #0f172a;">
            ${safeInviter} invited you to join Convene as ${escapeHtml(roleLabel.toLowerCase())}
          </h1>

          <p style="margin: 0 0 24px; font-size: 14px; line-height: 1.6; color: #475569;">
            Set your password to activate your Staff Portal account. You will be added to the team as soon as you finish.
          </p>

          <table role="presentation" style="width: 100%; border-collapse: collapse; border-top: 1px solid #e2e8f0; margin-bottom: 24px;">
            <tr>
              <td style="padding: 12px 0; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #64748b; width: 130px;">Role</td>
              <td style="padding: 12px 0; border-bottom: 1px solid #e2e8f0; font-size: 13px; font-weight: 600; color: #0f172a;">${safeRole}</td>
            </tr>
            <tr>
              <td style="padding: 12px 0; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #64748b;">Invited by</td>
              <td style="padding: 12px 0; border-bottom: 1px solid #e2e8f0; font-size: 13px; font-weight: 600; color: #0f172a;">${safeInviter}</td>
            </tr>
            <tr>
              <td style="padding: 12px 0; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #64748b;">Link expires</td>
              <td style="padding: 12px 0; border-bottom: 1px solid #e2e8f0; font-size: 13px; font-weight: 600; color: #0f172a;">${escapeHtml(expiresLabel)} (UTC+8)</td>
            </tr>
          </table>

          <div style="margin-bottom: 12px;">
            <a href="${safeUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 24px; border-radius: 10px;">
              Set your password
            </a>
          </div>

          <p style="margin: 0 0 24px; font-size: 12px; color: #64748b;">
            This link works once.
          </p>

          <div style="border-top: 1px solid #e2e8f0; padding-top: 20px;">
            <p style="margin: 0 0 8px; font-size: 12px; color: #64748b;">
              Button not working? Paste this link into your browser:
            </p>
            <p style="margin: 0 0 18px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; line-height: 1.5; word-break: break-all;">
              <a href="${safeUrl}" style="color: #2563eb; text-decoration: none;">${safeUrl}</a>
            </p>
            <p style="margin: 0; font-size: 12px; color: #64748b;">
              Not expecting this? You can ignore this email and no account will be created.
            </p>
          </div>
        </div>
      </body>
      </html>
    `;

    if (process.env.GMAIL_WEBHOOK_URL) {
      await sendViaGmailWebhook({ to: email, subject, html, text });
      return { sent: true };
    }

    if (process.env.RESEND_API_KEY) {
      await sendViaResend({ to: email, subject, html, text });
      return { sent: true };
    }

    const { transporter, fromAddress } = await createTransporter();
    const info = await transporter.sendMail({
      from: `"convene Staff Portal" <${fromAddress}>`,
      to: email,
      subject,
      text,
      html
    });
    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
    if (previewUrl) {
      console.log(`[Email] Staff invite preview URL: ${previewUrl}`);
    }
    return { sent: true, previewUrl };
  } catch (error) {
    console.error(`[Email] Failed to send staff invite to ${email}:`, error.message);
    return { sent: false };
  }
}

/**
 * Sends a staff password reset email with a single-use reset link.
 * @returns {Promise<{ sent: boolean, previewUrl?: string }>}
 */
export async function sendPasswordResetEmail({ email, name, resetUrl, expiresAt }) {
  try {
    const expiresLabel = new Date(expiresAt).toLocaleString('en-US', {
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
    const safeName = escapeHtml(name || 'there');
    const safeUrl = escapeHtml(resetUrl);

    const subject = 'Reset your Convene Staff Portal password';
    const text =
      `Hi ${name || 'there'},\n\n` +
      `We received a request to reset your Convene Staff Portal password.\n\n` +
      `Reset your password here:\n${resetUrl}\n\n` +
      `This link expires on ${expiresLabel} (UTC+8) and works once.\n\n` +
      `If you didn't request this, you can ignore this email.`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8" /></head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; background-color: #f4f7fe; margin: 0; padding: 32px 16px;">
        <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 36px 32px;">
          <div style="font-size: 20px; font-weight: 800; letter-spacing: -0.02em; color: #1d4ed8; margin-bottom: 24px;">
            convene
          </div>

          <h1 style="margin: 0 0 10px; font-size: 22px; font-weight: 700; line-height: 1.3; color: #0f172a;">
            Reset your password
          </h1>

          <p style="margin: 0 0 24px; font-size: 14px; line-height: 1.6; color: #475569;">
            Hi ${safeName}, we received a request to reset your Staff Portal password. Click the button below to choose a new one.
          </p>

          <div style="margin-bottom: 12px;">
            <a href="${safeUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 24px; border-radius: 10px;">
              Reset password
            </a>
          </div>

          <p style="margin: 0 0 24px; font-size: 12px; color: #64748b;">
            This link expires on ${escapeHtml(expiresLabel)} (UTC+8) and works once.
          </p>

          <div style="border-top: 1px solid #e2e8f0; padding-top: 20px;">
            <p style="margin: 0 0 8px; font-size: 12px; color: #64748b;">
              Button not working? Paste this link into your browser:
            </p>
            <p style="margin: 0 0 18px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; line-height: 1.5; word-break: break-all;">
              <a href="${safeUrl}" style="color: #2563eb; text-decoration: none;">${safeUrl}</a>
            </p>
            <p style="margin: 0; font-size: 12px; color: #64748b;">
              Not expecting this? You can ignore this email and your password will stay the same.
            </p>
          </div>
        </div>
      </body>
      </html>
    `;

    if (process.env.GMAIL_WEBHOOK_URL) {
      await sendViaGmailWebhook({ to: email, subject, html, text });
      return { sent: true };
    }

    if (process.env.RESEND_API_KEY) {
      await sendViaResend({ to: email, subject, html, text });
      return { sent: true };
    }

    const { transporter, fromAddress } = await createTransporter();
    const info = await transporter.sendMail({
      from: `"convene Staff Portal" <${fromAddress}>`,
      to: email,
      subject,
      text,
      html
    });
    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
    if (previewUrl) {
      console.log(`[Email] Password reset preview URL: ${previewUrl}`);
    }
    return { sent: true, previewUrl };
  } catch (error) {
    console.error(`[Email] Failed to send password reset to ${email}:`, error.message);
    return { sent: false };
  }
}

/**
 * Sends a 6-digit email verification OTP before completing event registration.
 */
export async function sendRegistrationOtpEmail({ email, fullName, eventTitle, otp }) {
  try {
    const safeName = escapeHtml(fullName || 'Attendee');
    const safeTitle = escapeHtml(eventTitle || 'Event');
    const safeOtp = escapeHtml(otp);
    const subject = `Your verification code for ${eventTitle || 'convene'}: ${otp}`;
    const text = `Hello ${fullName || 'Attendee'},\n\nYour verification code for "${eventTitle}" is: ${otp}\n\nThis code expires in 10 minutes. If you did not request this, you can ignore this email.`;
    const html = `
      <!DOCTYPE html>
      <html>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background: #f8fafc; padding: 24px; color: #0f172a;">
        <div style="max-width: 480px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px;">
          <h2 style="margin: 0 0 8px; font-size: 18px; color: #0f172a;">Verify your email</h2>
          <p style="margin: 0 0 20px; font-size: 14px; color: #475569; line-height: 1.5;">
            Hi ${safeName}, enter this 6-digit code to complete your registration for <strong>${safeTitle}</strong>:
          </p>
          <div style="text-align: center; margin: 20px 0;">
            <span style="display: inline-block; font-family: ui-monospace, monospace; font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #1d4ed8; background: #eff6ff; border: 1px solid #bfdbfe; padding: 12px 24px; border-radius: 10px;">
              ${safeOtp}
            </span>
          </div>
          <p style="margin: 0; font-size: 12px; color: #64748b; text-align: center;">
            This code expires in 10 minutes.
          </p>
        </div>
      </body>
      </html>
    `;

    if (process.env.GMAIL_WEBHOOK_URL) {
      await sendViaGmailWebhook({ to: email, subject, html, text });
      return { sent: true };
    }

    if (process.env.RESEND_API_KEY) {
      await sendViaResend({ to: email, subject, html, text });
      return { sent: true };
    }

    const { transporter, fromAddress } = await createTransporter();
    const info = await transporter.sendMail({
      from: `"convene" <${fromAddress}>`,
      to: email,
      subject,
      text,
      html
    });
    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
    if (previewUrl) {
      console.log(`[Email] Registration OTP preview URL: ${previewUrl}`);
    }
    return { sent: true, previewUrl };
  } catch (error) {
    console.error(`[Email] Failed to send registration OTP to ${email}:`, error.message);
    return { sent: false };
  }
}
