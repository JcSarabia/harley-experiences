import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import nodemailer from 'nodemailer';

dotenv.config();

type BookingKind = 'rental' | 'event' | 'luggage' | 'owner';
type ManagementStatus =
  | 'pendiente-verificacion'
  | 'pago-verificado'
  | 'documentacion-verificada'
  | 'completada'
  | 'cancelada';
type EmailDeliveryStatus = 'sent' | 'pending_smtp_config' | 'failed';

interface StoredPhoto {
  name: string;
  dataUrl: string;
  imageClassName?: string;
}

type CompletionStage = 'completada' | 'no-completada';

interface StoredReservation {
  id: string;
  kind: BookingKind;
  completionStage: CompletionStage;
  abandonedStep?: string;
  savedAt: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  title: string;
  dateRangeLabel: string;
  hotelLabel: string;
  paymentMethod: string;
  totalEur: number;
  managementStatus: ManagementStatus;
  emailStatus: EmailDeliveryStatus;
  summaryText: string;
  notes?: string;
  photos?: StoredPhoto[];
}

interface AdminCredentialFile {
  salt: string;
  hash: string;
  claimedAt: string;
}

interface StoredReview {
  id: string;
  createdAt: string;
  authorName: string;
  routeLabel?: string;
  ratings: {
    experiencia: number;
    entrega: number;
    limpieza: number;
    comunicacion: number;
  };
  overallRating: number;
  comment: string;
  photos?: StoredPhoto[];
}

const PORT = Number(process.env.PORT || 3000);
const SECURE_STORE_DIR = path.resolve(process.cwd(), '.reservas-seguras');
const BOOKINGS_FILE = path.resolve(SECURE_STORE_DIR, 'bookings.json');
const REVIEWS_FILE = path.resolve(SECURE_STORE_DIR, 'reviews.json');
const ADMIN_FILE = path.resolve(SECURE_STORE_DIR, 'admin.json');
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;

const ALLOWED_STATUSES: ReadonlySet<string> = new Set([
  'pendiente-verificacion',
  'pago-verificado',
  'documentacion-verificada',
  'completada',
  'cancelada',
]);

const activeTokens = new Map<string, number>();
const authAttempts = new Map<string, { count: number; resetAt: number }>();

const checkAuthRateLimit = (req: Request): boolean => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    authAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 10) {
    return false;
  }
  entry.count += 1;
  return true;
};

const INITIAL_REVIEWS: StoredReview[] = [
  {
    id: 'REV-IGNAT-883',
    createdAt: '2026-12-05T10:15:00.000Z',
    authorName: 'Ignat Arnold · Benidorm',
    routeLabel: 'Ruta por Benidorm y Altea · Harley 883 Iron',
    ratings: {
      experiencia: 5,
      entrega: 5,
      limpieza: 5,
      comunicacion: 5,
    },
    overallRating: 5,
    comment:
      'An unforgettable ride along the Benidorm and Altea coast! This custom ivory Harley 883 Iron runs smoothly, turns heads everywhere you park, and the high sissy bar with the camel leather seat makes cruising so comfortable. Handover was right on time, the bike was spotless inside and out, and communication was fast and effortless from start to finish.',
    photos: [
      {
        name: 'ignat-benidorm-lookout-883.jpg',
        dataUrl: '/assets/aistudio/IMG_3847_92d854a4.jpg',
        imageClassName: 'object-[50%_78%]',
      },
      {
        name: 'ignat-benidorm-seafront-lunch-883.jpg',
        dataUrl: '/assets/aistudio/IMG_3848_134f3730.jpg',
        imageClassName: 'object-center',
      },
    ],
  },
];

const ensureSecureStore = (): void => {
  if (!fs.existsSync(SECURE_STORE_DIR)) {
    fs.mkdirSync(SECURE_STORE_DIR, { recursive: true, mode: 0o700 });
  }
  if (!fs.existsSync(BOOKINGS_FILE)) {
    fs.writeFileSync(BOOKINGS_FILE, '[]', { encoding: 'utf8', mode: 0o600 });
  }
  if (!fs.existsSync(REVIEWS_FILE)) {
    fs.writeFileSync(REVIEWS_FILE, JSON.stringify(INITIAL_REVIEWS, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
  }
};

const assertInsideStore = (targetPath: string): void => {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(SECURE_STORE_DIR + path.sep)) {
    throw new Error('Ruta fuera del almacenamiento seguro');
  }
};

const atomicWriteJson = (targetPath: string, data: unknown): void => {
  ensureSecureStore();
  assertInsideStore(targetPath);
  const tmpPath = `${targetPath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  assertInsideStore(tmpPath);
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpPath, targetPath);
};

const readBookings = (): StoredReservation[] => {
  ensureSecureStore();
  try {
    const raw = fs.readFileSync(BOOKINGS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredReservation[]) : [];
  } catch {
    return [];
  }
};

const readReviews = (): StoredReview[] => {
  ensureSecureStore();
  try {
    const raw = fs.readFileSync(REVIEWS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredReview[]) : [];
  } catch {
    return [];
  }
};

const readAdminCreds = (): AdminCredentialFile | null => {
  ensureSecureStore();
  if (!fs.existsSync(ADMIN_FILE)) return null;
  try {
    const raw = fs.readFileSync(ADMIN_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AdminCredentialFile>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return parsed as AdminCredentialFile;
    }
    return null;
  } catch {
    return null;
  }
};

const hashPasswordScrypt = (password: string, saltHex: string): Buffer =>
  crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64);

const verifyPasscode = (candidate: string): boolean => {
  const envKey = (process.env.ADMIN_ACCESS_KEY || '').trim();
  if (envKey) {
    const candDigest = crypto.createHash('sha256').update(candidate).digest();
    const envDigest = crypto.createHash('sha256').update(envKey).digest();
    return crypto.timingSafeEqual(candDigest, envDigest);
  }
  const saved = readAdminCreds();
  if (!saved) return false;
  const derived = hashPasswordScrypt(candidate, saved.salt);
  const stored = Buffer.from(saved.hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
};

const createSessionToken = (): string => {
  const nonce = crypto.randomBytes(24).toString('hex');
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = `${nonce}.${exp}`;
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('hex');
  const token = `${payload}.${sig}`;
  activeTokens.set(token, exp);
  return token;
};

const verifySessionToken = (token: string): boolean => {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [nonce, expStr, sigHex] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) {
    activeTokens.delete(token);
    return false;
  }
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${nonce}.${expStr}`)
    .digest('hex');
  const a = Buffer.from(sigHex, 'hex');
  const b = Buffer.from(expectedSig, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }
  return activeTokens.get(token) === exp;
};

const requireAdminAuth = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Acceso restringido. Inicia sesión en gestión.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!verifySessionToken(token)) {
    res.status(401).json({ error: 'Sesión caducada o no válida.' });
    return;
  }
  next();
};

const cleanStr = (val: unknown, maxLen: number): string => {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
};

const escapeHtml = (input: string): string =>
  input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sanitizeCsvCell = (value: string | number): string => {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
};

const DEFAULT_OWNER_EMAIL = 'wrc41971@gmail.com';

const getSmtpConfig = () => {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const from = (process.env.SMTP_FROM || user || '').trim();
  const ownerEmail = (process.env.OWNER_NOTIFICATION_EMAIL || DEFAULT_OWNER_EMAIL).trim();
  const configured = Boolean(host && user && pass);
  return { host, port, user, pass, from, ownerEmail, configured };
};

const parseDataUrlImage = (
  dataUrl: string,
  fallbackName: string
): { filename: string; content: Buffer; contentType: string } | null => {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
    dataUrl.trim()
  );
  if (!match) return null;
  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length === 0 || buf.length > 3 * 1024 * 1024) return null;
  const ext = mime.split('/')[1] || 'jpg';
  const cleanName = fallbackName.replace(/[^A-Za-z0-9_.-]/g, '_') || `foto.${ext}`;
  return {
    filename: cleanName.includes('.') ? cleanName : `${cleanName}.${ext}`,
    content: buf,
    contentType: mime,
  };
};

const sendReservationEmail = async (
  booking: StoredReservation
): Promise<{ status: EmailDeliveryStatus; note: string }> => {
  const smtp = getSmtpConfig();
  if (!smtp.configured) {
    return {
      status: 'pending_smtp_config',
      note: 'Reserva guardada en el archivo seguro. Configura SMTP_* en Ajustes para envío automático, o envíala con un clic desde el botón de correo.',
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    });

    const isOwnerDossier = booking.kind === 'owner';
    const subject = isOwnerDossier
      ? `Dossier y condiciones generales Pon tu Moto (${booking.id}) — Harley Experiences`
      : `Confirmación de reserva ${booking.id} — Harley Experiences`;

    const htmlSummary = `
      <div style="font-family: Arial, sans-serif; color: #141413; max-width: 600px; margin: 0 auto; border: 1px solid #e5e0d5; border-radius: 12px; overflow: hidden;">
        <div style="background: #141413; color: #FDF7E5; padding: 20px 24px;">
          <p style="margin: 0; font-size: 12px; color: #E5B88B;">Harley Experiences</p>
          <h1 style="margin: 4px 0 0; font-size: 20px;">${
            isOwnerDossier
              ? `Dossier Pon tu Moto — Gracias, ${escapeHtml(booking.customerName)}`
              : `¡Gracias por tu reserva, ${escapeHtml(booking.customerName)}!`
          }</h1>
        </div>
        <div style="padding: 20px 24px; background: #FAF9F6;">
          <p style="margin-top: 0; font-size: 14px;">${
            isOwnerDossier
              ? `Hemos registrado tu solicitud (${escapeHtml(booking.id)}). A continuación te resumimos tu motocicleta y las condiciones generales para publicarla en nuestra web:`
              : `Hemos registrado tu reserva con referencia <strong>${escapeHtml(booking.id)}</strong>.`
          }</p>
          <table style="width: 100%; border-collapse: collapse; font-size: 13px; background: #ffffff; border: 1px solid #e5e0d5;">
            <tr><td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #615D57;">${isOwnerDossier ? 'Motocicleta' : 'Experiencia'}</td><td style="padding: 8px 12px; border-bottom: 1px solid #eee;"><strong>${escapeHtml(booking.title)}</strong></td></tr>
            <tr><td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #615D57;">${isOwnerDossier ? 'Provincia / Plazas' : 'Fechas'}</td><td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${escapeHtml(booking.dateRangeLabel)}</td></tr>
            <tr><td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #615D57;">${isOwnerDossier ? 'Estado dossier' : 'Alojamiento'}</td><td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${escapeHtml(booking.hotelLabel)}</td></tr>
            <tr><td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #615D57;">${isOwnerDossier ? 'Modalidad' : 'Método de pago'}</td><td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${escapeHtml(booking.paymentMethod)}</td></tr>
            <tr><td style="padding: 8px 12px; color: #615D57;">${isOwnerDossier ? 'Tarifa diaria propuesta' : 'Importe total'}</td><td style="padding: 8px 12px; color: #A8541D;"><strong>${escapeHtml(String(booking.totalEur))} €</strong></td></tr>
          </table>
          <pre style="margin-top: 16px; white-space: pre-wrap; font-family: inherit; font-size: 12px; background: #fff; border: 1px solid #e5e0d5; padding: 12px; border-radius: 8px;">${escapeHtml(booking.summaryText)}</pre>
          <p style="font-size: 12px; color: #615D57; margin-bottom: 0;">¿Dudas? Escríbenos por WhatsApp al <strong>672 004 671</strong>.</p>
        </div>
      </div>
    `;

    const attachments = (booking.photos || [])
      .map((photo, idx) => {
        const parsed = parseDataUrlImage(photo.dataUrl, photo.name || `moto-${idx + 1}.jpg`);
        if (!parsed) return null;
        return {
          filename: parsed.filename,
          content: parsed.content,
          contentType: parsed.contentType,
        };
      })
      .filter((a): a is NonNullable<typeof a> => Boolean(a));

    if (isOwnerDossier) {
      // 1. Send complete submission + all motorcycle photos directly to wrc41971@gmail.com
      await transporter.sendMail({
        from: smtp.from,
        to: smtp.ownerEmail,
        replyTo: booking.customerEmail,
        subject: `[Pon tu Moto] Nueva solicitud ${booking.id}: ${booking.title} — ${booking.customerName}`,
        text: `Nueva solicitud de propietario en Pon tu Moto (${booking.id})\n\nPropietario: ${booking.customerName}\nEmail: ${booking.customerEmail}\nTeléfono: ${booking.customerPhone}\nMotocicleta: ${booking.title}\nDetalles: ${booking.dateRangeLabel}\nTarifa propuesta: ${booking.totalEur} €/día\nFotos adjuntas: ${attachments.length}\n\n${booking.summaryText}`,
        html: htmlSummary,
        attachments,
      });

      // 2. Send dossier conditions confirmation to the motorcycle owner
      await transporter.sendMail({
        from: smtp.from,
        to: booking.customerEmail,
        subject,
        text: `Hemos recibido tu solicitud (${booking.id}) para ${booking.title}. Nuestro equipo revisará los datos y fotografías antes de su publicación.\n\n${booking.summaryText}\n\nWhatsApp atención al cliente: 672 004 671`,
        html: htmlSummary,
      });
    } else {
      await transporter.sendMail({
        from: smtp.from,
        to: booking.customerEmail,
        bcc: smtp.ownerEmail || undefined,
        subject,
        text: `¡Gracias por tu reserva, ${booking.customerName}!\n\nReferencia: ${booking.id}\n${booking.summaryText}\n\nWhatsApp atención al cliente: 672 004 671`,
        html: htmlSummary,
        attachments,
      });
    }

    return {
      status: 'sent',
      note: isOwnerDossier
        ? `Datos y ${attachments.length} foto(s) enviados a ${smtp.ownerEmail} y confirmación enviada a ${booking.customerEmail}.`
        : `Resumen enviado automáticamente a ${booking.customerEmail}.`,
    };
  } catch {
    return {
      status: 'failed',
      note: 'Solicitud guardada en el archivo seguro, pero no se pudo contactar con el servidor SMTP.',
    };
  }
};

async function startServer(): Promise<void> {
  ensureSecureStore();
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/payment-config', (_req: Request, res: Response) => {
    const smtp = getSmtpConfig();
    const rawPaypalUrl = (process.env.PAYPAL_CHECKOUT_URL || '').trim();
    const safePaypalUrl = /^https?:\/\//i.test(rawPaypalUrl) ? rawPaypalUrl : '';
    const envBankIban = (process.env.BANK_IBAN || '').trim();
    res.json({
      bizumPhone: '672 004 671',
      whatsappPhone: '672 004 671',
      paypalUrl: safePaypalUrl,
      paypalAccount:
        (process.env.PAYPAL_ACCOUNT_LABEL || '').trim() || 'wrc41971@gmail.com',
      bankIban: envBankIban || 'ES91 2100 0418 4502 0005 1332',
      bankIbanIsSample: !envBankIban,
      bankBeneficiary:
        (process.env.BANK_BENEFICIARY || '').trim() || 'Harley Experiences',
      smtpConfigured: smtp.configured,
    });
  });

  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envManaged = Boolean((process.env.ADMIN_ACCESS_KEY || '').trim());
    const initialized = envManaged || readAdminCreds() !== null;
    res.json({ initialized, envManaged });
  });

  app.post('/api/admin/claim', (req: Request, res: Response) => {
    if (!checkAuthRateLimit(req)) {
      res.status(429).json({
        error: 'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.',
      });
      return;
    }
    if ((process.env.ADMIN_ACCESS_KEY || '').trim()) {
      res.status(409).json({
        error: 'El acceso de gestión está configurado por variable de entorno.',
      });
      return;
    }
    if (readAdminCreds() !== null) {
      res.status(409).json({ error: 'La clave de gestión ya fue configurada.' });
      return;
    }
    const password = cleanStr(req.body?.password, 128);
    if (!/^\d{6}$/.test(password)) {
      res.status(400).json({
        error: 'El código de acceso debe tener exactamente 6 dígitos numéricos.',
      });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(password, salt).toString('hex');
    atomicWriteJson(ADMIN_FILE, {
      salt,
      hash,
      claimedAt: new Date().toISOString(),
    });
    const token = createSessionToken();
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    if (!checkAuthRateLimit(req)) {
      res.status(429).json({
        error: 'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.',
      });
      return;
    }
    const password = cleanStr(req.body?.password, 128);
    if (!password || !verifyPasscode(password)) {
      res.status(401).json({ error: 'Código de acceso incorrecto.' });
      return;
    }
    const token = createSessionToken();
    res.json({ token });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      activeTokens.delete(authHeader.slice(7).trim());
    }
    res.json({ ok: true });
  });

  app.post('/api/bookings', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Datos de reserva inválidos.' });
      return;
    }

    const kindRaw = cleanStr(body.kind, 20);
    const kind: BookingKind =
      kindRaw === 'event' || kindRaw === 'luggage' || kindRaw === 'owner'
        ? kindRaw
        : 'rental';
    const customerName = cleanStr(body.customerName, 120);
    const customerEmail = cleanStr(body.customerEmail, 160);
    const customerPhone = cleanStr(body.customerPhone, 40);
    const title = cleanStr(body.title, 180);
    const dateRangeLabel = cleanStr(body.dateRangeLabel, 140);
    const hotelLabel = cleanStr(body.hotelLabel, 180) || 'No aplica';
    const paymentMethod = cleanStr(body.paymentMethod, 60) || 'Pendiente';
    const summaryText = cleanStr(body.summaryText, 3000);
    const notes = cleanStr(body.notes, 600);
    const totalEur = Number(body.totalEur);

    if (
      !customerName ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail) ||
      !title ||
      !Number.isFinite(totalEur) ||
      totalEur < 0
    ) {
      res.status(400).json({
        error: 'Faltan datos obligatorios o el correo/importe no es válido.',
      });
      return;
    }

    const requestedId = cleanStr(body.id, 32).replace(/[^A-Za-z0-9_-]/g, '');
    const draftId = cleanStr(body.draftId, 32).replace(/[^A-Za-z0-9_-]/g, '');
    const id = requestedId || `HE-${Math.floor(1000 + Math.random() * 9000)}`;

    const rawPhotos = Array.isArray(body.photos) ? body.photos.slice(0, 5) : [];
    const photos: StoredPhoto[] = rawPhotos
      .map((item, idx): StoredPhoto | null => {
        if (!item || typeof item !== 'object') return null;
        const p = item as Record<string, unknown>;
        const dataUrl = typeof p.dataUrl === 'string' ? p.dataUrl.trim() : '';
        const name = cleanStr(p.name, 80) || `moto-${idx + 1}.jpg`;
        if (!parseDataUrlImage(dataUrl, name)) return null;
        return { name, dataUrl };
      })
      .filter((p): p is StoredPhoto => Boolean(p));

    const record: StoredReservation = {
      id,
      kind,
      completionStage: 'completada',
      savedAt: new Date().toISOString(),
      customerName,
      customerEmail,
      customerPhone,
      title,
      dateRangeLabel,
      hotelLabel,
      paymentMethod,
      totalEur: Math.round(totalEur * 100) / 100,
      managementStatus: 'pendiente-verificacion',
      emailStatus: 'pending_smtp_config',
      summaryText,
      notes: notes || undefined,
      photos: photos.length > 0 ? photos : undefined,
    };

    const emailResult = await sendReservationEmail(record);
    record.emailStatus = emailResult.status;

    const current = readBookings();
    const filtered = current.filter(
      (item) =>
        item.id !== record.id &&
        !(draftId && item.id === draftId && item.completionStage === 'no-completada')
    );
    filtered.unshift(record);
    atomicWriteJson(BOOKINGS_FILE, filtered);

    res.status(201).json({
      ok: true,
      id: record.id,
      savedAt: record.savedAt,
      emailStatus: emailResult.status,
      emailStatusNote: emailResult.note,
    });
  });

  app.post('/api/bookings/draft', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Borrador inválido.' });
      return;
    }

    const id = cleanStr(body.id, 32).replace(/[^A-Za-z0-9_-]/g, '');
    if (!id || id.length < 4) {
      res.status(400).json({ error: 'Identificador de borrador requerido.' });
      return;
    }

    const kindRaw = cleanStr(body.kind, 20);
    const kind: BookingKind =
      kindRaw === 'event' || kindRaw === 'luggage' ? kindRaw : 'rental';
    const customerName = cleanStr(body.customerName, 120);
    const customerEmail = cleanStr(body.customerEmail, 160);
    const customerPhone = cleanStr(body.customerPhone, 40);
    const title = cleanStr(body.title, 180) || 'Reserva iniciada';
    const dateRangeLabel = cleanStr(body.dateRangeLabel, 140) || 'Fechas por confirmar';
    const hotelLabel = cleanStr(body.hotelLabel, 180) || 'Por definir';
    const abandonedStep = cleanStr(body.abandonedStep, 120) || 'Formulario iniciado';
    const summaryText = cleanStr(body.summaryText, 2500);
    const totalEurNum = Number(body.totalEur);
    const totalEur =
      Number.isFinite(totalEurNum) && totalEurNum >= 0
        ? Math.round(totalEurNum * 100) / 100
        : 0;

    const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail);
    const hasPhone = customerPhone.replace(/\D/g, '').length >= 6;
    if (!hasValidEmail && (!customerName || !hasPhone)) {
      res.status(400).json({ error: 'Se requiere email o teléfono de contacto para guardar.' });
      return;
    }

    const current = readBookings();
    const existing = current.find((item) => item.id === id);
    if (existing && existing.completionStage !== 'no-completada') {
      res.status(200).json({ ok: true, id, unchanged: true });
      return;
    }

    const record: StoredReservation = {
      id,
      kind,
      completionStage: 'no-completada',
      abandonedStep,
      savedAt: new Date().toISOString(),
      customerName: customerName || 'Interesado (sin nombre)',
      customerEmail: hasValidEmail ? customerEmail : 'Sin email indicado',
      customerPhone: customerPhone || 'Sin teléfono',
      title,
      dateRangeLabel,
      hotelLabel,
      paymentMethod: 'Sin completar',
      totalEur,
      managementStatus: 'pendiente-verificacion',
      emailStatus: 'pending_smtp_config',
      summaryText:
        summaryText ||
        `Reserva no completada (${abandonedStep})\nCliente: ${customerName || 'Sin nombre'}\nEmail: ${customerEmail || 'No indicado'}\nTeléfono: ${customerPhone || 'No indicado'}\nExperiencia: ${title}`,
    };

    const next = current.filter((item) => item.id !== id);
    next.unshift(record);
    atomicWriteJson(BOOKINGS_FILE, next);
    res.status(200).json({ ok: true, id: record.id });
  });

  app.get('/api/bookings', requireAdminAuth, (_req: Request, res: Response) => {
    const normalized = readBookings().map((item) => ({
      ...item,
      completionStage: item.completionStage || 'completada',
    }));
    res.json({ bookings: normalized });
  });

  app.patch('/api/bookings/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = cleanStr(req.params.id, 32);
    const nextStatus = cleanStr(req.body?.managementStatus, 40);
    if (!ALLOWED_STATUSES.has(nextStatus)) {
      res.status(400).json({ error: 'Estado de gestión no válido.' });
      return;
    }
    const list = readBookings();
    const idx = list.findIndex((b) => b.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Reserva no encontrada.' });
      return;
    }
    list[idx] = {
      ...list[idx],
      managementStatus: nextStatus as ManagementStatus,
    };
    atomicWriteJson(BOOKINGS_FILE, list);
    res.json({ booking: list[idx] });
  });

  app.delete('/api/bookings/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = cleanStr(req.params.id, 32);
    const list = readBookings();
    const next = list.filter((b) => b.id !== id);
    if (next.length === list.length) {
      res.status(404).json({ error: 'Reserva no encontrada.' });
      return;
    }
    atomicWriteJson(BOOKINGS_FILE, next);
    res.json({ ok: true });
  });

  app.get('/api/bookings/export', requireAdminAuth, (_req: Request, res: Response) => {
    const list = readBookings();
    const headers = [
      'Referencia',
      'Completitud',
      'PasoAbandono',
      'Tipo',
      'FechaRegistro',
      'Cliente',
      'Email',
      'Telefono',
      'Experiencia',
      'Fechas',
      'Hotel',
      'MetodoPago',
      'ImporteEUR',
      'EstadoGestion',
      'EstadoEmail',
    ];
    const rows = list.map((b) =>
      [
        b.id,
        b.completionStage === 'no-completada' ? 'No completada' : 'Completada',
        b.abandonedStep || '',
        b.kind,
        b.savedAt,
        b.customerName,
        b.customerEmail,
        b.customerPhone,
        b.title,
        b.dateRangeLabel,
        b.hotelLabel,
        b.paymentMethod,
        b.totalEur,
        b.managementStatus,
        b.emailStatus,
      ]
        .map(sanitizeCsvCell)
        .join(';')
    );
    const csv = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="reservas-harley-experiences.csv"`
    );
    res.send(csv);
  });

  app.get('/api/reviews', (_req: Request, res: Response) => {
    res.json({ reviews: readReviews() });
  });

  app.post('/api/reviews', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Datos de reseña no válidos.' });
      return;
    }

    const authorName = cleanStr(body.authorName, 80);
    const routeLabel = cleanStr(body.routeLabel, 100);
    const comment = cleanStr(body.comment, 1500);
    const rawRatings =
      body.ratings && typeof body.ratings === 'object'
        ? (body.ratings as Record<string, unknown>)
        : {};

    const parseRating = (val: unknown): number | null => {
      const n = Number(val);
      if (!Number.isInteger(n) || n < 1 || n > 5) return null;
      return n;
    };

    const experiencia = parseRating(rawRatings.experiencia);
    const entrega = parseRating(rawRatings.entrega);
    const limpieza = parseRating(rawRatings.limpieza);
    const comunicacion = parseRating(rawRatings.comunicacion);

    if (
      !authorName ||
      !comment ||
      experiencia === null ||
      entrega === null ||
      limpieza === null ||
      comunicacion === null
    ) {
      res.status(400).json({
        error:
          'Completa tu nombre, tu comentario y valora del 1 al 5 experiencia, entrega, limpieza y comunicación.',
      });
      return;
    }

    const rawPhotos = Array.isArray(body.photos) ? body.photos.slice(0, 4) : [];
    const photos: StoredPhoto[] = rawPhotos
      .map((item, idx): StoredPhoto | null => {
        if (!item || typeof item !== 'object') return null;
        const p = item as Record<string, unknown>;
        const dataUrl = typeof p.dataUrl === 'string' ? p.dataUrl.trim() : '';
        const name = cleanStr(p.name, 80) || `resena-${idx + 1}.jpg`;
        if (!parseDataUrlImage(dataUrl, name)) return null;
        return { name, dataUrl };
      })
      .filter((p): p is StoredPhoto => Boolean(p));

    const overallRating =
      Math.round(((experiencia + entrega + limpieza + comunicacion) / 4) * 10) / 10;

    const review: StoredReview = {
      id: `REV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      createdAt: new Date().toISOString(),
      authorName,
      routeLabel: routeLabel || undefined,
      ratings: {
        experiencia,
        entrega,
        limpieza,
        comunicacion,
      },
      overallRating,
      comment,
      photos: photos.length > 0 ? photos : undefined,
    };

    const current = readReviews();
    current.unshift(review);
    atomicWriteJson(REVIEWS_FILE, current);

    res.status(201).json({ ok: true, review });
  });

  app.delete('/api/reviews/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = cleanStr(req.params.id, 32);
    const current = readReviews();
    const next = current.filter((item) => item.id !== id);
    if (next.length === current.length) {
      res.status(404).json({ error: 'Reseña no encontrada.' });
      return;
    }
    atomicWriteJson(REVIEWS_FILE, next);
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Harley Experiences server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
