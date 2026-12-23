import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import nodemailer from 'nodemailer';
import QRCode from 'qrcode';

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
  documentationUploaded?: boolean;
  notes?: string;
  photos?: StoredPhoto[];
}

interface AdminCredentialFile {
  salt: string;
  hash: string;
  claimedAt: string;
  totpSecret?: string;
  totpEnabledAt?: string;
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

type AnalyticsDeviceType = 'desktop' | 'mobile' | 'tablet';

interface StoredVisit {
  id: string;
  sessionId: string;
  visitedAt: string;
  countryCode: string;
  countryName: string;
  region: string;
  city: string;
  lat?: number;
  lon?: number;
  ipHash: string;
  ipMasked: string;
  isOwner: boolean;
  isLocalPreview?: boolean;
  deviceType: AnalyticsDeviceType;
  viewportW: number;
  viewportH: number;
  source: string;
  entryPath: string;
  maxScrollPct: number;
  durationSec: number;
  clicksCount: number;
}

interface StoredHeatmapClick {
  id: string;
  sessionId: string;
  clickedAt: string;
  xPct: number;
  yPct: number;
  sectionId: string;
  elementLabel: string;
  deviceType: AnalyticsDeviceType;
  isOwner?: boolean;
}

interface StoredOwnerIp {
  ipHash: string;
  ipMasked: string;
  label: string;
  addedAt: string;
}

interface StoredAnalyticsStore {
  ipSalt?: string;
  ownerIps: StoredOwnerIp[];
  visits: StoredVisit[];
  clicks: StoredHeatmapClick[];
}

interface StoredClientContract {
  id: string;
  createdAt: string;
  clientName: string;
  idDocument: string;
  driverLicense: string;
  birthDate?: string;
  address?: string;
  phone: string;
  email?: string;
  vehicleName: string;
  licensePlate: string;
  insuranceCompany?: string;
  insurancePolicy?: string;
  pickupLocation?: string;
  rentalDatesLabel?: string;
  notes?: string;
  pdfFileName: string;
  storedPdfFile: string;
  pdfSizeBytes: number;
  hasPdf: boolean;
}

interface BlockedDateEntry {
  date: string; // YYYY-MM-DD
  note?: string;
  updatedAt: string;
}

const PORT = Number(process.env.PORT || 3000);
const SECURE_STORE_DIR = path.resolve(process.cwd(), '.reservas-seguras');
const BOOKINGS_FILE = path.resolve(SECURE_STORE_DIR, 'bookings.json');
const REVIEWS_FILE = path.resolve(SECURE_STORE_DIR, 'reviews.json');
const ANALYTICS_FILE = path.resolve(SECURE_STORE_DIR, 'analytics.json');
const ADMIN_FILE = path.resolve(SECURE_STORE_DIR, 'admin.json');
const CONTRACTS_FILE = path.resolve(SECURE_STORE_DIR, 'contracts.json');
const BLOCKED_DATES_FILE = path.resolve(SECURE_STORE_DIR, 'blocked-dates.json');
const CONTRACTS_DIR = path.resolve(SECURE_STORE_DIR, 'contracts');
const SEED_CONTRACTS_DIR = path.resolve(process.cwd(), 'private-contracts');
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;
const TRUSTED_DEVICE_COOKIE = 'he_trusted_device';
const TRUSTED_DEVICE_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 días

const ALLOWED_STATUSES: ReadonlySet<string> = new Set([
  'pendiente-verificacion',
  'pago-verificado',
  'documentacion-verificada',
  'completada',
  'cancelada',
]);

const activeTokens = new Map<string, number>();
const pendingTotpSetups = new Map<string, { secret: string; expiresAt: number }>();
const lastTotpStepBySecretHash = new Map<string, number>();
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

const analyticsRateMap = new Map<string, { count: number; resetAt: number }>();

const checkAnalyticsRateLimit = (req: Request): boolean => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = analyticsRateMap.get(ip);
  if (!entry || entry.resetAt < now) {
    analyticsRateMap.set(ip, { count: 1, resetAt: now + 60 * 1000 });
    return true;
  }
  if (entry.count >= 150) {
    return false;
  }
  entry.count += 1;
  return true;
};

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
  if (!fs.existsSync(ANALYTICS_FILE)) {
    fs.writeFileSync(
      ANALYTICS_FILE,
      JSON.stringify(
        {
          ipSalt: crypto.randomBytes(16).toString('hex'),
          ownerIps: [],
          visits: [],
          clicks: [],
        },
        null,
        2
      ),
      {
        encoding: 'utf8',
        mode: 0o600,
      }
    );
  }
  if (!fs.existsSync(BLOCKED_DATES_FILE)) {
    fs.writeFileSync(BLOCKED_DATES_FILE, '[]', { encoding: 'utf8', mode: 0o600 });
  }
  if (!fs.existsSync(CONTRACTS_DIR)) {
    fs.mkdirSync(CONTRACTS_DIR, { recursive: true, mode: 0o700 });
  }
  if (!fs.existsSync(CONTRACTS_FILE)) {
    const initialContracts: StoredClientContract[] = [];
    const seedPdfSource = path.resolve(
      SEED_CONTRACTS_DIR,
      'Contrato_de_Alquiler_-_H_Experiences_f1994757.pdf'
    );
    if (
      seedPdfSource.startsWith(SEED_CONTRACTS_DIR + path.sep) &&
      fs.existsSync(seedPdfSource)
    ) {
      const targetPdfName = 'CTR-IGNAT-7357GRV.pdf';
      const targetPdfPath = path.resolve(CONTRACTS_DIR, targetPdfName);
      if (targetPdfPath.startsWith(CONTRACTS_DIR + path.sep)) {
        fs.copyFileSync(seedPdfSource, targetPdfPath);
        fs.chmodSync(targetPdfPath, 0o600);
        const stat = fs.statSync(targetPdfPath);
        initialContracts.push({
          id: 'CTR-IGNAT-7357GRV',
          createdAt: '2026-12-14T19:29:00.000Z',
          clientName: 'Ignat Arnold Attila',
          idDocument: '546802VE',
          driverLicense: 'M00642933S',
          birthDate: '01/10/1997',
          address: 'C. Alcalde Manuel Catalán Chana, 11, 03503 Benidorm, Alicante',
          phone: '+36 202900676',
          email: '',
          vehicleName: 'Harley-Davidson Sportster 883 Iron',
          licensePlate: '7357 GRV',
          insuranceCompany: 'Allianz',
          insurancePolicy: '55116793',
          pickupLocation: 'Ibi (Alicante)',
          rentalDatesLabel: 'Contrato bilingüe ES/EN (6 páginas)',
          notes:
            'Contrato de Arrendamiento / Vehicle Rental Agreement con condiciones generales, tarifas por día y anexo de equipamiento.',
          pdfFileName: 'Contrato_de_Alquiler_-_H_Experiences.pdf',
          storedPdfFile: targetPdfName,
          pdfSizeBytes: stat.size,
          hasPdf: true,
        });
      }
    }
    fs.writeFileSync(CONTRACTS_FILE, JSON.stringify(initialContracts, null, 2), {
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

const readContracts = (): StoredClientContract[] => {
  ensureSecureStore();
  try {
    const raw = fs.readFileSync(CONTRACTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredClientContract[]) : [];
  } catch {
    return [];
  }
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const isValidIsoDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 2024 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
};

const getTodayIsoUtc = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const readBlockedDates = (): BlockedDateEntry[] => {
  ensureSecureStore();
  try {
    const raw = fs.readFileSync(BLOCKED_DATES_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const list: BlockedDateEntry[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const date = (item as { date?: unknown }).date;
      if (!isValidIsoDate(date) || seen.has(date)) continue;
      seen.add(date);
      const rawNote = (item as { note?: unknown }).note;
      const rawUpdatedAt = (item as { updatedAt?: unknown }).updatedAt;
      list.push({
        date,
        note: typeof rawNote === 'string' && rawNote.trim() ? rawNote.trim().slice(0, 120) : undefined,
        updatedAt:
          typeof rawUpdatedAt === 'string' && rawUpdatedAt.trim()
            ? rawUpdatedAt
            : new Date().toISOString(),
      });
    }
    return list.sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
};

const toPublicContractDto = (item: StoredClientContract) => {
  const { storedPdfFile: _omitted, ...safe } = item;
  return safe;
};

const readAnalytics = (): StoredAnalyticsStore => {
  ensureSecureStore();
  try {
    const raw = fs.readFileSync(ANALYTICS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAnalyticsStore>;
    const ipSalt =
      typeof parsed.ipSalt === 'string' && parsed.ipSalt.length >= 16
        ? parsed.ipSalt
        : crypto.randomBytes(16).toString('hex');
    const ownerIps = Array.isArray(parsed.ownerIps) ? (parsed.ownerIps as StoredOwnerIp[]) : [];
    const ownerHashSet = new Set(ownerIps.map((o) => o.ipHash));
    const visits = Array.isArray(parsed.visits)
      ? (parsed.visits as StoredVisit[]).map((v) => ({
          ...v,
          ipHash: v.ipHash || 'legacy',
          ipMasked: v.ipMasked || 'Sin IP',
          isOwner: Boolean(v.isOwner || (v.ipHash && ownerHashSet.has(v.ipHash))),
        }))
      : [];
    const ownerSessionSet = new Set(visits.filter((v) => v.isOwner).map((v) => v.sessionId));
    const clicks = Array.isArray(parsed.clicks)
      ? (parsed.clicks as StoredHeatmapClick[]).map((c) => ({
          ...c,
          isOwner: Boolean(c.isOwner || ownerSessionSet.has(c.sessionId)),
        }))
      : [];
    return { ipSalt, ownerIps, visits, clicks };
  } catch {
    return {
      ipSalt: crypto.randomBytes(16).toString('hex'),
      ownerIps: [],
      visits: [],
      clicks: [],
    };
  }
};

const COUNTRY_NAMES_ES: Record<string, string> = {
  ES: 'España',
  GB: 'Reino Unido',
  UK: 'Reino Unido',
  FR: 'Francia',
  DE: 'Alemania',
  NL: 'Países Bajos',
  BE: 'Bélgica',
  PT: 'Portugal',
  IT: 'Italia',
  CH: 'Suiza',
  US: 'Estados Unidos',
  IE: 'Irlanda',
  SE: 'Suecia',
  NO: 'Noruega',
  DK: 'Dinamarca',
  PL: 'Polonia',
  AT: 'Austria',
  AR: 'Argentina',
  MX: 'México',
  CO: 'Colombia',
};

const TIMEZONE_TO_COUNTRY: Record<string, { code: string; regionHint: string }> = {
  'Europe/Madrid': { code: 'ES', regionHint: 'España (Península)' },
  'Atlantic/Canary': { code: 'ES', regionHint: 'Canarias' },
  'Europe/London': { code: 'GB', regionHint: 'Reino Unido' },
  'Europe/Paris': { code: 'FR', regionHint: 'Francia' },
  'Europe/Berlin': { code: 'DE', regionHint: 'Alemania' },
  'Europe/Amsterdam': { code: 'NL', regionHint: 'Países Bajos' },
  'Europe/Brussels': { code: 'BE', regionHint: 'Bélgica' },
  'Europe/Lisbon': { code: 'PT', regionHint: 'Portugal' },
  'Europe/Rome': { code: 'IT', regionHint: 'Italia' },
  'Europe/Zurich': { code: 'CH', regionHint: 'Suiza' },
  'Europe/Dublin': { code: 'IE', regionHint: 'Irlanda' },
};

const SECTION_LABELS_ES: Record<string, string> = {
  header: 'Cabecera y Menú',
  hero: 'Portada / Hero',
  'harley-883-iron': 'Motocicletas y Reseñas',
  escapadas: 'Escapadas y Hoteles',
  eventos: 'Eventos y Sesiones',
  colaboradores: 'Colaboradores Oficiales',
  footer: 'Pie de página y Legal',
  'modal-reserva': 'Configurador / Calendario',
  'reserva-guiada': 'Reserva Guiada',
  whatsapp: 'Contacto WhatsApp',
};

const readHeaderStr = (req: Request, names: string[]): string => {
  for (const name of names) {
    const val = req.headers[name];
    if (typeof val === 'string' && val.trim() && val.trim().toUpperCase() !== 'ZZ') {
      return val.trim();
    }
  }
  return '';
};

const normalizeIp = (raw: string): string => {
  let clean = raw.trim();
  if (!clean) return '';
  if (clean.startsWith('::ffff:')) clean = clean.slice(7);
  // Strip IPv4 port if present
  const ipv4Port = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(clean);
  if (ipv4Port) clean = ipv4Port[1];
  const zoneIdx = clean.indexOf('%');
  if (zoneIdx !== -1) clean = clean.slice(0, zoneIdx);
  return clean;
};

const isPublicIp = (ip: string): boolean => {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return false;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a >= 224) return false;
    return true;
  }
  if (version === 6) {
    const low = ip.toLowerCase();
    if (low === '::' || low === '::1') return false;
    if (low.startsWith('fc') || low.startsWith('fd')) return false;
    if (low.startsWith('fe8') || low.startsWith('fe9') || low.startsWith('fea') || low.startsWith('feb')) {
      return false;
    }
    return true;
  }
  return false;
};

const extractClientIp = (req: Request): string => {
  const cfIp = readHeaderStr(req, ['cf-connecting-ip', 'true-client-ip']);
  if (cfIp) {
    const n = normalizeIp(cfIp);
    if (net.isIP(n)) return n;
  }
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    const candidates = xff.split(',').map((part) => normalizeIp(part));
    const publicFirst = candidates.find((c) => isPublicIp(c));
    if (publicFirst) return publicFirst;
    const validFirst = candidates.find((c) => net.isIP(c) !== 0);
    if (validFirst) return validFirst;
  }
  const xReal = readHeaderStr(req, ['x-real-ip']);
  if (xReal) {
    const n = normalizeIp(xReal);
    if (net.isIP(n)) return n;
  }
  const fallback = normalizeIp(req.ip || req.socket.remoteAddress || '');
  return net.isIP(fallback) ? fallback : 'local';
};

const maskIp = (ip: string): string => {
  if (!ip || ip === 'local' || !isPublicIp(ip)) return 'Conexión local / Preview';
  if (net.isIPv4(ip)) {
    const parts = ip.split('.');
    return `${parts[0]}.${parts[1]}.${parts[2]}.***`;
  }
  const parts = ip.split(':').filter(Boolean);
  return `${parts.slice(0, 3).join(':')}:****`;
};

const hashIp = (ip: string, ipSalt: string): string =>
  crypto.createHmac('sha256', ipSalt).update(ip || 'local').digest('hex').slice(0, 16);

interface ResolvedGeoResult {
  countryCode: string;
  countryName: string;
  region: string;
  city: string;
  lat?: number;
  lon?: number;
  isLocalPreview?: boolean;
}

const ipGeoCache = new Map<string, { data: ResolvedGeoResult; expiresAt: number }>();

const lookupPublicIpGeo = async (ip: string): Promise<ResolvedGeoResult | null> => {
  if (!isPublicIp(ip)) return null;
  const cached = ipGeoCache.get(ip);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  // Try ipwho.is first (strict validated public IP, 2.2s timeout, zero user-supplied URL)
  try {
    const resp = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(2200),
      headers: { Accept: 'application/json' },
    });
    if (resp.ok) {
      const json = (await resp.json()) as {
        success?: boolean;
        country_code?: string;
        country?: string;
        region?: string;
        city?: string;
        latitude?: number;
        longitude?: number;
      };
      if (json.success && json.country_code) {
        const code = String(json.country_code).toUpperCase().slice(0, 2);
        const result: ResolvedGeoResult = {
          countryCode: code,
          countryName: COUNTRY_NAMES_ES[code] || String(json.country || code).slice(0, 48),
          region: String(json.region || '').slice(0, 60) || (COUNTRY_NAMES_ES[code] || code),
          city: String(json.city || '').slice(0, 60),
          lat: typeof json.latitude === 'number' && Number.isFinite(json.latitude) ? Math.round(json.latitude * 1000) / 1000 : undefined,
          lon: typeof json.longitude === 'number' && Number.isFinite(json.longitude) ? Math.round(json.longitude * 1000) / 1000 : undefined,
        };
        if (ipGeoCache.size > 2000) ipGeoCache.clear();
        ipGeoCache.set(ip, { data: result, expiresAt: Date.now() + 24 * 60 * 60 * 1000 });
        return result;
      }
    }
  } catch {
    // Fallback to ipapi.co
  }

  try {
    const resp2 = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, {
      signal: AbortSignal.timeout(2200),
      headers: { Accept: 'application/json', 'User-Agent': 'HarleyExperiences/1.0' },
    });
    if (resp2.ok) {
      const json2 = (await resp2.json()) as {
        error?: boolean;
        country_code?: string;
        country_name?: string;
        region?: string;
        city?: string;
        latitude?: number;
        longitude?: number;
      };
      if (!json2.error && json2.country_code) {
        const code = String(json2.country_code).toUpperCase().slice(0, 2);
        const result: ResolvedGeoResult = {
          countryCode: code,
          countryName: COUNTRY_NAMES_ES[code] || String(json2.country_name || code).slice(0, 48),
          region: String(json2.region || '').slice(0, 60) || (COUNTRY_NAMES_ES[code] || code),
          city: String(json2.city || '').slice(0, 60),
          lat: typeof json2.latitude === 'number' && Number.isFinite(json2.latitude) ? Math.round(json2.latitude * 1000) / 1000 : undefined,
          lon: typeof json2.longitude === 'number' && Number.isFinite(json2.longitude) ? Math.round(json2.longitude * 1000) / 1000 : undefined,
        };
        if (ipGeoCache.size > 2000) ipGeoCache.clear();
        ipGeoCache.set(ip, { data: result, expiresAt: Date.now() + 24 * 60 * 60 * 1000 });
        return result;
      }
    }
  } catch {
    // Fallback gracefully below
  }

  return null;
};

const resolveVisitorGeoAsync = async (
  req: Request,
  clientIp: string,
  timezoneRaw: string,
  localeRaw: string
): Promise<ResolvedGeoResult> => {
  const headerCountry = readHeaderStr(req, [
    'cf-ipcountry',
    'x-vercel-ip-country',
    'x-appengine-country',
    'fly-client-country',
    'x-country-code',
  ]).toUpperCase();
  const headerRegion = readHeaderStr(req, [
    'x-appengine-region',
    'x-vercel-ip-country-region',
    'cf-region',
  ]);
  const headerCity = readHeaderStr(req, [
    'x-appengine-city',
    'x-vercel-ip-city',
    'cf-ipcity',
    'x-geo-city',
  ]);
  const headerLatLon = readHeaderStr(req, ['x-appengine-citylatlong']);
  let headerLat: number | undefined;
  let headerLon: number | undefined;
  if (headerLatLon && headerLatLon.includes(',')) {
    const [la, lo] = headerLatLon.split(',').map(Number);
    if (Number.isFinite(la) && Number.isFinite(lo)) {
      headerLat = la;
      headerLon = lo;
    }
  }

  // Prefer real public IP lookup when proxy headers lack full city/coords
  if (isPublicIp(clientIp) && (!headerCity || headerLat === undefined)) {
    const ipResult = await lookupPublicIpGeo(clientIp);
    if (ipResult) {
      return {
        ...ipResult,
        city: headerCity ? decodeURIComponent(headerCity).slice(0, 60) : ipResult.city,
        region: headerRegion ? decodeURIComponent(headerRegion).slice(0, 60) : ipResult.region,
      };
    }
  }

  let countryCode = /^[A-Z]{2}$/.test(headerCountry) ? headerCountry : '';
  let region = headerRegion ? decodeURIComponent(headerRegion).slice(0, 60) : '';
  const city = headerCity ? decodeURIComponent(headerCity).slice(0, 60) : '';

  if (countryCode && (city || headerLat !== undefined)) {
    return {
      countryCode,
      countryName: COUNTRY_NAMES_ES[countryCode] || countryCode,
      region: region || COUNTRY_NAMES_ES[countryCode] || countryCode,
      city,
      lat: headerLat,
      lon: headerLon,
    };
  }

  const localPreview = !isPublicIp(clientIp);
  if (!countryCode && timezoneRaw && TIMEZONE_TO_COUNTRY[timezoneRaw]) {
    const mapped = TIMEZONE_TO_COUNTRY[timezoneRaw];
    countryCode = mapped.code;
    if (!region) region = mapped.regionHint;
  }

  if (!countryCode && localeRaw) {
    const localeMatch = /[-_]([A-Z]{2})$/i.exec(localeRaw.trim());
    if (localeMatch) {
      countryCode = localeMatch[1].toUpperCase();
    } else if (/^es\b/i.test(localeRaw.trim())) {
      countryCode = 'ES';
    }
  }

  if (!countryCode) countryCode = 'ES';
  const countryName = COUNTRY_NAMES_ES[countryCode] || countryCode;

  return {
    countryCode,
    countryName,
    region: localPreview ? 'Conexión local / Preview' : region || countryName,
    city: localPreview ? 'Vista previa local' : city,
    isLocalPreview: localPreview,
  };
};

const registerOwnerIpInStore = (
  ip: string,
  label: string,
  extraSessionId?: string
): { ipHash: string; ipMasked: string } => {
  const store = readAnalytics();
  const ipSalt = store.ipSalt || crypto.randomBytes(16).toString('hex');
  const ipHash = hashIp(ip, ipSalt);
  const ipMasked = maskIp(ip);

  const exists = store.ownerIps.some((o) => o.ipHash === ipHash);
  const nextOwnerIps = exists
    ? store.ownerIps.map((o) =>
        o.ipHash === ipHash && label ? { ...o, label: label.slice(0, 40) } : o
      )
    : [
        {
          ipHash,
          ipMasked,
          label: (label || 'Tu equipo (Admin)').slice(0, 40),
          addedAt: new Date().toISOString(),
        },
        ...store.ownerIps,
      ].slice(0, 30);

  const ownerHashSet = new Set(nextOwnerIps.map((o) => o.ipHash));
  const nextVisits = store.visits.map((v) => {
    const isSessionMatch = Boolean(extraSessionId && v.sessionId === extraSessionId);
    const match = ownerHashSet.has(v.ipHash) || isSessionMatch;
    if (!match) return v;
    const shouldBackfillIp = !v.ipHash || v.ipHash === 'legacy' || v.ipMasked === 'Sin IP';
    return {
      ...v,
      ipHash: shouldBackfillIp ? ipHash : v.ipHash,
      ipMasked: shouldBackfillIp ? ipMasked : v.ipMasked,
      isOwner: true,
    };
  });
  const ownerSessionSet = new Set(nextVisits.filter((v) => v.isOwner).map((v) => v.sessionId));
  const nextClicks = store.clicks.map((c) =>
    ownerSessionSet.has(c.sessionId) ? { ...c, isOwner: true } : c
  );

  atomicWriteJson(ANALYTICS_FILE, {
    ipSalt,
    ownerIps: nextOwnerIps,
    visits: nextVisits,
    clicks: nextClicks,
  });

  return { ipHash, ipMasked };
};

const normalizeSource = (referrerRaw: string, utmSourceRaw: string): string => {
  const utm = utmSourceRaw.toLowerCase();
  const ref = referrerRaw.toLowerCase();
  const combined = `${utm} ${ref}`;
  if (!combined.trim()) return 'Directo';
  if (combined.includes('google.')) return 'Google';
  if (combined.includes('instagram')) return 'Instagram';
  if (combined.includes('whatsapp') || combined.includes('wa.me')) return 'WhatsApp';
  if (combined.includes('facebook') || combined.includes('fb.')) return 'Facebook';
  if (combined.includes('tiktok')) return 'TikTok';
  if (combined.includes('bing.') || combined.includes('yahoo.')) return 'Buscadores';
  if (combined.includes('render.com') || combined.includes('ai.studio') || combined.includes('localhost')) {
    return 'Directo';
  }
  return 'Enlaces externos';
};

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const encodeBase32 = (buffer: Buffer): string => {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buffer.length; i += 1) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
};

const decodeBase32 = (input: string): Buffer | null => {
  const clean = input.replace(/[\s=-]+/g, '').toUpperCase();
  if (!clean || !/^[A-Z2-7]+$/.test(clean)) return null;
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
};

const generateTotpSecret = (): string => encodeBase32(crypto.randomBytes(20));

const computeTotpCode = (secretBase32: string, stepCounter: number): string | null => {
  const key = decodeBase32(secretBase32);
  if (!key || key.length < 10) return null;
  const counterBuf = Buffer.alloc(8);
  const high = Math.floor(stepCounter / 0x100000000);
  const low = stepCounter >>> 0;
  counterBuf.writeUInt32BE(high, 0);
  counterBuf.writeUInt32BE(low, 4);
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
};

const verifyTotpCode = (secretBase32: string, candidateRaw: string): boolean => {
  const candidate = candidateRaw.trim();
  if (!/^\d{6}$/.test(candidate)) return false;
  const currentStep = Math.floor(Date.now() / 1000 / 30);
  const secretHash = crypto.createHash('sha256').update(secretBase32).digest('hex');
  const lastAccepted = lastTotpStepBySecretHash.get(secretHash) ?? -1;
  const candBuf = Buffer.from(candidate, 'utf8');

  for (const offset of [0, -1, 1]) {
    const step = currentStep + offset;
    if (step < 0 || step <= lastAccepted) continue;
    const expected = computeTotpCode(secretBase32, step);
    if (!expected) return false;
    const expBuf = Buffer.from(expected, 'utf8');
    if (expBuf.length === candBuf.length && crypto.timingSafeEqual(candBuf, expBuf)) {
      lastTotpStepBySecretHash.set(secretHash, step);
      return true;
    }
  }
  return false;
};

const formatBase32Secret = (secret: string): string =>
  secret.replace(/(.{4})/g, '$1 ').trim();

const normalizeBase32Secret = (raw: string): string | null => {
  const clean = raw.replace(/[\s=-]+/g, '').toUpperCase();
  if (clean.length < 16 || !/^[A-Z2-7]+$/.test(clean)) return null;
  return clean;
};

const readAdminCreds = (): AdminCredentialFile | null => {
  ensureSecureStore();
  if (!fs.existsSync(ADMIN_FILE)) return null;
  try {
    const raw = fs.readFileSync(ADMIN_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AdminCredentialFile>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      salt: typeof parsed.salt === 'string' ? parsed.salt : '',
      hash: typeof parsed.hash === 'string' ? parsed.hash : '',
      claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : '',
      totpSecret:
        typeof parsed.totpSecret === 'string'
          ? normalizeBase32Secret(parsed.totpSecret) || undefined
          : undefined,
      totpEnabledAt:
        typeof parsed.totpEnabledAt === 'string' ? parsed.totpEnabledAt : undefined,
    };
  } catch {
    return null;
  }
};

const hasClaimedPin = (): boolean => {
  const saved = readAdminCreds();
  return Boolean(saved && saved.salt && saved.hash);
};

const getActiveTotpConfig = (): { secret: string; envManaged: boolean } | null => {
  const envSecret = normalizeBase32Secret(process.env.ADMIN_TOTP_SECRET || '');
  if (envSecret) {
    return { secret: envSecret, envManaged: true };
  }
  const saved = readAdminCreds();
  if (saved?.totpSecret) {
    return { secret: saved.totpSecret, envManaged: false };
  }
  return null;
};

const isPinOnlyAllowed = (): boolean => {
  const raw = (process.env.ADMIN_ALLOW_PIN_ONLY || 'true').trim().toLowerCase();
  return raw !== 'false' && raw !== '0' && raw !== 'no';
};

const parseCookies = (cookieHeader: string | undefined): Record<string, string> => {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
};

const hasValidOriginOrRequestedWith = (req: Request): boolean => {
  if (readHeaderStr(req, ['x-requested-with'])) return true;
  const origin = readHeaderStr(req, ['origin']);
  if (!origin) return false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const expectedHost = (
      readHeaderStr(req, ['x-forwarded-host']) ||
      readHeaderStr(req, ['host'])
    )
      .split(',')[0]
      .trim()
      .toLowerCase();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
};

const getTotpSecretFingerprint = (totpSecret: string): string =>
  crypto.createHash('sha256').update(totpSecret).digest('hex').slice(0, 16);

const createTrustedDeviceToken = (totpSecret: string): string => {
  const exp = Date.now() + TRUSTED_DEVICE_TTL_MS;
  const nonce = crypto.randomBytes(16).toString('hex');
  const fp = getTotpSecretFingerprint(totpSecret);
  const payload = `${nonce}.${exp}.${fp}`;
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`trusted-device:${payload}`)
    .digest('hex');
  return `${payload}.${sig}`;
};

const verifyTrustedDeviceCookie = (
  req: Request,
  activeTotpSecret: string | null
): boolean => {
  if (!activeTotpSecret) return false;
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[TRUSTED_DEVICE_COOKIE];
  if (!raw) return false;
  const parts = raw.split('.');
  if (parts.length !== 4) return false;
  const [nonce, expStr, fp, sigHex] = parts;
  if (!nonce || !expStr || !fp || !sigHex) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  if (fp !== getTotpSecretFingerprint(activeTotpSecret)) return false;
  const payload = `${nonce}.${expStr}.${fp}`;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`trusted-device:${payload}`)
    .digest('hex');
  const a = Buffer.from(sigHex, 'hex');
  const b = Buffer.from(expectedSig, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  return true;
};

const setTrustedDeviceCookie = (res: Response, totpSecret: string): void => {
  const token = createTrustedDeviceToken(totpSecret);
  const maxAgeSec = Math.floor(TRUSTED_DEVICE_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${TRUSTED_DEVICE_COOKIE}=${encodeURIComponent(token)}; Max-Age=${maxAgeSec}; Path=/api/admin; HttpOnly; Secure; SameSite=None; Partitioned`
  );
};

const clearTrustedDeviceCookie = (res: Response): void => {
  res.setHeader(
    'Set-Cookie',
    `${TRUSTED_DEVICE_COOKIE}=; Max-Age=0; Path=/api/admin; HttpOnly; Secure; SameSite=None; Partitioned`
  );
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
  if (!saved || !saved.salt || !saved.hash) return false;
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
    const isMissingRentalDocs =
      booking.kind === 'rental' && booking.documentationUploaded === false;
    const missingDocsNotePlain = isMissingRentalDocs
      ? `\nNOTA IMPORTANTE — DOCUMENTACIÓN PENDIENTE:\nHas completado la reserva sin subir todavía tu documentación (DNI por ambas caras y permiso de conducir vigente). Hasta que no subas tu documentación, no podrás disfrutar de la reserva en el día seleccionado (${booking.dateRangeLabel || 'fecha reservada'}), donde además deberás mostrar la documentación original para verificar tu identidad.\n`
      : '';
    const missingDocsNoticeHtml = isMissingRentalDocs
      ? `<div style="margin-top: 16px; padding: 14px 16px; background: #FEF2F2; border: 1px solid #FECACA; border-left: 4px solid #DC2626; border-radius: 8px; color: #7F1D1D; font-size: 13px; line-height: 1.55;">
           <strong>Nota importante — Documentación pendiente:</strong><br/>
           Has realizado tu reserva sin subir todavía tu documentación (DNI por ambas caras y permiso de conducir vigente). <strong>Hasta que no subas tu documentación, no podrás disfrutar de la reserva en el día seleccionado (${escapeHtml(booking.dateRangeLabel || 'fecha reservada')})</strong>, donde además deberás mostrar la <strong>documentación original</strong> para verificar tu identidad en la entrega de la motocicleta.
         </div>`
      : '';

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
          ${missingDocsNoticeHtml}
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
        text: `¡Gracias por tu reserva, ${booking.customerName}!\n\nReferencia: ${booking.id}${missingDocsNotePlain}\n${booking.summaryText}\n\nWhatsApp atención al cliente: 672 004 671`,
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
  app.set('trust proxy', true);
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/payment-config', (_req: Request, res: Response) => {
    const smtp = getSmtpConfig();
    const rawPaypalUrl = (process.env.PAYPAL_CHECKOUT_URL || '').trim();
    const safePaypalUrl = /^https?:\/\//i.test(rawPaypalUrl) ? rawPaypalUrl : '';
    const envBankIban = (process.env.BANK_IBAN || '').trim();
    res.json({
      bizumPhone: '653 227 491',
      whatsappPhone: '672 004 671',
      paypalUrl: safePaypalUrl,
      paypalAccount:
        (process.env.PAYPAL_ACCOUNT_LABEL || '').trim() || 'wrc41971@gmail.com',
      bankIban: envBankIban || 'ES18 1583 0001 1690 0981 9437',
      bankIbanIsSample: false,
      bankBeneficiary:
        (process.env.BANK_BENEFICIARY || '').trim() || 'Harley Experiences',
      smtpConfigured: smtp.configured,
    });
  });

  app.get('/api/admin/status', (req: Request, res: Response) => {
    const envManaged = Boolean((process.env.ADMIN_ACCESS_KEY || '').trim());
    const initialized = envManaged || hasClaimedPin();
    const totpConfig = getActiveTotpConfig();
    const deviceTrusted = Boolean(
      totpConfig && verifyTrustedDeviceCookie(req, totpConfig.secret)
    );
    res.json({
      initialized,
      envManaged,
      totpConfigured: Boolean(totpConfig),
      totpEnvManaged: Boolean(totpConfig?.envManaged),
      allowPinOnly: isPinOnlyAllowed(),
      deviceTrusted,
    });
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
    if (hasClaimedPin()) {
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
    const existing = readAdminCreds();
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(password, salt).toString('hex');
    atomicWriteJson(ADMIN_FILE, {
      salt,
      hash,
      claimedAt: new Date().toISOString(),
      totpSecret: existing?.totpSecret,
      totpEnabledAt: existing?.totpEnabledAt,
    });
    const clientIp = extractClientIp(req);
    const rawSid = cleanStr(req.body?.sessionId, 64).replace(/[^A-Za-z0-9_-]/g, '');
    registerOwnerIpInStore(clientIp, 'Tu equipo (Admin)', rawSid.length >= 6 ? rawSid : undefined);
    const token = createSessionToken();
    res.status(201).json({ token, authMethod: 'pin' });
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

    const mode = cleanStr(req.body?.mode, 16) === 'totp' ? 'totp' : 'pin';
    const allowPinOnly = isPinOnlyAllowed();
    const requiresTotp = mode === 'totp' || !allowPinOnly;
    let authMethod: 'pin' | 'totp' | 'totp-trusted-device' = 'pin';

    if (requiresTotp) {
      const totpConfig = getActiveTotpConfig();
      if (!totpConfig) {
        res.status(400).json({
          error:
            'El doble factor (QR móvil) aún no está configurado. Entra primero con tu código de 6 dígitos y actívalo en la pestaña Seguridad 2FA.',
        });
        return;
      }
      const totpCode = cleanStr(req.body?.totpCode, 12).replace(/\D/g, '');
      const hasValidTrustedDevice =
        verifyTrustedDeviceCookie(req, totpConfig.secret) &&
        hasValidOriginOrRequestedWith(req);

      if (!totpCode && hasValidTrustedDevice) {
        authMethod = 'totp-trusted-device';
      } else {
        if (!/^\d{6}$/.test(totpCode)) {
          res.status(400).json({
            error: 'Introduce el código temporal de 6 dígitos que muestra tu móvil.',
          });
          return;
        }
        if (!verifyTotpCode(totpConfig.secret, totpCode)) {
          res.status(401).json({
            error:
              'Código temporal de la app autenticadora incorrecto o caducado. Espera al siguiente código e inténtalo de nuevo.',
          });
          return;
        }
        authMethod = 'totp';
        if (req.body?.rememberDevice !== false) {
          setTrustedDeviceCookie(res, totpConfig.secret);
        }
      }
    }

    const clientIp = extractClientIp(req);
    const rawSid = cleanStr(req.body?.sessionId, 64).replace(/[^A-Za-z0-9_-]/g, '');
    registerOwnerIpInStore(clientIp, 'Tu equipo (Admin)', rawSid.length >= 6 ? rawSid : undefined);
    const token = createSessionToken();
    res.json({ token, authMethod });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      activeTokens.delete(token);
      pendingTotpSetups.delete(token);
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/2fa/status', requireAdminAuth, (req: Request, res: Response) => {
    const totpConfig = getActiveTotpConfig();
    const saved = readAdminCreds();
    const deviceTrusted = Boolean(
      totpConfig && verifyTrustedDeviceCookie(req, totpConfig.secret)
    );
    res.json({
      totpConfigured: Boolean(totpConfig),
      totpEnvManaged: Boolean(totpConfig?.envManaged),
      totpEnabledAt: totpConfig?.envManaged ? null : saved?.totpEnabledAt || null,
      allowPinOnly: isPinOnlyAllowed(),
      deviceTrusted,
    });
  });

  app.post('/api/admin/2fa/forget-device', requireAdminAuth, (req: Request, res: Response) => {
    if (!hasValidOriginOrRequestedWith(req)) {
      res.status(403).json({ error: 'Solicitud no autorizada.' });
      return;
    }
    clearTrustedDeviceCookie(res);
    res.json({ ok: true, deviceTrusted: false });
  });

  app.post('/api/admin/2fa/setup', requireAdminAuth, async (req: Request, res: Response) => {
    const totpConfig = getActiveTotpConfig();
    if (totpConfig?.envManaged) {
      res.status(409).json({
        error:
          'El doble factor ya está gestionado desde la variable ADMIN_TOTP_SECRET en tu servidor (Render). Para cambiarlo, actualízala o elimínala allí.',
      });
      return;
    }

    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const now = Date.now();
    for (const [k, v] of pendingTotpSetups.entries()) {
      if (v.expiresAt < now) pendingTotpSetups.delete(k);
    }
    const secret = generateTotpSecret();
    pendingTotpSetups.set(token, {
      secret,
      expiresAt: now + 15 * 60 * 1000,
    });

    const issuer = 'Harley Experiences';
    const label = `${issuer}:Admin`;
    const otpauthUri =
      `otpauth://totp/${encodeURIComponent(label)}` +
      `?secret=${encodeURIComponent(secret)}` +
      `&issuer=${encodeURIComponent(issuer)}` +
      `&algorithm=SHA1&digits=6&period=30`;

    try {
      const qrDataUrl = await QRCode.toDataURL(otpauthUri, {
        width: 240,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#141413',
          light: '#FFFFFF',
        },
      });
      res.json({
        qrDataUrl,
        manualSecret: secret,
        manualSecretFormatted: formatBase32Secret(secret),
      });
    } catch {
      res.status(500).json({ error: 'No se pudo generar el código QR en el servidor.' });
    }
  });

  app.post('/api/admin/2fa/enable', requireAdminAuth, (req: Request, res: Response) => {
    if (!checkAuthRateLimit(req)) {
      res.status(429).json({
        error: 'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.',
      });
      return;
    }
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const pending = pendingTotpSetups.get(token);
    if (!pending || pending.expiresAt < Date.now()) {
      pendingTotpSetups.delete(token);
      res.status(400).json({
        error: 'El código QR ha caducado. Genera uno nuevo para completar la vinculación.',
      });
      return;
    }

    const totpCode = cleanStr(req.body?.totpCode, 12).replace(/\D/g, '');
    if (!/^\d{6}$/.test(totpCode)) {
      res.status(400).json({
        error: 'Introduce el código temporal de 6 dígitos que muestra tu app autenticadora.',
      });
      return;
    }

    if (!verifyTotpCode(pending.secret, totpCode)) {
      res.status(401).json({
        error:
          'El código no coincide. Comprueba la hora del móvil e introduce el código actual de 6 dígitos.',
      });
      return;
    }

    const existing = readAdminCreds();
    const enabledAt = new Date().toISOString();
    atomicWriteJson(ADMIN_FILE, {
      salt: existing?.salt || '',
      hash: existing?.hash || '',
      claimedAt: existing?.claimedAt || enabledAt,
      totpSecret: pending.secret,
      totpEnabledAt: enabledAt,
    });
    pendingTotpSetups.delete(token);
    if (req.body?.rememberDevice !== false) {
      setTrustedDeviceCookie(res, pending.secret);
    }

    res.json({
      ok: true,
      totpConfigured: true,
      totpEnabledAt: enabledAt,
      envSecretValue: pending.secret,
      deviceTrusted: req.body?.rememberDevice !== false,
    });
  });

  app.post('/api/admin/2fa/disable', requireAdminAuth, (req: Request, res: Response) => {
    if (!checkAuthRateLimit(req)) {
      res.status(429).json({
        error: 'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.',
      });
      return;
    }
    const totpConfig = getActiveTotpConfig();
    if (totpConfig?.envManaged) {
      res.status(409).json({
        error:
          'El 2FA está fijado por la variable ADMIN_TOTP_SECRET en tu servidor (Render). Elimínala en Render para desactivarlo.',
      });
      return;
    }
    const password = cleanStr(req.body?.password, 128);
    if (!password || !verifyPasscode(password)) {
      res.status(401).json({
        error: 'Código de acceso (PIN) incorrecto. No se ha desactivado el 2FA.',
      });
      return;
    }

    const existing = readAdminCreds();
    if (existing) {
      atomicWriteJson(ADMIN_FILE, {
        salt: existing.salt,
        hash: existing.hash,
        claimedAt: existing.claimedAt,
      });
    }
    clearTrustedDeviceCookie(res);
    res.json({ ok: true, totpConfigured: false });
  });

  // Public availability endpoint: ONLY returns ISO date strings (never private admin notes)
  app.get('/api/availability/blocked-dates', (_req: Request, res: Response) => {
    const todayIso = getTodayIsoUtc();
    const dates = readBlockedDates()
      .map((entry) => entry.date)
      .filter((d) => d >= todayIso);
    res.json({ dates });
  });

  // Admin endpoints for managing private-use / unavailable dates
  app.get('/api/admin/blocked-dates', requireAdminAuth, (_req: Request, res: Response) => {
    const entries = readBlockedDates();
    res.json({ entries, dates: entries.map((e) => e.date) });
  });

  app.post('/api/admin/blocked-dates', requireAdminAuth, (req: Request, res: Response) => {
    const body = req.body as { dates?: unknown; blocked?: unknown; note?: unknown } | undefined;
    if (!body || !Array.isArray(body.dates) || body.dates.length === 0) {
      res.status(400).json({ error: 'Indica al menos una fecha válida.' });
      return;
    }
    if (body.dates.length > 366) {
      res.status(400).json({ error: 'No puedes actualizar más de 366 días en una sola operación.' });
      return;
    }
    const validDates = Array.from(
      new Set(body.dates.filter((d): d is string => isValidIsoDate(d)))
    );
    if (validDates.length === 0) {
      res.status(400).json({ error: 'Formato de fecha no válido (usa AAAA-MM-DD).' });
      return;
    }

    const shouldBlock = Boolean(body.blocked);
    const cleanedNote = cleanStr(body.note, 120);
    const nowIso = new Date().toISOString();
    const current = readBlockedDates();
    const byDate = new Map<string, BlockedDateEntry>(current.map((e) => [e.date, e]));

    for (const iso of validDates) {
      if (shouldBlock) {
        byDate.set(iso, {
          date: iso,
          note: cleanedNote || undefined,
          updatedAt: nowIso,
        });
      } else {
        byDate.delete(iso);
      }
    }

    const nextEntries = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
    atomicWriteJson(BLOCKED_DATES_FILE, nextEntries);
    res.json({ ok: true, entries: nextEntries, dates: nextEntries.map((e) => e.date) });
  });

  app.delete('/api/admin/blocked-dates/past', requireAdminAuth, (_req: Request, res: Response) => {
    const todayIso = getTodayIsoUtc();
    const nextEntries = readBlockedDates().filter((e) => e.date >= todayIso);
    atomicWriteJson(BLOCKED_DATES_FILE, nextEntries);
    res.json({ ok: true, entries: nextEntries, dates: nextEntries.map((e) => e.date) });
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
    const documentationUploaded =
      typeof body.documentationUploaded === 'boolean'
        ? body.documentationUploaded
        : undefined;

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
      documentationUploaded,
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

  app.get('/api/admin/contracts', requireAdminAuth, (_req: Request, res: Response) => {
    const contracts = readContracts().map(toPublicContractDto);
    res.json({ contracts });
  });

  app.get('/api/admin/contracts/:id/pdf', requireAdminAuth, (req: Request, res: Response) => {
    const id = cleanStr(req.params.id, 40).replace(/[^A-Za-z0-9_-]/g, '');
    if (!id) {
      res.status(400).json({ error: 'Identificador de contrato no válido.' });
      return;
    }
    const contract = readContracts().find((c) => c.id === id);
    if (!contract || !contract.hasPdf || !contract.storedPdfFile) {
      res.status(404).json({ error: 'PDF de contrato no encontrado.' });
      return;
    }
    const safeBase = path.basename(contract.storedPdfFile);
    const pdfPath = path.resolve(CONTRACTS_DIR, safeBase);
    if (!pdfPath.startsWith(CONTRACTS_DIR + path.sep) || !fs.existsSync(pdfPath)) {
      res.status(404).json({ error: 'Archivo PDF no disponible en almacenamiento seguro.' });
      return;
    }
    const download = req.query.download === '1';
    const safeOutName =
      contract.pdfFileName.replace(/[^A-Za-z0-9_.-]/g, '_') || `${contract.id}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${download ? 'attachment' : 'inline'}; filename="${safeOutName}"`
    );
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(pdfPath);
  });

  app.post('/api/admin/contracts', requireAdminAuth, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Datos de contrato no válidos.' });
      return;
    }

    const clientName = cleanStr(body.clientName, 120);
    if (!clientName) {
      res.status(400).json({ error: 'El nombre del cliente es obligatorio.' });
      return;
    }

    const id = `CTR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const idDocument = cleanStr(body.idDocument, 40) || 'No indicado';
    const driverLicense = cleanStr(body.driverLicense, 40) || 'No indicado';
    const birthDate = cleanStr(body.birthDate, 32);
    const address = cleanStr(body.address, 200);
    const phone = cleanStr(body.phone, 40) || 'No indicado';
    const email = cleanStr(body.email, 160);
    const vehicleName =
      cleanStr(body.vehicleName, 120) || 'Harley-Davidson Sportster 883 Iron';
    const licensePlate = cleanStr(body.licensePlate, 30) || '7357 GRV';
    const insuranceCompany = cleanStr(body.insuranceCompany, 60) || 'Allianz';
    const insurancePolicy = cleanStr(body.insurancePolicy, 60) || '55116793';
    const pickupLocation = cleanStr(body.pickupLocation, 100) || 'Ibi (Alicante)';
    const rentalDatesLabel = cleanStr(body.rentalDatesLabel, 120);
    const notes = cleanStr(body.notes, 1000);

    let hasPdf = false;
    let storedPdfFile = '';
    let pdfFileName = '';
    let pdfSizeBytes = 0;

    const rawPdfData = typeof body.pdfBase64 === 'string' ? body.pdfBase64.trim() : '';
    if (rawPdfData) {
      const stripped = rawPdfData.replace(/^data:application\/pdf(?:;[^,]*)?;base64,/i, '');
      if (!/^[A-Za-z0-9+/=\s]+$/.test(stripped)) {
        res.status(400).json({ error: 'El archivo PDF adjunto no es válido.' });
        return;
      }
      const pdfBuf = Buffer.from(stripped, 'base64');
      if (pdfBuf.length < 16 || pdfBuf.length > 10 * 1024 * 1024) {
        res.status(400).json({
          error: 'El archivo PDF debe tener un tamaño válido de hasta 10 MB.',
        });
        return;
      }
      if (pdfBuf.subarray(0, 5).toString('ascii') !== '%PDF-') {
        res.status(400).json({
          error: 'Solo se admiten archivos PDF auténticos (.pdf).',
        });
        return;
      }

      const rawName = cleanStr(body.pdfFileName, 120) || `${id}.pdf`;
      const sanitizedName = rawName.replace(/[^A-Za-z0-9_.-]/g, '_');
      pdfFileName = sanitizedName.toLowerCase().endsWith('.pdf')
        ? sanitizedName
        : `${sanitizedName}.pdf`;
      storedPdfFile = `${id}.pdf`;
      const targetPdfPath = path.resolve(CONTRACTS_DIR, storedPdfFile);
      assertInsideStore(targetPdfPath);
      fs.writeFileSync(targetPdfPath, pdfBuf, { mode: 0o600 });
      hasPdf = true;
      pdfSizeBytes = pdfBuf.length;
    }

    const record: StoredClientContract = {
      id,
      createdAt: new Date().toISOString(),
      clientName,
      idDocument,
      driverLicense,
      birthDate: birthDate || undefined,
      address: address || undefined,
      phone,
      email: email || undefined,
      vehicleName,
      licensePlate,
      insuranceCompany,
      insurancePolicy,
      pickupLocation,
      rentalDatesLabel: rentalDatesLabel || undefined,
      notes: notes || undefined,
      pdfFileName: pdfFileName || 'Sin archivo PDF',
      storedPdfFile,
      pdfSizeBytes,
      hasPdf,
    };

    const current = readContracts();
    current.unshift(record);
    atomicWriteJson(CONTRACTS_FILE, current);

    res.status(201).json({ contract: toPublicContractDto(record) });
  });

  app.delete('/api/admin/contracts/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = cleanStr(req.params.id, 40).replace(/[^A-Za-z0-9_-]/g, '');
    const current = readContracts();
    const target = current.find((c) => c.id === id);
    if (!target) {
      res.status(404).json({ error: 'Contrato no encontrado.' });
      return;
    }
    const next = current.filter((c) => c.id !== id);
    atomicWriteJson(CONTRACTS_FILE, next);

    if (target.storedPdfFile) {
      const pdfPath = path.resolve(CONTRACTS_DIR, path.basename(target.storedPdfFile));
      if (pdfPath.startsWith(CONTRACTS_DIR + path.sep) && fs.existsSync(pdfPath)) {
        try {
          fs.unlinkSync(pdfPath);
        } catch {
          // Non-fatal cleanup error
        }
      }
    }

    res.json({ ok: true });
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

  app.post('/api/analytics/visit', async (req: Request, res: Response) => {
    if (!checkAnalyticsRateLimit(req)) {
      res.status(429).json({ ok: false });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Datos inválidos' });
      return;
    }

    const sessionId = cleanStr(body.sessionId, 64).replace(/[^A-Za-z0-9_-]/g, '');
    if (!sessionId || sessionId.length < 6) {
      res.status(400).json({ error: 'Sesión no válida' });
      return;
    }

    const deviceRaw = cleanStr(body.deviceType, 20);
    const deviceType: AnalyticsDeviceType =
      deviceRaw === 'mobile' || deviceRaw === 'tablet' ? deviceRaw : 'desktop';
    const viewportW = Math.max(240, Math.min(4096, Math.round(Number(body.viewportW) || 1280)));
    const viewportH = Math.max(320, Math.min(4096, Math.round(Number(body.viewportH) || 720)));
    const timezone = cleanStr(body.timezone, 64);
    const locale = cleanStr(body.locale, 32);
    const referrer = cleanStr(body.referrer, 240);
    const utmSource = cleanStr(body.utmSource, 60);
    const entryPath = cleanStr(body.entryPath, 120) || '/';

    const clientIp = extractClientIp(req);
    const initialStore = readAnalytics();
    const existing = initialStore.visits.find((v) => v.sessionId === sessionId);
    const needsUpgrade = Boolean(
      existing &&
        (!existing.ipHash ||
          existing.ipHash === 'legacy' ||
          existing.ipMasked === 'Sin IP' ||
          existing.lat === undefined)
    );
    if (existing && !needsUpgrade) {
      res.status(200).json({ ok: true, id: existing.id, existing: true });
      return;
    }

    const geo = await resolveVisitorGeoAsync(req, clientIp, timezone, locale);
    const store = readAnalytics();
    const ipSalt = store.ipSalt || crypto.randomBytes(16).toString('hex');
    const ipHash = hashIp(clientIp, ipSalt);
    const ipMasked = maskIp(clientIp);
    const isOwner = Boolean(
      existing?.isOwner || store.ownerIps.some((o) => o.ipHash === ipHash)
    );

    if (existing) {
      const upgradedVisits = store.visits.map((v) =>
        v.sessionId === sessionId
          ? {
              ...v,
              countryCode: geo.countryCode,
              countryName: geo.countryName,
              region: geo.region,
              city: geo.city,
              lat: geo.lat,
              lon: geo.lon,
              ipHash,
              ipMasked,
              isOwner,
              isLocalPreview: geo.isLocalPreview,
            }
          : v
      );
      const upgradedClicks = isOwner
        ? store.clicks.map((c) => (c.sessionId === sessionId ? { ...c, isOwner: true } : c))
        : store.clicks;
      atomicWriteJson(ANALYTICS_FILE, {
        ipSalt,
        ownerIps: store.ownerIps,
        visits: upgradedVisits,
        clicks: upgradedClicks,
      });
      res.status(200).json({ ok: true, id: existing.id, upgraded: true });
      return;
    }

    const visit: StoredVisit = {
      id: `VIS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      sessionId,
      visitedAt: new Date().toISOString(),
      countryCode: geo.countryCode,
      countryName: geo.countryName,
      region: geo.region,
      city: geo.city,
      lat: geo.lat,
      lon: geo.lon,
      ipHash,
      ipMasked,
      isOwner,
      isLocalPreview: geo.isLocalPreview,
      deviceType,
      viewportW,
      viewportH,
      source: normalizeSource(referrer, utmSource),
      entryPath,
      maxScrollPct: 0,
      durationSec: 0,
      clicksCount: 0,
    };

    const nextVisits = [visit, ...store.visits].slice(0, 1500);
    atomicWriteJson(ANALYTICS_FILE, {
      ipSalt,
      ownerIps: store.ownerIps,
      visits: nextVisits,
      clicks: store.clicks,
    });

    res.status(201).json({ ok: true, id: visit.id });
  });

  app.post('/api/analytics/click', (req: Request, res: Response) => {
    if (!checkAnalyticsRateLimit(req)) {
      res.status(429).json({ ok: false });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Datos inválidos' });
      return;
    }

    const sessionId = cleanStr(body.sessionId, 64).replace(/[^A-Za-z0-9_-]/g, '');
    if (!sessionId || sessionId.length < 6) {
      res.status(400).json({ error: 'Sesión no válida' });
      return;
    }

    const xPctRaw = Number(body.xPct);
    const yPctRaw = Number(body.yPct);
    if (!Number.isFinite(xPctRaw) || !Number.isFinite(yPctRaw)) {
      res.status(400).json({ error: 'Coordenadas no válidas' });
      return;
    }

    const xPct = Math.round(Math.max(0, Math.min(100, xPctRaw)) * 100) / 100;
    const yPct = Math.round(Math.max(0, Math.min(100, yPctRaw)) * 100) / 100;
    const sectionId = cleanStr(body.sectionId, 40) || 'hero';
    const elementLabel = cleanStr(body.elementLabel, 80) || 'Zona de página';
    const deviceRaw = cleanStr(body.deviceType, 20);
    const deviceType: AnalyticsDeviceType =
      deviceRaw === 'mobile' || deviceRaw === 'tablet' ? deviceRaw : 'desktop';

    const store = readAnalytics();
    const ipSalt = store.ipSalt || crypto.randomBytes(16).toString('hex');
    const clientIp = extractClientIp(req);
    const ipHash = hashIp(clientIp, ipSalt);
    const matchingVisit = store.visits.find((v) => v.sessionId === sessionId);
    const isOwner = Boolean(
      matchingVisit?.isOwner || store.ownerIps.some((o) => o.ipHash === ipHash)
    );

    const click: StoredHeatmapClick = {
      id: `CLK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      sessionId,
      clickedAt: new Date().toISOString(),
      xPct,
      yPct,
      sectionId,
      elementLabel,
      deviceType,
      isOwner,
    };

    const nextClicks = [click, ...store.clicks].slice(0, 4500);
    const nextVisits = store.visits.map((v) =>
      v.sessionId === sessionId ? { ...v, clicksCount: (v.clicksCount || 0) + 1 } : v
    );

    atomicWriteJson(ANALYTICS_FILE, {
      ipSalt,
      ownerIps: store.ownerIps,
      visits: nextVisits,
      clicks: nextClicks,
    });

    res.status(201).json({ ok: true });
  });

  app.post(
    '/api/analytics/engagement',
    express.text({ type: 'text/plain', limit: '4kb' }),
    (req: Request, res: Response) => {
      if (!checkAnalyticsRateLimit(req)) {
        res.status(429).json({ ok: false });
        return;
      }

      let payload: Record<string, unknown> | undefined;
      if (typeof req.body === 'string') {
        try {
          payload = JSON.parse(req.body) as Record<string, unknown>;
        } catch {
          payload = undefined;
        }
      } else if (req.body && typeof req.body === 'object') {
        payload = req.body as Record<string, unknown>;
      }

      if (!payload) {
        res.status(400).json({ ok: false });
        return;
      }

      const sessionId = cleanStr(payload.sessionId, 64).replace(/[^A-Za-z0-9_-]/g, '');
      if (!sessionId || sessionId.length < 6) {
        res.status(400).json({ ok: false });
        return;
      }

      const maxScrollPct = Math.round(
        Math.max(0, Math.min(100, Number(payload.maxScrollPct) || 0))
      );
      const durationSec = Math.round(
        Math.max(0, Math.min(3600, Number(payload.durationSec) || 0))
      );

      const store = readAnalytics();
      let changed = false;
      const nextVisits = store.visits.map((v) => {
        if (v.sessionId !== sessionId) return v;
        changed = true;
        return {
          ...v,
          maxScrollPct: Math.max(v.maxScrollPct || 0, maxScrollPct),
          durationSec: Math.max(v.durationSec || 0, durationSec),
        };
      });

      if (changed) {
        atomicWriteJson(ANALYTICS_FILE, {
          ipSalt: store.ipSalt,
          ownerIps: store.ownerIps,
          visits: nextVisits,
          clicks: store.clicks,
        });
      }
      res.status(200).json({ ok: true });
    }
  );

  app.post('/api/analytics/owner-ip', requireAdminAuth, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Datos inválidos' });
      return;
    }
    const action = cleanStr(body.action, 20) === 'remove' ? 'remove' : 'add';
    const useCurrent = Boolean(body.useCurrent);
    const label = cleanStr(body.label, 40) || 'Tu equipo';

    const store = readAnalytics();
    const ipSalt = store.ipSalt || crypto.randomBytes(16).toString('hex');
    const clientIp = extractClientIp(req);
    const currentHash = hashIp(clientIp, ipSalt);
    const targetHash = useCurrent
      ? currentHash
      : cleanStr(body.ipHash, 64).replace(/[^A-Za-z0-9]/g, '');
    const targetMasked = useCurrent
      ? maskIp(clientIp)
      : cleanStr(body.ipMasked, 64) || 'Equipo marcado';

    if (!targetHash) {
      res.status(400).json({ error: 'Identificador de IP no válido.' });
      return;
    }

    let nextOwnerIps: StoredOwnerIp[];
    if (action === 'remove') {
      nextOwnerIps = store.ownerIps.filter((o) => o.ipHash !== targetHash);
    } else {
      const exists = store.ownerIps.some((o) => o.ipHash === targetHash);
      nextOwnerIps = exists
        ? store.ownerIps.map((o) => (o.ipHash === targetHash ? { ...o, label } : o))
        : [
            {
              ipHash: targetHash,
              ipMasked: targetMasked,
              label,
              addedAt: new Date().toISOString(),
            },
            ...store.ownerIps,
          ].slice(0, 30);
    }

    const ownerHashSet = new Set(nextOwnerIps.map((o) => o.ipHash));
    const nextVisits = store.visits.map((v) => ({
      ...v,
      isOwner: ownerHashSet.has(v.ipHash),
    }));
    const ownerSessionSet = new Set(nextVisits.filter((v) => v.isOwner).map((v) => v.sessionId));
    const nextClicks = store.clicks.map((c) => ({
      ...c,
      isOwner: ownerSessionSet.has(c.sessionId),
    }));

    atomicWriteJson(ANALYTICS_FILE, {
      ipSalt,
      ownerIps: nextOwnerIps,
      visits: nextVisits,
      clicks: nextClicks,
    });

    res.json({ ok: true, ownerIps: nextOwnerIps });
  });

  app.get('/api/analytics/summary', requireAdminAuth, (req: Request, res: Response) => {
    const store = readAnalytics();
    const ipSalt = store.ipSalt || crypto.randomBytes(16).toString('hex');
    const clientIp = extractClientIp(req);
    const currentIpHash = hashIp(clientIp, ipSalt);
    const currentIpMasked = maskIp(clientIp);
    const currentIpIsOwner = store.ownerIps.some((o) => o.ipHash === currentIpHash);

    const audienceRaw = cleanStr(req.query.audience, 20);
    const audienceFilter: 'clients' | 'all' | 'owner' =
      audienceRaw === 'all' || audienceRaw === 'owner' ? audienceRaw : 'clients';

    const allVisits = store.visits;
    const allClicks = store.clicks;
    const totalAllVisits = allVisits.length;
    const totalOwnerVisits = allVisits.filter((v) => v.isOwner).length;
    const totalClientVisits = totalAllVisits - totalOwnerVisits;

    const visits =
      audienceFilter === 'clients'
        ? allVisits.filter((v) => !v.isOwner)
        : audienceFilter === 'owner'
          ? allVisits.filter((v) => v.isOwner)
          : allVisits;

    const clicks =
      audienceFilter === 'clients'
        ? allClicks.filter((c) => !c.isOwner)
        : audienceFilter === 'owner'
          ? allClicks.filter((c) => c.isOwner)
          : allClicks;

    const now = new Date();
    const todayPrefix = now.toISOString().slice(0, 10);
    const sevenDaysAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;

    const totalVisits = visits.length;
    const todayVisits = visits.filter((v) => v.visitedAt.startsWith(todayPrefix)).length;
    const last7DaysVisits = visits.filter(
      (v) => new Date(v.visitedAt).getTime() >= sevenDaysAgoMs
    ).length;

    const avgDurationSec =
      totalVisits > 0
        ? Math.round(visits.reduce((s, v) => s + (v.durationSec || 0), 0) / totalVisits)
        : 0;
    const avgScrollPct =
      totalVisits > 0
        ? Math.round(visits.reduce((s, v) => s + (v.maxScrollPct || 0), 0) / totalVisits)
        : 0;

    const deviceMap = new Map<AnalyticsDeviceType, number>([
      ['mobile', 0],
      ['desktop', 0],
      ['tablet', 0],
    ]);
    const sourceMap = new Map<string, number>();
    const geoMap = new Map<
      string,
      {
        countryCode: string;
        countryName: string;
        region: string;
        city: string;
        lat?: number;
        lon?: number;
        count: number;
        clientCount: number;
        ownerCount: number;
      }
    >();

    for (const v of visits) {
      deviceMap.set(v.deviceType, (deviceMap.get(v.deviceType) || 0) + 1);
      sourceMap.set(v.source, (sourceMap.get(v.source) || 0) + 1);
      const geoKey = `${v.countryCode}|${v.region}|${v.city}`;
      const prev = geoMap.get(geoKey);
      if (prev) {
        prev.count += 1;
        if (v.isOwner) prev.ownerCount += 1;
        else prev.clientCount += 1;
        if (prev.lat === undefined && typeof v.lat === 'number') prev.lat = v.lat;
        if (prev.lon === undefined && typeof v.lon === 'number') prev.lon = v.lon;
      } else {
        geoMap.set(geoKey, {
          countryCode: v.countryCode,
          countryName: v.countryName,
          region: v.region,
          city: v.city,
          lat: v.lat,
          lon: v.lon,
          count: 1,
          clientCount: v.isOwner ? 0 : 1,
          ownerCount: v.isOwner ? 1 : 0,
        });
      }
    }

    const deviceLabels: Record<AnalyticsDeviceType, string> = {
      mobile: 'Móvil',
      desktop: 'Ordenador',
      tablet: 'Tablet',
    };

    const deviceBreakdown = Array.from(deviceMap.entries())
      .map(([deviceType, count]) => ({
        deviceType,
        label: deviceLabels[deviceType],
        count,
        pct: totalVisits > 0 ? Math.round((count / totalVisits) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const sourceBreakdown = Array.from(sourceMap.entries())
      .map(([source, count]) => ({
        source,
        count,
        pct: totalVisits > 0 ? Math.round((count / totalVisits) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const geoBreakdown = Array.from(geoMap.values())
      .map((item) => ({
        ...item,
        pct: totalVisits > 0 ? Math.round((item.count / totalVisits) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const dailySeries: Array<{ date: string; label: string; visits: number; clicks: number }> = [];
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const iso = d.toISOString().slice(0, 10);
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
        2,
        '0'
      )}`;
      dailySeries.push({
        date: iso,
        label,
        visits: visits.filter((v) => v.visitedAt.startsWith(iso)).length,
        clicks: clicks.filter((c) => c.clickedAt.startsWith(iso)).length,
      });
    }

    const totalClicks = clicks.length;
    const sectionMap = new Map<string, number>();
    const elementMap = new Map<string, { label: string; sectionId: string; clicks: number }>();

    for (const c of clicks) {
      sectionMap.set(c.sectionId, (sectionMap.get(c.sectionId) || 0) + 1);
      const elKey = `${c.sectionId}|${c.elementLabel}`;
      const existingEl = elementMap.get(elKey);
      if (existingEl) {
        existingEl.clicks += 1;
      } else {
        elementMap.set(elKey, {
          label: c.elementLabel,
          sectionId: c.sectionId,
          clicks: 1,
        });
      }
    }

    const sectionBreakdown = Array.from(sectionMap.entries())
      .map(([sectionId, count]) => ({
        sectionId,
        label: SECTION_LABELS_ES[sectionId] || sectionId,
        clicks: count,
        pct: totalClicks > 0 ? Math.round((count / totalClicks) * 100) : 0,
      }))
      .sort((a, b) => b.clicks - a.clicks);

    const topElements = Array.from(elementMap.values())
      .map((item) => ({
        ...item,
        pct: totalClicks > 0 ? Math.round((item.clicks / totalClicks) * 100) : 0,
      }))
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, 14);

    const scrollThresholds = [
      { label: 'Portada (20%)', threshold: 20 },
      { label: 'Motos y Reseñas (45%)', threshold: 45 },
      { label: 'Escapadas y Hoteles (70%)', threshold: 70 },
      { label: 'Eventos y Pie (90%+)', threshold: 90 },
    ];
    const scrollFunnel = scrollThresholds.map((step) => {
      const count = visits.filter((v) => (v.maxScrollPct || 0) >= step.threshold).length;
      return {
        label: step.label,
        threshold: step.threshold,
        count,
        pct: totalVisits > 0 ? Math.round((count / totalVisits) * 100) : 0,
      };
    });

    res.json({
      audienceFilter,
      totalVisits,
      totalAllVisits,
      totalClientVisits,
      totalOwnerVisits,
      todayVisits,
      last7DaysVisits,
      totalClicks,
      avgDurationSec,
      avgScrollPct,
      currentIpMasked,
      currentIpHash,
      currentIpIsOwner,
      ownerIps: store.ownerIps,
      deviceBreakdown,
      sourceBreakdown,
      geoBreakdown,
      dailySeries,
      sectionBreakdown,
      topElements,
      scrollFunnel,
      recentVisits: visits.slice(0, 30),
      heatmapPoints: clicks.slice(0, 1500),
    });
  });

  app.delete('/api/analytics', requireAdminAuth, (_req: Request, res: Response) => {
    const store = readAnalytics();
    atomicWriteJson(ANALYTICS_FILE, {
      ipSalt: store.ipSalt || crypto.randomBytes(16).toString('hex'),
      ownerIps: store.ownerIps,
      visits: [],
      clicks: [],
    });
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
