import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import nodemailer from 'nodemailer';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const STUDIO_EMAIL_DEFAULT = 'vimtolipnezty@gmail.com';

// Per-IP and global sliding window rate limiters to prevent email abuse without requiring login
const RATE_WINDOW_MS = 15 * 60 * 1000;
const IP_RATE_MAX = 5;
const GLOBAL_RATE_MAX = 40;
const ipRateLimiter = new Map<string, number[]>();
let globalTimestamps: number[] = [];

function isRateLimited(ip: string): boolean {
  const now = Date.now();

  globalTimestamps = globalTimestamps.filter((t) => now - t < RATE_WINDOW_MS);
  if (globalTimestamps.length >= GLOBAL_RATE_MAX) {
    return true;
  }

  // Periodically prune stale IP entries so memory remains bounded
  if (ipRateLimiter.size > 500) {
    for (const [key, list] of ipRateLimiter.entries()) {
      const fresh = list.filter((t) => now - t < RATE_WINDOW_MS);
      if (fresh.length === 0) ipRateLimiter.delete(key);
      else ipRateLimiter.set(key, fresh);
    }
  }

  const timestamps = (ipRateLimiter.get(ip) || []).filter(
    (t) => now - t < RATE_WINDOW_MS
  );
  if (timestamps.length >= IP_RATE_MAX) {
    ipRateLimiter.set(ip, timestamps);
    return true;
  }

  timestamps.push(now);
  ipRateLimiter.set(ip, timestamps);
  globalTimestamps.push(now);
  return false;
}

const ALLOWED_EXTERNAL_ORIGINS = new Set(['https://rzounekjan.github.io']);

function isAllowedOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;

  try {
    const parsedOrigin = new URL(origin);
    if (ALLOWED_EXTERNAL_ORIGINS.has(parsedOrigin.origin.toLowerCase())) {
      return true;
    }

    const forwardedHost = (
      (req.headers['x-forwarded-host'] as string | undefined) ||
      req.headers.host ||
      ''
    )
      .split(',')[0]
      .trim()
      .toLowerCase();

    if (forwardedHost && parsedOrigin.host.toLowerCase() === forwardedHost) {
      return true;
    }

    if (process.env.APP_URL) {
      const configuredHost = new URL(process.env.APP_URL).host.toLowerCase();
      if (parsedOrigin.host.toLowerCase() === configuredHost) {
        return true;
      }
    }

    return false;
  } catch {
    return false;
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHeaderLine(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_HOURS = new Set([
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
]);
const ALLOWED_THERAPISTS = new Set(['Václav', 'Honza']);
const PHONE_RE = /^[+0-9\s\-()]{6,25}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ID_RE = /^[a-zA-Z0-9_-]{4,128}$/;

interface BookingNotifyPayload {
  bookingId: string;
  serviceName: string;
  therapistName: string;
  date: string;
  time: string;
  durationMin: number;
  priceCzk: number;
  isOnRequest: boolean;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  note: string;
  honeypotFilled: boolean;
}

function isDateWithinBookingWindow(iso: string): boolean {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return false;
  const target = new Date(y, m - 1, d);
  if (
    target.getFullYear() !== y ||
    target.getMonth() !== m - 1 ||
    target.getDate() !== d
  ) {
    return false;
  }
  const now = new Date();
  const minDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const maxDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 35);
  return target >= minDate && target <= maxDate;
}

function validateBookingNotifyPayload(
  body: unknown
): BookingNotifyPayload | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;

  const honeypotFilled =
    typeof b.website === 'string' && b.website.trim().length > 0;

  if (typeof b.bookingId !== 'string' || !ID_RE.test(b.bookingId)) return null;
  if (
    typeof b.serviceName !== 'string' ||
    b.serviceName.trim().length < 2 ||
    b.serviceName.length > 120
  )
    return null;
  if (
    typeof b.therapistName !== 'string' ||
    !ALLOWED_THERAPISTS.has(b.therapistName.trim())
  )
    return null;
  if (
    typeof b.date !== 'string' ||
    !DATE_RE.test(b.date) ||
    !isDateWithinBookingWindow(b.date)
  )
    return null;
  if (typeof b.time !== 'string' || !ALLOWED_HOURS.has(b.time.trim()))
    return null;
  if (
    typeof b.durationMin !== 'number' ||
    (b.durationMin !== 30 && b.durationMin !== 60)
  )
    return null;
  if (
    typeof b.priceCzk !== 'number' ||
    !Number.isInteger(b.priceCzk) ||
    b.priceCzk < 250 ||
    b.priceCzk > 5000
  )
    return null;
  if (typeof b.isOnRequest !== 'boolean') return null;
  if (
    typeof b.clientName !== 'string' ||
    b.clientName.trim().length < 2 ||
    b.clientName.length > 100
  )
    return null;
  if (
    typeof b.clientEmail !== 'string' ||
    b.clientEmail.length < 5 ||
    b.clientEmail.length > 160 ||
    !EMAIL_RE.test(b.clientEmail.trim())
  )
    return null;
  if (typeof b.clientPhone !== 'string' || !PHONE_RE.test(b.clientPhone.trim()))
    return null;
  if (typeof b.note !== 'string' || b.note.length > 500) return null;

  return {
    bookingId: b.bookingId.trim(),
    serviceName: b.serviceName.trim(),
    therapistName: b.therapistName.trim(),
    date: b.date.trim(),
    time: b.time.trim(),
    durationMin: b.durationMin,
    priceCzk: b.priceCzk,
    isOnRequest: b.isOnRequest,
    clientName: b.clientName.trim(),
    clientEmail: b.clientEmail.trim(),
    clientPhone: b.clientPhone.trim(),
    note: b.note.trim(),
    honeypotFilled,
  };
}

function formatCzechDateLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const days = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];
  return `${days[dt.getDay()]} ${d}. ${m}. ${y}`;
}

function isEmailProviderConfigured(): {
  configured: boolean;
  provider: 'smtp' | 'resend' | null;
} {
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    return { configured: true, provider: 'smtp' };
  }
  if (process.env.RESEND_API_KEY) {
    return { configured: true, provider: 'resend' };
  }
  return { configured: false, provider: null };
}

interface OutgoingMail {
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
}

async function sendEmailMessage(mail: OutgoingMail): Promise<void> {
  const { provider } = isEmailProviderConfigured();

  if (provider === 'smtp') {
    const host = process.env.SMTP_HOST || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT || 465);
    const secure = port === 465;
    const from =
      process.env.SMTP_FROM ||
      `Masáže na Ládví <${process.env.SMTP_USER}>`;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from,
      to: mail.to,
      replyTo: mail.replyTo,
      subject: sanitizeHeaderLine(mail.subject),
      text: mail.text,
      html: mail.html,
    });
    return;
  }

  if (provider === 'resend') {
    const from =
      process.env.SMTP_FROM || 'Masáže na Ládví <onboarding@resend.dev>';
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [mail.to],
        reply_to: mail.replyTo,
        subject: sanitizeHeaderLine(mail.subject),
        text: mail.text,
        html: mail.html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Resend API error: ${res.status} ${errText.slice(0, 200)}`);
    }
  }
}

function buildEmailTemplates(data: BookingNotifyPayload, studioTarget: string) {
  const dateLabel = formatCzechDateLabel(data.date);
  const priceLabel = `${data.priceCzk.toLocaleString('cs-CZ')} Kč`;

  const statusText = data.isOnRequest
    ? 'Požadavek na termín (režim Dle domluvy — čeká na potvrzení)'
    : 'Potvrzená online rezervace';

  const safeService = escapeHtml(data.serviceName);
  const safeTherapist = escapeHtml(data.therapistName);
  const safeDate = escapeHtml(dateLabel);
  const safeTime = escapeHtml(data.time);
  const safeName = escapeHtml(data.clientName);
  const safeEmail = escapeHtml(data.clientEmail);
  const safePhone = escapeHtml(data.clientPhone);
  const safeNote = escapeHtml(data.note || 'Bez poznámky');
  const safeId = escapeHtml(data.bookingId);
  const safePrice = escapeHtml(priceLabel);
  const safeStatus = escapeHtml(statusText);
  const safeStudioEmail = escapeHtml(studioTarget);

  const studioSubject = `Nová rezervace: ${data.serviceName} — ${dateLabel} v ${data.time} (${data.therapistName})`;

  const studioText = [
    statusText,
    '----------------------------------------',
    `Procedura: ${data.serviceName} (${data.durationMin} min / ${priceLabel})`,
    `Masér / Terapeut: ${data.therapistName}`,
    `Termín: ${dateLabel} v ${data.time}`,
    `Kód rezervace: ${data.bookingId}`,
    '',
    'Údaje klienta:',
    `Jméno: ${data.clientName}`,
    `Telefon: ${data.clientPhone}`,
    `E-mail: ${data.clientEmail}`,
    `Poznámka: ${data.note || 'Bez poznámky'}`,
  ].join('\n');

  const studioHtml = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111A17; max-width: 600px; margin: 0 auto; border: 1px solid #E1E6E3; background: #FFFFFF;">
      <div style="background: #111A17; color: #FFFFFF; padding: 24px 28px;">
        <p style="margin: 0 0 6px; font-size: 12px; color: #9EC3B4; letter-spacing: 0.04em;">MASÁŽE NA LÁDVÍ · ONLINE REZERVACE</p>
        <h1 style="margin: 0; font-size: 22px; font-weight: 500;">${safeStatus}</h1>
      </div>
      <div style="padding: 24px 28px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 8px 0; color: #4A5852; width: 150px;">Procedura</td><td style="padding: 8px 0; font-weight: 600;">${safeService}</td></tr>
          <tr><td style="padding: 8px 0; color: #4A5852;">Terapeut</td><td style="padding: 8px 0; font-weight: 600;">${safeTherapist}</td></tr>
          <tr><td style="padding: 8px 0; color: #4A5852;">Termín</td><td style="padding: 8px 0; font-weight: 600;">${safeDate} v ${safeTime} (${data.durationMin} min)</td></tr>
          <tr><td style="padding: 8px 0; color: #4A5852;">Cena na místě</td><td style="padding: 8px 0; font-weight: 600;">${safePrice}</td></tr>
          <tr><td style="padding: 8px 0; color: #4A5852;">Kód rezervace</td><td style="padding: 8px 0; font-family: monospace;">${safeId}</td></tr>
        </table>
        <hr style="border: 0; border-top: 1px solid #E1E6E3; margin: 20px 0;" />
        <p style="margin: 0 0 10px; font-size: 12px; color: #14533C; font-weight: 600;">KONTAKT NA KLIENTA</p>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #4A5852; width: 150px;">Jméno</td><td style="padding: 6px 0;">${safeName}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5852;">Telefon</td><td style="padding: 6px 0;">${safePhone}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5852;">E-mail</td><td style="padding: 6px 0;">${safeEmail}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5852;">Poznámka</td><td style="padding: 6px 0;">${safeNote}</td></tr>
        </table>
      </div>
    </div>
  `;

  const clientSubject = data.isOnRequest
    ? `Přijetí požadavku na termín — Masáže na Ládví (${dateLabel} ${data.time})`
    : `Potvrzení rezervace — Masáže na Ládví (${dateLabel} v ${data.time})`;

  const clientIntro = data.isOnRequest
    ? 'Děkujeme za váš požadavek na termín v režimu „Dle domluvy“. Václav nebo Honza se vám co nejdříve ozve pro potvrzení hodiny.'
    : 'Děkujeme za vaši rezervaci. Těšíme se na vaši návštěvu v našem studiu v obchodním domě Ládví.';

  const clientText = [
    `Dobrý den, ${data.clientName},`,
    '',
    clientIntro,
    '',
    'Souhrn rezervace:',
    `Procedura: ${data.serviceName} (${data.durationMin} min / ${priceLabel})`,
    `Terapeut: ${data.therapistName}`,
    `Datum a čas: ${dateLabel} v ${data.time}`,
    `Kód rezervace: ${data.bookingId}`,
    '',
    'Pokud budete potřebovat termín změnit nebo zrušit, zavolejte nám prosím předem:',
    'Václav: +420 727 977 073 | Honza: +420 728 767 072',
    `Adresa studia: Střelničná 1660/31, 182 00 Praha 8 (OD Ládví, hned u metra C Ládví)`,
    `E-mail: ${studioTarget}`,
  ].join('\n');

  const clientHtml = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111A17; max-width: 600px; margin: 0 auto; border: 1px solid #E1E6E3; background: #FFFFFF;">
      <div style="background: #14533C; color: #FFFFFF; padding: 24px 28px;">
        <p style="margin: 0 0 6px; font-size: 12px; color: #D5E8DF; letter-spacing: 0.04em;">MASÁŽE NA LÁDVÍ · VÁCLAV A HONZA</p>
        <h1 style="margin: 0; font-size: 22px; font-weight: 500;">${safeStatus}</h1>
      </div>
      <div style="padding: 24px 28px;">
        <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.6;">Dobrý den, ${safeName},</p>
        <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #4A5852;">${escapeHtml(clientIntro)}</p>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; background: #F8F9F8; border: 1px solid #E1E6E3;">
          <tr><td style="padding: 10px 14px; color: #4A5852; width: 150px;">Procedura</td><td style="padding: 10px 14px; font-weight: 600;">${safeService}</td></tr>
          <tr><td style="padding: 10px 14px; color: #4A5852;">Masér / Terapeut</td><td style="padding: 10px 14px; font-weight: 600;">${safeTherapist}</td></tr>
          <tr><td style="padding: 10px 14px; color: #4A5852;">Datum a čas</td><td style="padding: 10px 14px; font-weight: 600;">${safeDate} v ${safeTime} (${data.durationMin} min)</td></tr>
          <tr><td style="padding: 10px 14px; color: #4A5852;">Cena na místě</td><td style="padding: 10px 14px; font-weight: 600;">${safePrice}</td></tr>
          <tr><td style="padding: 10px 14px; color: #4A5852;">Kód rezervace</td><td style="padding: 10px 14px; font-family: monospace;">${safeId}</td></tr>
        </table>
        <div style="margin-top: 22px; padding-top: 16px; border-top: 1px solid #E1E6E3; font-size: 13px; color: #4A5852; line-height: 1.6;">
          <strong style="color: #111A17;">Kde nás najdete:</strong> Střelničná 1660/31, 182 00 Praha 8 (OD Ládví, pár kroků od výstupu z metra C Ládví).<br />
          Pro změnu či zrušení termínu volejte: Václav +420 727 977 073 · Honza +420 728 767 072 · ${safeStudioEmail}
        </div>
      </div>
    </div>
  `;

  return {
    studio: { subject: studioSubject, text: studioText, html: studioHtml },
    client: { subject: clientSubject, text: clientText, html: clientHtml },
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  // Explicit CORS preflight for strictly allowlisted origins (e.g. GitHub Pages calling Cloud Run backend)
  app.options('/api/bookings/notify', (req: Request, res: Response) => {
    const origin = req.headers.origin;
    if (origin && isAllowedOrigin(req)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, X-Requested-With'
      );
      res.status(204).end();
      return;
    }
    res.status(403).end();
  });

  // Public booking notification endpoint (sends booking confirmation to studio + client)
  app.post('/api/bookings/notify', async (req: Request, res: Response) => {
    const origin = req.headers.origin;
    if (!isAllowedOrigin(req) || req.headers['x-requested-with'] !== 'fetch') {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }

    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({ error: 'Too many requests' });
      return;
    }

    const payload = validateBookingNotifyPayload(req.body);
    if (!payload) {
      res.status(400).json({ error: 'Invalid booking payload' });
      return;
    }

    // Silent drop if bot filled hidden honeypot field
    if (payload.honeypotFilled) {
      res.status(200).json({ sent: false, configured: false });
      return;
    }

    const providerStatus = isEmailProviderConfigured();
    if (!providerStatus.configured) {
      res.status(200).json({
        sent: false,
        configured: false,
      });
      return;
    }

    const studioTarget =
      process.env.STUDIO_NOTIFICATION_EMAIL || STUDIO_EMAIL_DEFAULT;

    const templates = buildEmailTemplates(payload, studioTarget);

    let studioSent = false;
    let clientSent = false;

    try {
      await sendEmailMessage({
        to: studioTarget,
        replyTo: payload.clientEmail,
        subject: templates.studio.subject,
        text: templates.studio.text,
        html: templates.studio.html,
      });
      studioSent = true;
    } catch (err) {
      console.error(
        'Studio booking email failed:',
        err instanceof Error ? err.message : 'Unknown error'
      );
    }

    try {
      await sendEmailMessage({
        to: payload.clientEmail,
        replyTo: studioTarget,
        subject: templates.client.subject,
        text: templates.client.text,
        html: templates.client.html,
      });
      clientSent = true;
    } catch (err) {
      console.error(
        'Client confirmation email failed:',
        err instanceof Error ? err.message : 'Unknown error'
      );
    }

    res.status(200).json({
      sent: studioSent || clientSent,
      studioSent,
      clientSent,
      configured: true,
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
