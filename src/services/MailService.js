const fs = require('fs');
const path = require('path');
const MailtrapProvider = require('../providers/MailtrapProvider');

const LOG_DIR = path.join(__dirname, '..', '..', 'logs');
const MAIL_LOG_FILE = path.join(LOG_DIR, 'mail.logs');

const recentMails = [];
const MAX_RECENT = 20;

function appendMailLog(entry) {
  try {
    if (!fs.existsSync(LOG_DIR)) {
      fs.mkdirSync(LOG_DIR, { recursive: true });
    }
    const line = `[${entry.timestamp}] [${entry.mode}] [${entry.type}] TO=${entry.to} SUBJECT="${entry.subject}" STATUS=${entry.status} ID=${entry.messageId}\n`;
    fs.appendFileSync(MAIL_LOG_FILE, line, 'utf8');
  } catch {
    // Non-fatal logging error
  }
}

function buildBrandedTemplate({ heading, greeting, bodyHtml, ctaLabel, ctaUrl, footerNote }) {
  const ctaBlock = ctaLabel && ctaUrl
    ? `<p style="margin: 24px 0;"><a href="${ctaUrl}" style="display:inline-block;background:#8a1c2b;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600;">${ctaLabel}</a></p>`
    : '';

  return `
    <div style="font-family:'Plus Jakarta Sans',Arial,sans-serif;background:#faf8f5;padding:32px;color:#334155;">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e8e2d6;border-radius:14px;overflow:hidden;">
        <div style="background:#8a1c2b;color:#ffffff;padding:20px 28px;">
          <div style="font-size:11px;letter-spacing:0.1em;text-transform:uppercase;opacity:0.85;">Istanbul University &middot; MIS Department</div>
          <h2 style="margin:6px 0 0;font-family:Georgia,serif;font-size:22px;">${heading}</h2>
        </div>
        <div style="padding:26px 28px;line-height:1.6;">
          <p style="margin-top:0;font-weight:600;color:#0f172a;">${greeting}</p>
          ${bodyHtml}
          ${ctaBlock}
          <hr style="border:none;border-top:1px solid #e8e2d6;margin:24px 0 16px;" />
          <p style="font-size:12px;color:#64748b;margin:0;">${footerNote || 'Istanbul University Management Information Systems Alumni Tracking System'}</p>
        </div>
      </div>
    </div>
  `;
}

const MailService = {
  getStatus() {
    const cfg = MailtrapProvider.getConfig();
    return {
      service: 'MailService',
      provider: 'Mailtrap.io (SMTP)',
      configured: cfg.configured,
      mode: cfg.configured ? 'mailtrap-smtp' : 'local-sandbox',
      host: cfg.host,
      port: cfg.port,
      from: cfg.from,
      sentCount: recentMails.length,
    };
  },

  getRecentMails() {
    return [...recentMails];
  },

  async send({ to, subject, text, html, type = 'general' }) {
    const timestamp = new Date().toISOString();
    try {
      const result = await MailtrapProvider.sendMail({ to, subject, text, html });
      const record = {
        id: recentMails.length + 1,
        to,
        subject,
        type,
        provider: result.provider,
        mode: result.mode,
        messageId: result.messageId,
        status: 'sent',
        timestamp,
      };
      recentMails.unshift(record);
      if (recentMails.length > MAX_RECENT) recentMails.pop();
      appendMailLog(record);
      return { ok: true, ...record };
    } catch (err) {
      const record = {
        id: recentMails.length + 1,
        to,
        subject,
        type,
        provider: 'Mailtrap',
        mode: 'error',
        messageId: '-',
        status: 'failed',
        error: err.message,
        timestamp,
      };
      recentMails.unshift(record);
      if (recentMails.length > MAX_RECENT) recentMails.pop();
      appendMailLog(record);
      return { ok: false, error: err.message, ...record };
    }
  },

  async sendTestEmail({ to, subject, message, triggeredBy }) {
    const finalSubject = subject && subject.trim() ? subject.trim() : 'Mailtrap Test - IU MIS Alumni System';
    const finalMessage = message && message.trim()
      ? message.trim()
      : 'This is a test email triggered from the Istanbul University MIS Alumni Admin Panel via Mailtrap.';

    const html = buildBrandedTemplate({
      heading: 'Mailtrap Integration Test',
      greeting: 'Hello Administrator,',
      bodyHtml: `
        <p>${finalMessage}</p>
        <p style="font-size:13px;color:#64748b;">Triggered by: <strong>${triggeredBy || 'Admin Panel'}</strong></p>
      `,
      footerNote: 'Sent through Controller -> MailService -> MailtrapProvider pipeline.',
    });

    return this.send({
      to,
      subject: finalSubject,
      text: `${finalMessage}\n\nTriggered by: ${triggeredBy || 'Admin Panel'}`,
      html,
      type: 'admin-test',
    });
  },

  async sendWelcomeEmail(user) {
    const appUrl = process.env.APP_URL || 'http://localhost:3000';
    const html = buildBrandedTemplate({
      heading: 'Welcome to the Alumni Network',
      greeting: `Welcome aboard, ${user.name}!`,
      bodyHtml: `
        <p>Your account in the <strong>Istanbul University MIS Alumni Tracking System</strong> has been successfully created.</p>
        <ul style="padding-left:18px;color:#334155;">
          <li><strong>Department:</strong> ${user.department}</li>
          <li><strong>Class of:</strong> ${user.graduation_year}</li>
          <li><strong>Registered Email:</strong> ${user.email}</li>
        </ul>
        <p>You can now sign in to view your profile, browse departmental announcements, and post or discover career opportunities.</p>
      `,
      ctaLabel: 'Open My Alumni Profile',
      ctaUrl: `${appUrl}/profile`,
    });

    return this.send({
      to: user.email,
      subject: 'Welcome to IU MIS Alumni Network!',
      text: `Welcome ${user.name}! Your IU MIS Alumni account (${user.email}, Class of ${user.graduation_year}) is ready. Visit ${appUrl}/profile`,
      html,
      type: 'register-welcome',
    });
  },

  async sendPasswordResetEmail(user, resetUrl, token) {
    const html = buildBrandedTemplate({
      heading: 'Password Reset Request',
      greeting: `Hello ${user.name},`,
      bodyHtml: `
        <p>We received a request to reset the password for your IU MIS Alumni account (<strong>${user.email}</strong>).</p>
        <p>Click the button below to choose a new password. This link is valid for <strong>1 hour</strong>.</p>
        <p style="font-size:13px;color:#64748b;">Reset Token (for API testing): <code style="background:#f3efe8;padding:2px 6px;border-radius:4px;">${token}</code></p>
      `,
      ctaLabel: 'Reset My Password',
      ctaUrl: resetUrl,
      footerNote: 'If you did not request a password reset, you can safely ignore this email.',
    });

    return this.send({
      to: user.email,
      subject: 'Password Reset - IU MIS Alumni Network',
      text: `Hello ${user.name},\n\nReset your password using this link (valid for 1 hour):\n${resetUrl}\n\nReset Token: ${token}`,
      html,
      type: 'password-reset',
    });
  },
};

module.exports = MailService;
