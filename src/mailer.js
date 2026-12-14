import net from 'node:net';
import tls from 'node:tls';

/**
 * Zero-dependency transactional email sender for Afterimage.
 *
 * Priority:
 *  1) Resend HTTPS API (`RESEND_API_KEY` + optional `MAIL_FROM`)
 *  2) SMTP TLS/STARTTLS (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, optional `MAIL_FROM`)
 *  3) Dev preview fallback (logs code + link; returns `delivery: 'dev_preview'`)
 */
export function createMailer() {
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const smtpHost = (process.env.SMTP_HOST || '').trim();
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = (process.env.SMTP_PASS || '').trim();
  const mailFrom = (process.env.MAIL_FROM || (smtpUser ? `Afterimage <${smtpUser}>` : 'Afterimage <onboarding@resend.dev>')).trim();

  const provider = resendKey ? 'resend' : (smtpHost && smtpUser && smtpPass ? 'smtp' : 'none');

  function buildVerificationEmail({ username, code, verifyUrl }) {
    const subject = `${code} is your Afterimage verification code`;
    const text = [
      `Hi @${username},`,
      '',
      `Your Afterimage verification code is: ${code}`,
      '',
      `Or click this link to verify immediately:`,
      verifyUrl,
      '',
      `This code expires in 15 minutes. If you didn't request this, you can ignore this email.`,
    ].join('\n');

    const html = `<!doctype html>
<html>
<body style="margin:0;padding:32px 16px;background:#09090e;color:#ece7df;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:460px;margin:0 auto;padding:28px 26px;border-radius:18px;background:#11121c;border:1px solid rgba(255,255,255,0.12);">
    <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#a8a5b4;margin-bottom:10px;">AFTERIMAGE</div>
    <h1 style="margin:0 0 10px;font-size:22px;font-weight:500;color:#f4f1ea;">Verify your email</h1>
    <p style="margin:0 0 20px;font-size:14px;line-height:1.55;color:#b8b5c6;">
      Hi <strong style="color:#f4f1ea;">@${escapeHtml(username)}</strong>, enter this 6-digit code in Afterimage to finish creating your account:
    </p>
    <div style="text-align:center;padding:16px 12px;margin:0 0 20px;border-radius:12px;background:#09090e;border:1px solid rgba(242,166,90,0.35);font-size:30px;font-weight:600;letter-spacing:0.28em;color:#f2a65a;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">
      ${escapeHtml(code)}
    </div>
    <div style="text-align:center;margin:0 0 22px;">
      <a href="${escapeHtml(verifyUrl)}" style="display:inline-block;padding:11px 22px;border-radius:999px;background:#f2a65a;color:#141008;font-size:14px;font-weight:600;text-decoration:none;">Verify email</a>
    </div>
    <p style="margin:0;font-size:12px;line-height:1.5;color:#85829a;">
      This code expires in 15 minutes. If you didn't sign up for Afterimage, you can safely ignore this message.
    </p>
  </div>
</body>
</html>`;

    return { subject, text, html };
  }

  async function sendViaResend({ to, subject, text, html }) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: mailFrom, to: [to], subject, text, html }),
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Resend HTTP ${res.status}: ${errText.slice(0, 180)}`);
    }
    return { ok: true, delivery: 'resend' };
  }

  function sendViaSmtp({ to, subject, text, html }) {
    return new Promise((resolve, reject) => {
      const useImplicitTls = smtpPort === 465;
      const boundary = `ai_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const fromAddr = (mailFrom.match(/<([^>]+)>/) || [, mailFrom])[1];
      const msg = [
        `From: ${mailFrom}`,
        `To: <${to}>`,
        `Subject: ${subject}`,
        `MIME-Version: 1.0`,
        `Content-Type: multipart/alternative; boundary="${boundary}"`,
        ``,
        `--${boundary}`,
        `Content-Type: text/plain; charset=utf-8`,
        ``,
        text,
        `--${boundary}`,
        `Content-Type: text/html; charset=utf-8`,
        ``,
        html,
        `--${boundary}--`,
      ].join('\r\n').replace(/\r\n\./g, '\r\n..');

      let sock = useImplicitTls
        ? tls.connect({ host: smtpHost, port: smtpPort, servername: smtpHost })
        : net.connect({ host: smtpHost, port: smtpPort });

      let buf = '';
      let settled = false;
      const done = (err, val) => {
        if (settled) return;
        settled = true;
        try { sock.destroy(); } catch {}
        if (err) reject(err);
        else resolve(val);
      };
      sock.setTimeout(15000, () => done(new Error('SMTP timeout')));

      const readResp = () => new Promise((res, rej) => {
        const onData = (chunk) => {
          buf += chunk.toString('utf8');
          const lines = buf.split('\r\n');
          for (let i = 0; i < lines.length - 1; i++) {
            const line = lines[i];
            if (/^\d{3} /.test(line)) {
              const code = Number(line.slice(0, 3));
              buf = lines.slice(i + 1).join('\r\n');
              cleanup();
              res({ code, line });
              return;
            }
          }
        };
        const onErr = (e) => { cleanup(); rej(e); };
        const cleanup = () => {
          sock.off('data', onData);
          sock.off('error', onErr);
        };
        sock.on('data', onData);
        sock.on('error', onErr);
      });

      const cmd = async (line, expectCode) => {
        if (line != null) sock.write(`${line}\r\n`);
        const r = await readResp();
        if (expectCode && r.code !== expectCode) throw new Error(`SMTP ${r.code}: ${r.line}`);
        return r;
      };

      (async () => {
        await cmd(null, 220);
        await cmd('EHLO afterimage.local', 250);
        if (!useImplicitTls) {
          await cmd('STARTTLS', 220);
          sock = tls.connect({ socket: sock, servername: smtpHost });
          buf = '';
          await cmd('EHLO afterimage.local', 250);
        }
        await cmd('AUTH LOGIN', 334);
        await cmd(Buffer.from(smtpUser).toString('base64'), 334);
        await cmd(Buffer.from(smtpPass).toString('base64'), 235);
        await cmd(`MAIL FROM:<${fromAddr}>`, 250);
        await cmd(`RCPT TO:<${to}>`, 250);
        await cmd('DATA', 354);
        sock.write(`${msg}\r\n.\r\n`);
        const r = await readResp();
        if (r.code !== 250) throw new Error(`SMTP DATA ${r.code}: ${r.line}`);
        try { await cmd('QUIT', 221); } catch {}
        done(null, { ok: true, delivery: 'smtp' });
      })().catch((err) => done(err));
    });
  }

  async function sendVerificationEmail({ to, username, code, verifyUrl }) {
    const content = buildVerificationEmail({ username, code, verifyUrl });
    if (provider === 'resend') {
      return sendViaResend({ to, ...content });
    }
    if (provider === 'smtp') {
      return sendViaSmtp({ to, ...content });
    }
    console.log(`[mailer:dev] Verification for @${username} <${to}> -> code: ${code} | link: ${verifyUrl}`);
    return { ok: true, delivery: 'dev_preview', dev_code: code };
  }

  return { provider, sendVerificationEmail };
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
