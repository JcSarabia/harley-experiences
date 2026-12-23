import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck2,
  CalendarOff,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileCheck2,
  Flame,
  Globe2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { formatEurAmount } from '../data/catalog';
import {
  AnalyticsAudienceFilter,
  AnalyticsDeviceType,
  AnalyticsSummaryPayload,
  BookingManagementStatus,
  ClientContractRecord,
  HeatmapClickPoint,
  StoredReservationRecord,
} from '../types';
import { AnalyticsHeatmapPanel } from './AnalyticsHeatmapPanel';
import { AdminTwoFactorPanel } from './AdminTwoFactorPanel';
import { AdminBlockedDatesPanel, BlockedDateEntry } from './AdminBlockedDatesPanel';
import { ClientsContractsPanel, NewClientContractPayload } from './ClientsContractsPanel';
import { getCurrentAnalyticsSessionId } from '../utils/analyticsTracker';

export type AdminSectionTab =
  | 'bookings'
  | 'clients'
  | 'calendar'
  | 'visits'
  | 'heatmap'
  | 'security';

interface BookingsAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSection?: AdminSectionTab;
  onChangeSection?: (tab: AdminSectionTab) => void;
  onLaunchLiveHeatmap?: (
    deviceFilter: 'all' | AnalyticsDeviceType,
    points: HeatmapClickPoint[]
  ) => void;
}

type CompletionTab = 'todas' | 'completadas' | 'no-completadas';

const STATUS_LABELS: Record<BookingManagementStatus, string> = {
  'pendiente-verificacion': 'Pendiente de verificar',
  'pago-verificado': 'Pago verificado',
  'documentacion-verificada': 'Doc. verificada',
  completada: 'Completada',
  cancelada: 'Cancelada',
};

const STATUS_STYLES: Record<BookingManagementStatus, string> = {
  'pendiente-verificacion': 'bg-[#FDF7E5] text-[#A8541D] border-[#A8541D]/30',
  'pago-verificado': 'bg-[#EFF6FF] text-[#1D4ED8] border-[#1D4ED8]/30',
  'documentacion-verificada': 'bg-[#F0FDF4] text-[#15803D] border-[#15803D]/30',
  completada: 'bg-[#141413] text-[#FAF9F6] border-[#141413]',
  cancelada: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
};

const KIND_LABELS: Record<StoredReservationRecord['kind'], string> = {
  rental: 'Alquiler / Escapada',
  event: 'Evento / Sesión',
  luggage: 'Envío de Maleta',
  owner: 'Solicitud privada',
};

const KIND_STYLES: Record<StoredReservationRecord['kind'], string> = {
  rental: 'bg-[#141413]/8 text-[#141413]',
  event: 'bg-[#A8541D]/12 text-[#A8541D]',
  luggage: 'bg-[#0F766E]/12 text-[#0F766E]',
  owner: 'bg-[#6D28D9]/10 text-[#5B21B6]',
};

const renderSummarySegment = (segment: string, key: string) => {
  const sepIdx = segment.indexOf(': ');
  if (sepIdx > 0 && sepIdx <= 48) {
    const label = segment.slice(0, sepIdx + 1);
    const value = segment.slice(sepIdx + 2);
    return (
      <span key={key}>
        <strong className="font-bold text-[#141413]">{label}</strong>{' '}
        <span className="font-normal text-[#3F3D39]">{value}</span>
      </span>
    );
  }
  return (
    <span key={key} className="font-normal text-[#3F3D39]">
      {segment}
    </span>
  );
};

const renderFormattedSummary = (summaryText: string) => {
  const lines = summaryText.split('\n');
  return (
    <div className="bg-[#FAF9F6] border border-black/8 rounded-lg p-3.5 space-y-1.5 text-xs leading-relaxed">
      {lines.map((rawLine, lineIdx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={`blank-${lineIdx}`} className="h-1" aria-hidden="true" />;
        }

        const segments = line.split(' · ');
        const hasMultipleLabeledSegments =
          segments.length > 1 && segments.filter((seg) => seg.includes(': ')).length >= 2;

        if (hasMultipleLabeledSegments) {
          return (
            <p key={`line-${lineIdx}`} className="text-[#3F3D39]">
              {segments.map((seg, segIdx) => (
                <React.Fragment key={`seg-${lineIdx}-${segIdx}`}>
                  {segIdx > 0 && <span className="text-[#8E8980]"> · </span>}
                  {renderSummarySegment(seg, `seg-node-${lineIdx}-${segIdx}`)}
                </React.Fragment>
              ))}
            </p>
          );
        }

        const sepIdx = line.indexOf(': ');
        if (sepIdx > 0 && sepIdx <= 48) {
          return <p key={`line-${lineIdx}`}>{renderSummarySegment(line, `single-${lineIdx}`)}</p>;
        }

        const isHeading =
          line === line.toUpperCase() || line.startsWith('Reserva no completada');
        return (
          <p
            key={`line-${lineIdx}`}
            className={
              isHeading
                ? 'font-bold text-[#141413] tracking-tight pb-0.5 border-b border-black/8'
                : 'font-normal text-[#3F3D39]'
            }
          >
            {line}
          </p>
        );
      })}
    </div>
  );
};

export const BookingsAdminModal: React.FC<BookingsAdminModalProps> = ({
  isOpen,
  onClose,
  activeSection: controlledSection,
  onChangeSection,
  onLaunchLiveHeatmap,
}) => {
  const [initialized, setInitialized] = useState<boolean>(true);
  const [envManaged, setEnvManaged] = useState<boolean>(false);
  const [totpConfigured, setTotpConfigured] = useState<boolean>(false);
  const [allowPinOnly, setAllowPinOnly] = useState<boolean>(true);
  const [deviceTrusted, setDeviceTrusted] = useState<boolean>(false);
  const [rememberDevice, setRememberDevice] = useState<boolean>(true);
  const [forceTotpPrompt, setForceTotpPrompt] = useState<boolean>(false);
  const [loginMode, setLoginMode] = useState<'pin' | 'totp'>('pin');
  const [sessionAuthMethod, setSessionAuthMethod] = useState<
    'pin' | 'totp' | 'totp-trusted-device'
  >('pin');
  const [statusLoading, setStatusLoading] = useState<boolean>(false);
  const [authToken, setAuthToken] = useState<string>('');
  const [pinInput, setPinInput] = useState<string>('');
  const [totpInput, setTotpInput] = useState<string>('');
  const [authError, setAuthError] = useState<string>('');
  const [internalSection, setInternalSection] = useState<AdminSectionTab>('bookings');
  const activeSection = controlledSection ?? internalSection;
  const setActiveSection = (next: AdminSectionTab) => {
    setInternalSection(next);
    onChangeSection?.(next);
  };
  const [bookings, setBookings] = useState<StoredReservationRecord[]>([]);
  const [loadingBookings, setLoadingBookings] = useState<boolean>(false);
  const [contracts, setContracts] = useState<ClientContractRecord[]>([]);
  const [loadingContracts, setLoadingContracts] = useState<boolean>(false);
  const [contractsError, setContractsError] = useState<string>('');
  const [blockedEntries, setBlockedEntries] = useState<BlockedDateEntry[]>([]);
  const [loadingBlockedDates, setLoadingBlockedDates] = useState<boolean>(false);
  const [blockedDatesError, setBlockedDatesError] = useState<string>('');
  const [analyticsData, setAnalyticsData] = useState<AnalyticsSummaryPayload | null>(null);
  const [audienceFilter, setAudienceFilter] = useState<AnalyticsAudienceFilter>('clients');
  const [loadingAnalytics, setLoadingAnalytics] = useState<boolean>(false);
  const [analyticsError, setAnalyticsError] = useState<string>('');
  const [completionTab, setCompletionTab] = useState<CompletionTab>('todas');
  const [filterStatus, setFilterStatus] = useState<string>('todas');
  const [filterKind, setFilterKind] = useState<string>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [pendingDeleteBooking, setPendingDeleteBooking] =
    useState<StoredReservationRecord | null>(null);
  const [deletingBooking, setDeletingBooking] = useState<boolean>(false);

  const fetchAdminStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/admin/status', {
        credentials: 'same-origin',
      });
      if (res.ok) {
        const data = (await res.json()) as {
          initialized: boolean;
          envManaged: boolean;
          totpConfigured?: boolean;
          allowPinOnly?: boolean;
          deviceTrusted?: boolean;
        };
        const nextAllowPinOnly = data.allowPinOnly !== false;
        setInitialized(Boolean(data.initialized));
        setEnvManaged(Boolean(data.envManaged));
        setTotpConfigured(Boolean(data.totpConfigured));
        setAllowPinOnly(nextAllowPinOnly);
        setDeviceTrusted(Boolean(data.deviceTrusted));
        if (!nextAllowPinOnly) {
          setLoginMode('totp');
        }
      }
    } catch {
      // Ignore network hiccup
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const fetchBookings = useCallback(async (token: string) => {
    if (!token) return;
    setLoadingBookings(true);
    setAuthError('');
    try {
      const res = await fetch('/api/bookings', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setAuthToken('');
        setAuthError('Tu sesión ha expirado. Vuelve a introducir tu código de 6 dígitos.');
        return;
      }
      if (!res.ok) {
        setAuthError('No se pudo cargar el registro de reservas.');
        return;
      }
      const data = (await res.json()) as { bookings: StoredReservationRecord[] };
      setBookings(Array.isArray(data.bookings) ? data.bookings : []);
    } catch {
      setAuthError('Error de conexión con el servidor de reservas.');
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  const fetchAnalytics = useCallback(
    async (token: string, audience: AnalyticsAudienceFilter = 'clients') => {
      if (!token) return;
      setLoadingAnalytics(true);
      setAnalyticsError('');
      try {
        const res = await fetch(
          `/api/analytics/summary?audience=${encodeURIComponent(audience)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (res.status === 401) {
          setAuthToken('');
          setAuthError('Tu sesión ha expirado. Vuelve a introducir tu código de 6 dígitos.');
          return;
        }
        if (!res.ok) {
          setAnalyticsError('No se pudieron cargar las estadísticas de visitas y mapa de calor.');
          return;
        }
        const payload = (await res.json()) as AnalyticsSummaryPayload;
        setAnalyticsData(payload);
      } catch {
        setAnalyticsError('Error de conexión al consultar las estadísticas.');
      } finally {
        setLoadingAnalytics(false);
      }
    },
    []
  );

  const fetchContracts = useCallback(async (token: string) => {
    if (!token) return;
    setLoadingContracts(true);
    setContractsError('');
    try {
      const res = await fetch('/api/admin/contracts', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setAuthToken('');
        setAuthError('Tu sesión ha expirado. Vuelve a introducir tu código de 6 dígitos.');
        return;
      }
      if (!res.ok) {
        setContractsError('No se pudo cargar el archivo de clientes y contratos.');
        return;
      }
      const payload = (await res.json()) as { contracts: ClientContractRecord[] };
      setContracts(Array.isArray(payload.contracts) ? payload.contracts : []);
    } catch {
      setContractsError('Error de conexión al consultar los contratos.');
    } finally {
      setLoadingContracts(false);
    }
  }, []);

  const fetchBlockedDates = useCallback(async (token: string) => {
    if (!token) return;
    setLoadingBlockedDates(true);
    setBlockedDatesError('');
    try {
      const res = await fetch('/api/admin/blocked-dates', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setAuthToken('');
        setAuthError('Tu sesión ha expirado. Vuelve a introducir tu código de 6 dígitos.');
        return;
      }
      if (!res.ok) {
        setBlockedDatesError('No se pudo cargar el calendario de días privados.');
        return;
      }
      const payload = (await res.json()) as { entries?: BlockedDateEntry[] };
      setBlockedEntries(Array.isArray(payload.entries) ? payload.entries : []);
    } catch {
      setBlockedDatesError('Error de conexión al consultar los días privados.');
    } finally {
      setLoadingBlockedDates(false);
    }
  }, []);

  const handleUpdateBlockedDates = useCallback(
    async (
      dates: string[],
      blocked: boolean,
      note?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!authToken) return { ok: false, error: 'Sesión no iniciada.' };
      try {
        const res = await fetch('/api/admin/blocked-dates', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ dates, blocked, note }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          entries?: BlockedDateEntry[];
          error?: string;
        };
        if (res.status === 401) {
          setAuthToken('');
          setAuthError('Tu sesión ha expirado. Vuelve a introducir tu código de 6 dígitos.');
          return { ok: false, error: 'Sesión caducada.' };
        }
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'No se pudieron actualizar los días.' };
        }
        setBlockedEntries(Array.isArray(data.entries) ? data.entries : []);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Error de conexión al guardar los cambios.' };
      }
    },
    [authToken]
  );

  const handleClearPastBlockedDates = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    if (!authToken) return { ok: false, error: 'Sesión no iniciada.' };
    try {
      const res = await fetch('/api/admin/blocked-dates/past', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        entries?: BlockedDateEntry[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || 'No se pudieron limpiar los días pasados.' };
      }
      setBlockedEntries(Array.isArray(data.entries) ? data.entries : []);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Error de conexión al limpiar días pasados.' };
    }
  }, [authToken]);

  useEffect(() => {
    if (!isOpen) return;
    fetchAdminStatus();
    if (authToken) {
      fetchBookings(authToken);
      fetchContracts(authToken);
      fetchBlockedDates(authToken);
    }
  }, [isOpen, authToken, fetchAdminStatus, fetchBookings, fetchContracts, fetchBlockedDates]);

  useEffect(() => {
    if (!isOpen || !authToken) return;
    fetchAnalytics(authToken, audienceFilter);
  }, [isOpen, authToken, audienceFilter, fetchAnalytics]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const stats = useMemo(() => {
    const completedList = bookings.filter((b) => b.completionStage !== 'no-completada');
    const incompleteList = bookings.filter((b) => b.completionStage === 'no-completada');
    const pendingVerify = completedList.filter(
      (b) => b.managementStatus === 'pendiente-verificacion'
    ).length;
    const completedRevenue = completedList
      .filter((b) => b.kind !== 'owner' && b.managementStatus !== 'cancelada')
      .reduce((sum, b) => sum + (Number(b.totalEur) || 0), 0);

    return {
      total: bookings.length,
      completedCount: completedList.length,
      incompleteCount: incompleteList.length,
      pendingVerify,
      completedRevenue,
    };
  }, [bookings]);

  const visibleBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      const isIncomplete = b.completionStage === 'no-completada';
      if (completionTab === 'completadas' && isIncomplete) return false;
      if (completionTab === 'no-completadas' && !isIncomplete) return false;
      if (filterStatus !== 'todas' && b.managementStatus !== filterStatus) return false;
      if (filterKind !== 'todos' && b.kind !== filterKind) return false;
      if (!q) return true;
      return (
        b.id.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.customerEmail.toLowerCase().includes(q) ||
        b.customerPhone.toLowerCase().includes(q) ||
        b.title.toLowerCase().includes(q)
      );
    });
  }, [bookings, completionTab, filterStatus, filterKind, searchQuery]);

  if (!isOpen) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!/^\d{6}$/.test(pinInput)) {
      setAuthError('Introduce un código numérico de exactamente 6 dígitos.');
      return;
    }
    const useTotp = initialized && (loginMode === 'totp' || !allowPinOnly);
    const skipTotpBecauseTrusted = useTotp && deviceTrusted && !forceTotpPrompt;
    if (useTotp && !totpConfigured) {
      setAuthError(
        'El doble factor (QR móvil) aún no está activado. Entra con tu código de 6 dígitos y actívalo en la pestaña Seguridad 2FA.'
      );
      return;
    }
    if (useTotp && !skipTotpBecauseTrusted && !/^\d{6}$/.test(totpInput)) {
      setAuthError('Introduce el código temporal de 6 dígitos que muestra tu app del móvil.');
      return;
    }
    const endpoint = initialized ? '/api/admin/login' : '/api/admin/claim';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          password: pinInput,
          mode: useTotp ? 'totp' : 'pin',
          totpCode: useTotp && !skipTotpBecauseTrusted ? totpInput : undefined,
          rememberDevice: useTotp ? rememberDevice : undefined,
          sessionId: getCurrentAnalyticsSessionId(),
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        authMethod?: 'pin' | 'totp' | 'totp-trusted-device';
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'No se pudo verificar el código.');
        return;
      }
      setAuthToken(data.token);
      setSessionAuthMethod(
        data.authMethod === 'totp' || data.authMethod === 'totp-trusted-device'
          ? data.authMethod
          : 'pin'
      );
      if (useTotp && !skipTotpBecauseTrusted && rememberDevice) {
        setDeviceTrusted(true);
      }
      setForceTotpPrompt(false);
      setPinInput('');
      setTotpInput('');
      setInitialized(true);
      await Promise.all([
        fetchBookings(data.token),
        fetchContracts(data.token),
        fetchBlockedDates(data.token),
        fetchAnalytics(data.token, audienceFilter),
      ]);
    } catch {
      setAuthError('Error al conectar con el servidor.');
    }
  };

  const handleUpdateStatus = async (
    id: string,
    nextStatus: BookingManagementStatus
  ) => {
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ managementStatus: nextStatus }),
      });
      if (res.ok) {
        setBookings((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, managementStatus: nextStatus } : item
          )
        );
      }
    } catch {
      // Keep UI state intact
    }
  };

  const handleDeleteBooking = async (id: string) => {
    setDeletingBooking(true);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        setBookings((prev) => prev.filter((item) => item.id !== id));
        setPendingDeleteBooking(null);
      }
    } catch {
      // Ignore error
    } finally {
      setDeletingBooking(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await fetch('/api/bookings/export', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'reservas-harley-experiences.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      // Ignore download failure
    }
  };

  const handleLogout = async () => {
    if (authToken) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      } catch {
        // Ignore
      }
    }
    setAuthToken('');
    setPinInput('');
    setTotpInput('');
    setAuthError('');
    setSessionAuthMethod('pin');
    setBookings([]);
    setContracts([]);
    setBlockedEntries([]);
    setAnalyticsData(null);
  };

  const handleCreateContract = async (
    payload: NewClientContractPayload
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!authToken) return { ok: false, error: 'Sesión no iniciada.' };
    try {
      const res = await fetch('/api/admin/contracts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        setAuthToken('');
        setAuthError('Tu sesión ha expirado. Vuelve a introducir tu código de 6 dígitos.');
        return { ok: false, error: 'Sesión expirada.' };
      }
      const data = (await res.json()) as { contract?: ClientContractRecord; error?: string };
      if (!res.ok || !data.contract) {
        return { ok: false, error: data.error || 'No se pudo guardar el contrato.' };
      }
      setContracts((prev) => [data.contract!, ...prev]);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Error de conexión al guardar el contrato.' };
    }
  };

  const handleDeleteContract = async (id: string) => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/admin/contracts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        setContracts((prev) => prev.filter((item) => item.id !== id));
      }
    } catch {
      // Keep UI responsive
    }
  };

  const handleFetchContractPdfBlob = async (
    id: string,
    download: boolean
  ): Promise<Blob | null> => {
    if (!authToken) return null;
    try {
      const res = await fetch(
        `/api/admin/contracts/${encodeURIComponent(id)}/pdf${download ? '?download=1' : ''}`,
        { headers: { Authorization: `Bearer ${authToken}` } }
      );
      if (res.status === 401) {
        setAuthToken('');
        setAuthError('Tu sesión ha expirado. Vuelve a introducir tu código de 6 dígitos.');
        return null;
      }
      if (!res.ok) return null;
      return await res.blob();
    } catch {
      return null;
    }
  };

  const handleResetAnalytics = async () => {
    if (!authToken) return;
    try {
      const res = await fetch('/api/analytics', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        await fetchAnalytics(authToken, audienceFilter);
      }
    } catch {
      // Keep UI responsive
    }
  };

  const handleToggleOwnerIp = async (payload: {
    action: 'add' | 'remove';
    ipHash?: string;
    ipMasked?: string;
    label?: string;
    useCurrent?: boolean;
  }) => {
    if (!authToken) return;
    try {
      const res = await fetch('/api/analytics/owner-ip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        setAuthToken('');
        setAuthError('Tu sesión ha expirado. Vuelve a introducir tu código de 6 dígitos.');
        return;
      }
      if (res.ok) {
        await fetchAnalytics(authToken, audienceFilter);
      }
    } catch {
      // Keep UI responsive
    }
  };

  return (
    <div
      data-analytics-ignore="true"
      className="fixed inset-0 z-[85] flex items-center justify-center bg-[#141413]/55 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-bookings-title"
    >
      <div className="relative w-full max-w-5xl bg-[#FAF9F6] border border-black/12 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-white border-b border-black/8 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-full bg-[#FDF7E5] border border-[#A8541D]/25 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#A8541D]" />
            </div>
            <div>
              <p className="text-[11px] text-[#A8541D] font-medium">
                Área Privada de Dirección · Control de Reservas
              </p>
              <h2
                id="admin-bookings-title"
                className="text-lg sm:text-xl font-serif font-semibold text-[#141413]"
              >
                Panel Privado de Reservas y Seguimiento
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de gestión"
            className="h-9 w-9 rounded-full bg-[#F1EEE7] hover:bg-[#E5E0D5] flex items-center justify-center text-[#141413] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {!authToken ? (
            <form
              onSubmit={handleAuthSubmit}
              className="max-w-md mx-auto rounded-2xl bg-white border border-black/10 p-6 space-y-4 shadow-sm text-center"
            >
              <div className="h-12 w-12 rounded-full bg-[#141413] text-[#FAF9F6] flex items-center justify-center mx-auto">
                {initialized && loginMode === 'totp' ? (
                  <Smartphone className="w-5 h-5 text-[#E5B88B]" />
                ) : (
                  <Lock className="w-5 h-5" />
                )}
              </div>

              {initialized && allowPinOnly && (
                <div
                  className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EFECE4] border border-black/10"
                  role="tablist"
                  aria-label="Método de acceso"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={loginMode === 'pin'}
                    onClick={() => {
                      setLoginMode('pin');
                      setAuthError('');
                    }}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                      loginMode === 'pin'
                        ? 'bg-white text-[#141413] shadow-sm'
                        : 'text-[#57534E] hover:text-[#141413]'
                    }`}
                  >
                    Código actual (PIN)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={loginMode === 'totp'}
                    onClick={() => {
                      setLoginMode('totp');
                      setAuthError('');
                    }}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors inline-flex items-center justify-center gap-1 ${
                      loginMode === 'totp'
                        ? 'bg-white text-[#141413] shadow-sm'
                        : 'text-[#57534E] hover:text-[#141413]'
                    }`}
                  >
                    <Smartphone className="w-3 h-3 text-[#A8541D]" />
                    <span>Doble factor (QR)</span>
                  </button>
                </div>
              )}

              <div className="space-y-1">
                <h3 className="text-base font-semibold text-[#141413]">
                  {statusLoading
                    ? 'Comprobando acceso...'
                    : !initialized
                      ? 'Activar código de 6 dígitos'
                      : loginMode === 'totp' || !allowPinOnly
                        ? 'Acceso con Doble Factor (2FA)'
                        : 'Introduce el código de 6 dígitos'}
                </h3>
                <p className="text-xs text-[#615D57] leading-relaxed">
                  {!initialized
                    ? 'Primer acceso: introduce tu código numérico de 6 dígitos para activarlo como clave privada y abrir el panel.'
                    : loginMode === 'totp' || !allowPinOnly
                      ? totpConfigured
                        ? 'Introduce tu código privado de 6 dígitos y el código temporal que muestra tu app autenticadora en el móvil.'
                        : 'Primero entra con tu código actual de 6 dígitos y activa el código QR desde la pestaña «Seguridad 2FA» del panel.'
                      : envManaged
                        ? 'Introduce el código privado de 6 dígitos para consultar todas las reservas completadas y sin finalizar.'
                        : 'Introduce tu código privado de 6 dígitos para ver las reservas completadas y no completadas.'}
                </p>
              </div>

              {initialized && (loginMode === 'totp' || !allowPinOnly) && !totpConfigured ? (
                <div className="rounded-xl bg-[#FDF7E5] border border-[#A8541D]/25 p-4 space-y-3 text-left">
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    El QR todavía no está vinculado en este servidor. Para configurarlo de forma
                    segura, accede primero con tu <strong>PIN habitual de 6 dígitos</strong> y
                    pulsa la pestaña <strong>«Seguridad 2FA»</strong>.
                  </p>
                  {allowPinOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMode('pin');
                        setAuthError('');
                      }}
                      className="w-full min-h-[40px] px-4 py-2 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold transition-colors"
                    >
                      Ir a «Código actual (PIN)»
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="space-y-3 text-left">
                    <div className="space-y-1">
                      <label
                        htmlFor="admin-pin-input"
                        className="block text-[11px] font-medium text-[#615D57] text-center"
                      >
                        {initialized && (loginMode === 'totp' || !allowPinOnly)
                          ? '1. Tu código privado (PIN de 6 dígitos)'
                          : 'Código de acceso de 6 dígitos'}
                      </label>
                      <input
                        id="admin-pin-input"
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        autoFocus
                        maxLength={6}
                        value={pinInput}
                        onChange={(e) => {
                          const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
                          setPinInput(digitsOnly);
                        }}
                        placeholder="••••••"
                        aria-label="Código de acceso de 6 dígitos"
                        className="w-full h-12 px-4 rounded-xl bg-[#FAF9F6] border border-black/15 text-center font-mono text-xl tracking-[0.45em] text-[#141413] placeholder:tracking-[0.35em] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                      />
                    </div>

                    {initialized && (loginMode === 'totp' || !allowPinOnly) && totpConfigured && (
                      deviceTrusted && !forceTotpPrompt ? (
                        <div className="rounded-xl bg-[#F0FDF4] border border-[#15803D]/25 px-3.5 py-2.5 text-center space-y-1">
                          <p className="text-[11px] font-semibold text-[#15803D] inline-flex items-center justify-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Dispositivo de confianza verificado (30 días)</span>
                          </p>
                          <p className="text-[11px] text-[#57534E]">
                            No necesitas el código del móvil en este equipo.{' '}
                            <button
                              type="button"
                              onClick={() => setForceTotpPrompt(true)}
                              className="text-[#A8541D] font-semibold hover:underline"
                            >
                              Introducir código igualmente
                            </button>
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <div className="space-y-1">
                            <label
                              htmlFor="admin-totp-input"
                              className="block text-[11px] font-medium text-[#615D57] text-center"
                            >
                              2. Código temporal del móvil (app autenticadora)
                            </label>
                            <input
                              id="admin-totp-input"
                              type="text"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              maxLength={6}
                              value={totpInput}
                              onChange={(e) => {
                                const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
                                setTotpInput(digitsOnly);
                              }}
                              placeholder="000000"
                              aria-label="Código temporal de 6 dígitos de la app autenticadora"
                              className="w-full h-12 px-4 rounded-xl bg-[#FAF9F6] border border-[#A8541D]/35 text-center font-mono text-xl tracking-[0.45em] text-[#141413] placeholder:tracking-[0.35em] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                            />
                          </div>

                          <label className="flex items-start gap-2 rounded-lg bg-[#FAF9F6] border border-black/8 px-3 py-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={rememberDevice}
                              onChange={(e) => setRememberDevice(e.target.checked)}
                              className="mt-0.5 accent-[#A8541D]"
                            />
                            <span className="text-[11px] text-[#57534E] leading-snug">
                              Confiar en este dispositivo durante <strong>30 días</strong> para no
                              tener que pedir el código del móvil en cada visita.
                            </span>
                          </label>
                        </div>
                      )
                    )}
                  </div>

                  {authError && (
                    <p
                      role="alert"
                      className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2 text-left"
                    >
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={
                      pinInput.length !== 6 ||
                      (initialized &&
                        (loginMode === 'totp' || !allowPinOnly) &&
                        !(deviceTrusted && !forceTotpPrompt) &&
                        totpInput.length !== 6)
                    }
                    className="w-full min-h-[44px] px-4 py-2 rounded-full bg-[#141413] hover:bg-[#2B2927] disabled:opacity-45 disabled:cursor-not-allowed text-[#FAF9F6] text-xs font-semibold transition-colors"
                  >
                    {!initialized
                      ? 'Activar código y entrar'
                      : loginMode === 'totp' || !allowPinOnly
                        ? deviceTrusted && !forceTotpPrompt
                          ? 'Entrar (dispositivo verificado)'
                          : 'Verificar PIN + móvil y entrar'
                        : 'Desbloquear panel'}
                  </button>
                </>
              )}
            </form>
          ) : (
            <>
              {/* Main Admin Navigation: Bookings | Visitor Map | Heatmap */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-3.5">
                <div
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EFECE4] border border-black/10"
                  role="tablist"
                  aria-label="Secciones del panel privado"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeSection === 'bookings'}
                    onClick={() => setActiveSection('bookings')}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      activeSection === 'bookings'
                        ? 'bg-white text-[#141413] shadow-sm'
                        : 'text-[#57534E] hover:text-[#141413]'
                    }`}
                  >
                    <CalendarCheck2 className="w-3.5 h-3.5 text-[#A8541D]" />
                    <span>Reservas y Leads ({stats.total})</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeSection === 'clients'}
                    onClick={() => {
                      setActiveSection('clients');
                      fetchContracts(authToken);
                    }}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      activeSection === 'clients'
                        ? 'bg-white text-[#141413] shadow-sm'
                        : 'text-[#57534E] hover:text-[#141413]'
                    }`}
                  >
                    <FileCheck2 className="w-3.5 h-3.5 text-[#A8541D]" />
                    <span>Clientes y Contratos ({contracts.length})</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeSection === 'calendar'}
                    onClick={() => {
                      setActiveSection('calendar');
                      fetchBlockedDates(authToken);
                    }}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      activeSection === 'calendar'
                        ? 'bg-white text-[#141413] shadow-sm'
                        : 'text-[#57534E] hover:text-[#141413]'
                    }`}
                  >
                    <CalendarOff className="w-3.5 h-3.5 text-[#A8541D]" />
                    <span>Días Privados ({blockedEntries.length})</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeSection === 'visits'}
                    onClick={() => {
                      setActiveSection('visits');
                      fetchAnalytics(authToken, audienceFilter);
                    }}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      activeSection === 'visits'
                        ? 'bg-white text-[#141413] shadow-sm'
                        : 'text-[#57534E] hover:text-[#141413]'
                    }`}
                  >
                    <Globe2 className="w-3.5 h-3.5 text-[#A8541D]" />
                    <span>Mapa de Visitas ({analyticsData?.totalVisits ?? 0})</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeSection === 'heatmap'}
                    onClick={() => {
                      setActiveSection('heatmap');
                      fetchAnalytics(authToken, audienceFilter);
                    }}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      activeSection === 'heatmap'
                        ? 'bg-white text-[#141413] shadow-sm'
                        : 'text-[#57534E] hover:text-[#141413]'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5 text-[#A8541D]" />
                    <span>Mapa de Calor ({analyticsData?.totalClicks ?? 0})</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeSection === 'security'}
                    onClick={() => setActiveSection('security')}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      activeSection === 'security'
                        ? 'bg-white text-[#141413] shadow-sm'
                        : 'text-[#57534E] hover:text-[#141413]'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#A8541D]" />
                    <span>Seguridad 2FA</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="h-9 px-3.5 rounded-full bg-white hover:bg-[#FEF2F2] border border-black/12 text-xs font-medium text-[#615D57] hover:text-[#B91C1C] inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Bloquear</span>
                </button>
              </div>

              {activeSection === 'security' ? (
                <AdminTwoFactorPanel
                  authToken={authToken}
                  sessionAuthMethod={sessionAuthMethod}
                  onStatusChanged={fetchAdminStatus}
                />
              ) : activeSection === 'calendar' ? (
                <AdminBlockedDatesPanel
                  entries={blockedEntries}
                  loading={loadingBlockedDates}
                  error={blockedDatesError}
                  onRefresh={() => fetchBlockedDates(authToken)}
                  onUpdateDates={handleUpdateBlockedDates}
                  onClearPast={handleClearPastBlockedDates}
                />
              ) : activeSection === 'clients' ? (
                <ClientsContractsPanel
                  contracts={contracts}
                  loading={loadingContracts}
                  error={contractsError}
                  onRefresh={() => fetchContracts(authToken)}
                  onCreateContract={handleCreateContract}
                  onDeleteContract={handleDeleteContract}
                  onFetchPdfBlob={handleFetchContractPdfBlob}
                />
              ) : activeSection !== 'bookings' ? (
                <AnalyticsHeatmapPanel
                  mode={activeSection}
                  audienceFilter={audienceFilter}
                  onChangeAudienceFilter={setAudienceFilter}
                  onToggleOwnerIp={handleToggleOwnerIp}
                  data={analyticsData}
                  loading={loadingAnalytics}
                  error={analyticsError}
                  onRefresh={() => fetchAnalytics(authToken, audienceFilter)}
                  onResetAnalytics={handleResetAnalytics}
                  onLaunchLiveHeatmap={(deviceFilter, points) => {
                    onLaunchLiveHeatmap?.(deviceFilter, points);
                  }}
                />
              ) : (
                <>
              {/* Quick KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-[#F0FDF4] border border-[#15803D]/25 p-3.5">
                  <p className="text-[11px] text-[#15803D] font-medium">Reservas completadas</p>
                  <p className="text-xl font-mono font-semibold text-[#15803D] mt-0.5">
                    {stats.completedCount}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FDF7E5] border border-[#A8541D]/25 p-3.5">
                  <p className="text-[11px] text-[#A8541D] font-medium">
                    No completadas (leads)
                  </p>
                  <p className="text-xl font-mono font-semibold text-[#A8541D] mt-0.5">
                    {stats.incompleteCount}
                  </p>
                </div>
                <div className="rounded-xl bg-white border border-black/10 p-3.5">
                  <p className="text-[11px] text-[#615D57]">Pendientes de verificar</p>
                  <p className="text-xl font-mono font-semibold text-[#141413] mt-0.5">
                    {stats.pendingVerify}
                  </p>
                </div>
                <div className="rounded-xl bg-white border border-black/10 p-3.5">
                  <p className="text-[11px] text-[#615D57]">Importe completado</p>
                  <p className="text-xl font-mono font-semibold text-[#141413] mt-0.5">
                    {formatEurAmount(stats.completedRevenue)} €
                  </p>
                </div>
              </div>

              {/* Completion Tabs: Completadas vs No completadas */}
              <div
                className="flex flex-wrap items-center gap-2 border-b border-black/8 pb-3"
                role="tablist"
                aria-label="Filtrar por estado de finalización"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={completionTab === 'todas'}
                  onClick={() => setCompletionTab('todas')}
                  className={`min-h-[36px] px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    completionTab === 'todas'
                      ? 'bg-[#141413] text-[#FAF9F6]'
                      : 'bg-white text-[#615D57] border border-black/12 hover:text-[#141413]'
                  }`}
                >
                  Todas ({stats.total})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={completionTab === 'completadas'}
                  onClick={() => setCompletionTab('completadas')}
                  className={`min-h-[36px] px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    completionTab === 'completadas'
                      ? 'bg-[#15803D] text-white'
                      : 'bg-white text-[#15803D] border border-[#15803D]/25 hover:bg-[#F0FDF4]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Completadas ({stats.completedCount})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={completionTab === 'no-completadas'}
                  onClick={() => setCompletionTab('no-completadas')}
                  className={`min-h-[36px] px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    completionTab === 'no-completadas'
                      ? 'bg-[#A8541D] text-white'
                      : 'bg-white text-[#A8541D] border border-[#A8541D]/30 hover:bg-[#FDF7E5]'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>No completadas ({stats.incompleteCount})</span>
                </button>
              </div>

              {/* Filter & Export Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                  <div className="relative flex-1 min-w-[180px] max-w-xs">
                    <Search className="w-3.5 h-3.5 text-[#615D57] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar cliente, email, ref. o moto..."
                      className="w-full h-9 pl-8 pr-3 rounded-full bg-white border border-black/12 text-xs text-[#141413] focus:border-[#A8541D] focus:outline-none"
                    />
                  </div>

                  <select
                    value={filterKind}
                    onChange={(e) => setFilterKind(e.target.value)}
                    aria-label="Filtrar por tipo"
                    className="h-9 px-3 rounded-full bg-white border border-black/12 text-xs font-medium text-[#141413]"
                  >
                    <option value="todos">Todos los tipos</option>
                    <option value="rental">Alquiler / Escapada</option>
                    <option value="event">Eventos / Sesiones</option>
                    <option value="luggage">Envío de Maletas</option>
                  </select>

                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    aria-label="Filtrar reservas por estado"
                    className="h-9 px-3 rounded-full bg-white border border-black/12 text-xs font-medium text-[#141413]"
                  >
                    <option value="todas">Todos los estados</option>
                    {Object.entries(STATUS_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => fetchBookings(authToken)}
                    className="h-9 px-3.5 rounded-full bg-white hover:bg-[#F1EEE7] border border-black/12 text-xs font-medium text-[#141413] inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Actualizar</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="h-9 px-4 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exportar CSV</span>
                  </button>
                </div>
              </div>

              {loadingBookings ? (
                <p className="text-sm text-[#615D57] py-8 text-center">
                  Cargando reservas almacenadas...
                </p>
              ) : visibleBookings.length === 0 ? (
                <div className="rounded-xl bg-white border border-black/10 p-8 text-center text-sm text-[#615D57]">
                  {completionTab === 'no-completadas'
                    ? 'Aún no hay reservas iniciadas sin finalizar en esta categoría.'
                    : 'No hay registros que coincidan con el filtro actual.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleBookings.map((b) => {
                    const isExpanded = Boolean(expandedIds[b.id]);
                    const isIncomplete = b.completionStage === 'no-completada';
                    const isMissingDocs =
                      b.kind === 'rental' &&
                      !isIncomplete &&
                      b.documentationUploaded === false;
                    const cleanDigits = b.customerPhone.replace(/\D/g, '');
                    const waDigits =
                      cleanDigits.length === 9 ? `34${cleanDigits}` : cleanDigits;
                    const hasReachableEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
                      b.customerEmail
                    );
                    const mailSubject = isIncomplete
                      ? `¿Te ayudamos con tu reserva en Harley Experiences? (${b.title})`
                      : isMissingDocs
                        ? `Documentación pendiente · Reserva ${b.id} — Harley Experiences`
                        : `Harley Experiences · Referencia ${b.id}`;
                    const mailBody = isIncomplete
                      ? `Hola ${b.customerName},\n\nHemos visto que empezaste a configurar una experiencia (${b.title} · ${b.dateRangeLabel}) en Harley Experiences y quedó pendiente de finalizar.\n\nSi tienes cualquier duda sobre fechas, equipamiento o precios, escríbenos por aquí o por WhatsApp al 672 004 671 y te ayudamos encantados.\n\nUn saludo,\nHarley Experiences`
                      : isMissingDocs
                        ? `Hola ${b.customerName},\n\nRespecto a tu reserva ${b.id} (${b.title} · ${b.dateRangeLabel}):\n\nNOTA IMPORTANTE SOBRE TU DOCUMENTACIÓN:\nHemos comprobado que realizaste la reserva sin subir todavía tu documentación (DNI/NIE/Pasaporte por ambas caras y permiso de conducir vigente). Hasta que no subas tu documentación, no podrás disfrutar de la reserva en el día seleccionado (${b.dateRangeLabel}), donde además deberás mostrar la documentación original para verificar tu identidad.\n\nPuedes enviárnosla respondiendo a este correo o por WhatsApp al 672 004 671.\n\nUn saludo,\nHarley Experiences`
                        : `Hola ${b.customerName},\n\nRespecto a tu reserva ${b.id} (${b.title} · ${b.dateRangeLabel}):\n\n`;

                    return (
                      <div
                        key={b.id}
                        className={`rounded-xl border p-4 space-y-2.5 ${
                          isIncomplete
                            ? 'bg-[#FFFDF8] border-[#A8541D]/30'
                            : 'bg-white border-black/10'
                        }`}
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-mono font-semibold text-[#A8541D]">
                                {b.id}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                                  isIncomplete
                                    ? 'bg-[#FDF7E5] text-[#A8541D] border border-[#A8541D]/35'
                                    : 'bg-[#F0FDF4] text-[#15803D] border border-[#15803D]/30'
                                }`}
                              >
                                {isIncomplete ? 'No completada' : 'Completada'}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                  KIND_STYLES[b.kind] || KIND_STYLES.rental
                                }`}
                              >
                                {KIND_LABELS[b.kind] || b.kind}
                              </span>
                              {!isIncomplete && (
                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                    STATUS_STYLES[b.managementStatus] ||
                                    STATUS_STYLES['pendiente-verificacion']
                                  }`}
                                >
                                  {STATUS_LABELS[b.managementStatus] || b.managementStatus}
                                </span>
                              )}
                              {isMissingDocs && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                                  Falta documentación
                                </span>
                              )}
                              <span className="text-[11px] text-[#615D57] font-mono">
                                {new Date(b.savedAt).toLocaleString('es-ES')}
                              </span>
                            </div>
                            <h3 className="text-sm font-normal text-[#3F3D39] mt-1">
                              <strong className="font-bold text-[#141413]">Experiencia:</strong>{' '}
                              {b.title} ·{' '}
                              <strong className="font-bold text-[#141413]">Cliente:</strong>{' '}
                              {b.customerName}
                            </h3>
                            <p className="text-xs font-normal text-[#3F3D39] mt-0.5">
                              <strong className="font-bold text-[#141413]">Fechas:</strong>{' '}
                              {b.dateRangeLabel} ·{' '}
                              <strong className="font-bold text-[#141413]">Alojamiento:</strong>{' '}
                              {b.hotelLabel}
                              {isIncomplete && b.abandonedStep ? (
                                <>
                                  {' '}
                                  · <strong className="font-bold text-[#141413]">Detenido en:</strong>{' '}
                                  {b.abandonedStep}
                                </>
                              ) : null}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <div className="text-right mr-1">
                              <span className="block text-[11px] text-[#615D57]">
                                {b.paymentMethod}
                              </span>
                              <span className="text-base font-mono font-semibold text-[#141413]">
                                {formatEurAmount(b.totalEur)} €{b.kind === 'owner' ? '/día' : ''}
                              </span>
                            </div>

                            {!isIncomplete && (
                              <select
                                value={b.managementStatus}
                                onChange={(e) =>
                                  handleUpdateStatus(
                                    b.id,
                                    e.target.value as BookingManagementStatus
                                  )
                                }
                                aria-label={`Cambiar estado de ${b.id}`}
                                className="h-9 px-2.5 rounded-lg bg-[#FAF9F6] border border-black/15 text-xs font-medium text-[#141413]"
                              >
                                {Object.entries(STATUS_LABELS).map(([key, label]) => (
                                  <option key={key} value={key}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                            )}

                            {waDigits.length >= 6 && (
                              <a
                                href={`https://wa.me/${waDigits}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={`Abrir WhatsApp con ${b.customerName}`}
                                className="h-9 px-2.5 rounded-lg bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#15803D]/25 text-[#15803D] text-xs font-medium inline-flex items-center gap-1"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>{b.customerPhone}</span>
                              </a>
                            )}

                            {hasReachableEmail && (
                              <a
                                href={`mailto:${b.customerEmail}?subject=${encodeURIComponent(
                                  mailSubject
                                )}&body=${encodeURIComponent(mailBody)}`}
                                title={`Enviar email a ${b.customerEmail}`}
                                className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                                  isIncomplete
                                    ? 'bg-[#141413] hover:bg-[#2B2927] border-[#141413] text-[#FAF9F6]'
                                    : 'bg-[#FAF9F6] hover:bg-[#F1EEE7] border-black/12 text-[#141413]'
                                }`}
                              >
                                <Mail
                                  className={`w-3.5 h-3.5 ${
                                    isIncomplete ? 'text-[#E5B88B]' : 'text-[#A8541D]'
                                  }`}
                                />
                                <span>
                                  {isIncomplete ? 'Enviar email' : b.customerEmail}
                                </span>
                              </a>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedIds((prev) => ({
                                  ...prev,
                                  [b.id]: !prev[b.id],
                                }))
                              }
                              className="h-9 px-2.5 rounded-lg bg-[#FAF9F6] hover:bg-[#F1EEE7] border border-black/12 text-xs text-[#615D57] inline-flex items-center gap-1"
                            >
                              <span>{isExpanded ? 'Ocultar' : 'Detalle'}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => setPendingDeleteBooking(b)}
                              title="Eliminar registro"
                              aria-label={`Eliminar registro ${b.id}`}
                              className="h-9 w-9 rounded-lg bg-[#FAF9F6] hover:bg-[#FEF2F2] border border-black/12 text-[#615D57] hover:text-[#B91C1C] flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {isIncomplete ? (
                          <p className="text-[11px] font-normal text-[#3F3D39]">
                            <strong className="font-bold text-[#A8541D]">Estado:</strong> Cliente
                            sin completar reserva ·{' '}
                            <strong className="font-bold text-[#141413]">Email:</strong>{' '}
                            {b.customerEmail} ·{' '}
                            <strong className="font-bold text-[#141413]">Tel:</strong>{' '}
                            {b.customerPhone}
                          </p>
                        ) : b.emailStatus === 'sent' ? (
                          <p className="text-[11px] font-normal text-[#3F3D39] inline-flex items-center gap-1">
                            <Check className="w-3 h-3 text-[#15803D]" />
                            <span>
                              <strong className="font-bold text-[#15803D]">Correo:</strong> enviado
                              automáticamente al cliente (copia a wrc41971@gmail.com)
                            </span>
                          </p>
                        ) : (
                          <p className="text-[11px] font-normal text-[#3F3D39]">
                            <strong className="font-bold text-[#141413]">Registro:</strong>{' '}
                            guardado en archivo privado (copia a wrc41971@gmail.com al configurar
                            SMTP).
                          </p>
                        )}

                        {isExpanded && (
                          <div className="space-y-3">
                            {b.summaryText && renderFormattedSummary(b.summaryText)}
                            {b.photos && b.photos.length > 0 && (
                              <div className="space-y-2">
                                <p className="text-[11px] font-semibold text-[#141413]">
                                  Fotografías adjuntas ({b.photos.length}):
                                </p>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                  {b.photos.map((photo, idx) => (
                                    <a
                                      key={`${b.id}-photo-${idx}`}
                                      href={photo.dataUrl}
                                      download={photo.name || `${b.id}-foto-${idx + 1}.jpg`}
                                      title="Descargar fotografía"
                                      className="group relative aspect-[4/3] rounded-lg overflow-hidden border border-black/15 bg-[#EAE6DD] block"
                                    >
                                      <img
                                        src={photo.dataUrl}
                                        alt={photo.name}
                                        className="w-full h-full object-cover"
                                      />
                                      <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded bg-[#141413]/80 text-white text-[10px] font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                                        Descargar
                                      </span>
                                    </a>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
                </>
              )}
            </>
          )}
        </div>

        {pendingDeleteBooking && (
          <div
            className="fixed inset-0 z-[95] flex items-center justify-center bg-[#141413]/55 backdrop-blur-[2px] p-4"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-booking-title"
          >
            <div className="w-full max-w-md rounded-2xl bg-white border border-black/12 shadow-2xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div className="space-y-1 min-w-0">
                  <h3
                    id="confirm-delete-booking-title"
                    className="text-sm font-semibold text-[#141413]"
                  >
                    ¿Seguro que quieres eliminar este registro?
                  </h3>
                  <p className="text-xs text-[#615D57]">
                    <strong className="font-mono text-[#A8541D]">
                      {pendingDeleteBooking.id}
                    </strong>{' '}
                    · {pendingDeleteBooking.title} — {pendingDeleteBooking.customerName}
                  </p>
                  <p className="text-xs text-[#615D57] leading-relaxed">
                    Esta acción eliminará el registro permanentemente del archivo privado y no se puede deshacer.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={deletingBooking}
                  onClick={() => setPendingDeleteBooking(null)}
                  className="h-9 px-4 rounded-full bg-[#FAF9F6] hover:bg-[#F1EEE7] border border-black/12 text-xs font-medium text-[#141413] disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deletingBooking}
                  onClick={() => handleDeleteBooking(pendingDeleteBooking.id)}
                  className="h-9 px-4 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {deletingBooking ? 'Eliminando...' : 'Sí, eliminar'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
