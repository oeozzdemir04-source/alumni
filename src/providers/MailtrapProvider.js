const nodemailer = require('nodemailer');

const PLACEHOLDER_VALUES = ['', 'your_mailtrap_user', 'your_mailtrap_pass', 'changeme'];

function isRealValue(val) {
  if (!val) return false;
  return !PLACEHOLDER_VALUES.includes(String(val).trim().toLowerCase());
}

const MailtrapProvider = {
  getConfig() {
    const host = process.env.MAILTRAP_HOST || 'sandbox.smtp.mailtrap.io';
    const port = Number(process.env.MAILTRAP_PORT || 2525);
    const user = process.env.MAILTRAP_USER || '';
    const pass = process.env.MAILTRAP_PASS || '';
    const from = process.env.MAIL_FROM || 'IU MIS Alumni Network <no-reply@alumni.istanbul.edu.tr>';
    const configured = isRealValue(user) && isRealValue(pass);

    return { host, port, user, pass, from, configured };
  },

  createTransporter() {
    const cfg = this.getConfig();

    if (cfg.configured) {
      return {
        mode: 'mailtrap-smtp',
        transporter: nodemailer.createTransport({
          host: cfg.host,
          port: cfg.port,
          auth: {
            user: cfg.user,
            pass: cfg.pass,
          },
        }),
      };
    }

    // Fallback JSON transport so local testing works cleanly before Mailtrap credentials are added to .env
    return {
      mode: 'local-sandbox',
      transporter: nodemailer.createTransport({
        jsonTransport: true,
      }),
    };
  },

  async sendMail({ to, subject, text, html }) {
    const cfg = this.getConfig();
    const { mode, transporter } = this.createTransporter();

    const info = await transporter.sendMail({
      from: cfg.from,
      to,
      subject,
      text,
      html,
    });

    return {
      provider: 'Mailtrap',
      mode,
      messageId: info.messageId || `local-${Date.now()}`,
      accepted: info.accepted || [to],
      envelope: info.envelope || { from: cfg.from, to: [to] },
      rawPreview: mode === 'local-sandbox' ? info.message : null,
    };
  },
};

module.exports = MailtrapProvider;
