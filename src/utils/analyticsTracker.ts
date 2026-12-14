import { useEffect, useRef } from 'react';
import { AnalyticsDeviceType } from '../types';

const SESSION_KEY = 'hx_analytics_sid_v1';

const getDeviceType = (): AnalyticsDeviceType => {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 768) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
};

export const getCurrentAnalyticsSessionId = (): string => {
  if (typeof window === 'undefined') return 'hx_ssr_session';
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated = `hx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_KEY, generated);
    return generated;
  } catch {
    return `hx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
};

const getOrCreateSessionId = getCurrentAnalyticsSessionId;

const resolveSectionId = (el: HTMLElement | null): string => {
  if (!el) return 'hero';
  if (el.closest('a[href*="wa.me"]')) return 'whatsapp';
  if (el.closest('[data-guided-wizard="true"]')) return 'reserva-guiada';
  if (el.closest('[role="dialog"]')) return 'modal-reserva';
  if (el.closest('header')) return 'header';
  if (el.closest('footer')) return 'footer';
  if (el.closest('#harley-883-iron')) return 'harley-883-iron';
  if (el.closest('#escapadas')) return 'escapadas';
  if (el.closest('#eventos')) return 'eventos';
  if (el.closest('[aria-labelledby="colaboradores-heading"]')) return 'colaboradores';
  return 'hero';
};

const resolveElementLabel = (el: HTMLElement | null, sectionId: string): string => {
  if (!el) return 'Zona de página';
  const interactive = el.closest(
    'button, a, [role="button"], [role="tab"], select, label'
  ) as HTMLElement | null;
  const target = interactive || el;

  const explicit = target.getAttribute('data-track-label') || target.getAttribute('aria-label');
  if (explicit && explicit.trim()) {
    return explicit.trim().replace(/\s+/g, ' ').slice(0, 75);
  }

  const text = (target.innerText || target.textContent || '').trim().replace(/\s+/g, ' ');
  if (text && text.length > 0 && text.length <= 75) {
    return text;
  }
  if (text.length > 75) {
    return `${text.slice(0, 72)}...`;
  }

  const fallbacks: Record<string, string> = {
    header: 'Barra superior',
    hero: 'Portada principal',
    'harley-883-iron': 'Sección Motocicletas',
    escapadas: 'Sección Escapadas y Hoteles',
    eventos: 'Sección Eventos y Sesiones',
    colaboradores: 'Colaboradores Oficiales',
    footer: 'Pie de página',
    'modal-reserva': 'Modal de Reserva',
    'reserva-guiada': 'Reserva Guiada',
    whatsapp: 'Botón WhatsApp',
  };
  return fallbacks[sectionId] || 'Interacción en página';
};

export function useSiteAnalytics(options?: { pauseClickCapture?: boolean }): void {
  const pauseClickCapture = Boolean(options?.pauseClickCapture);
  const pauseRef = useRef(pauseClickCapture);
  pauseRef.current = pauseClickCapture;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const sessionId = getOrCreateSessionId();
    const startedAt = Date.now();
    let maxScrollPct = 0;
    let lastSentScroll = -1;
    let lastSentDuration = -1;

    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get('utm_source') || '';
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const locale = navigator.language || 'es-ES';

    fetch('/api/analytics/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        deviceType: getDeviceType(),
        viewportW: window.innerWidth,
        viewportH: window.innerHeight,
        timezone: tz,
        locale,
        referrer: document.referrer || '',
        utmSource,
        entryPath: window.location.pathname || '/',
      }),
    }).catch(() => {
      // Non-blocking analytics
    });

    const computeScrollPct = (): number => {
      const doc = document.documentElement;
      const totalH = Math.max(doc.scrollHeight, document.body.scrollHeight, window.innerHeight);
      if (totalH <= window.innerHeight) return 100;
      const reached = window.scrollY + window.innerHeight;
      return Math.min(100, Math.max(0, Math.round((reached / totalH) * 100)));
    };

    maxScrollPct = computeScrollPct();

    const sendEngagement = (useBeacon: boolean) => {
      const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      if (maxScrollPct === lastSentScroll && Math.abs(durationSec - lastSentDuration) < 8) {
        return;
      }
      lastSentScroll = maxScrollPct;
      lastSentDuration = durationSec;

      const bodyStr = JSON.stringify({
        sessionId,
        maxScrollPct,
        durationSec,
      });

      if (useBeacon && typeof navigator.sendBeacon === 'function') {
        try {
          navigator.sendBeacon('/api/analytics/engagement', bodyStr);
          return;
        } catch {
          // Fallback to fetch
        }
      }

      fetch('/api/analytics/engagement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: bodyStr,
      }).catch(() => {
        // Non-blocking
      });
    };

    const handleScroll = () => {
      const pct = computeScrollPct();
      if (pct > maxScrollPct) {
        maxScrollPct = pct;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        sendEngagement(true);
      }
    };

    const handlePageHide = () => {
      sendEngagement(true);
    };

    const handleClick = (e: MouseEvent) => {
      if (pauseRef.current) return;
      const target = e.target as HTMLElement | null;
      if (!target || target.closest('[data-analytics-ignore="true"]')) return;

      const docEl = document.documentElement;
      const docWidth = Math.max(window.innerWidth, docEl.scrollWidth, 1);
      const docHeight = Math.max(docEl.scrollHeight, document.body.scrollHeight, window.innerHeight, 1);

      const xPct = Math.max(0, Math.min(100, (e.clientX / docWidth) * 100));
      const yPct = Math.max(0, Math.min(100, ((e.clientY + window.scrollY) / docHeight) * 100));

      const sectionId = resolveSectionId(target);
      const elementLabel = resolveElementLabel(target, sectionId);

      fetch('/api/analytics/click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          sessionId,
          xPct,
          yPct,
          sectionId,
          elementLabel,
          deviceType: getDeviceType(),
        }),
      }).catch(() => {
        // Non-blocking
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('click', handleClick, true);

    const intervalId = window.setInterval(() => {
      sendEngagement(false);
    }, 20000);

    return () => {
      sendEngagement(true);
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('click', handleClick, true);
      window.clearInterval(intervalId);
    };
  }, []);
}
