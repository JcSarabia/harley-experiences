import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  MapPin,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  EVENT_PACKAGES,
  EVENT_PILOT_DAILY_ALLOWANCE_EUR,
  EVENT_PROVINCE_TRAVEL_EUR,
  EVENT_SHOWCASE_CATEGORIES,
  PROVINCES,
} from '../data/catalog';
import {
  EventBooking,
  EventDurationId,
  EventServiceMode,
  Motorcycle,
  Province,
} from '../types';
import { SegmentedControl } from './AppleControls';
import { formatDateSpanish, formatIsoDate } from './DateRangeCalendar';
import { PhotoWatermark, SafeImage } from './HarleyLogo';

interface EventsModalProps {
  isOpen: boolean;
  onClose: () => void;
  motorcycles: Motorcycle[];
  initialEventType?: string | null;
  initialDurationId?: EventDurationId | null;
  onConfirmEvent: (booking: EventBooking, draftId?: string) => void;
}

const EVENT_TYPES = [
  'Boda VIP / Reportaje Nupcial',
  'Sesión de Pareja / Preboda',
  'Campaña Publicitaria / Editorial Moda',
  'Evento Corporativo / Escaparate de Marca',
  'Videoclip o cine',
];

const SPECIAL_REQUEST_IDEAS = [
  {
    id: 'passenger-route',
    label: 'Ruta de acompañante (sin carnet)',
    note: 'Ruta de acompañante con piloto especialista (sin necesidad de carnet)',
  },
  {
    id: 'surprise-arrival',
    label: 'Entrada sorpresa (boda / fiesta)',
    note: 'Llegada sorpresa con la Harley-Davidson en ceremonia, cumpleaños o pedida',
  },
  {
    id: 'custom-plate',
    label: 'Placa personalizada',
    note: 'Placa personalizada ("Recién Casados", iniciales o logotipo)',
  },
  {
    id: 'matching-gear',
    label: 'Vestuario Degend + cascos',
    note: 'Vestuario coordinado (chaquetas Degend y cascos vintage)',
  },
  {
    id: 'sunset-night',
    label: 'Sesión atardecer / nocturna',
    note: 'Horario especial al atardecer o sesión nocturna con iluminación',
  },
  {
    id: 'vip-gift',
    label: 'Experiencia / traslado regalo VIP',
    note: 'Experiencia o traslado VIP sorpresa como regalo personalizado',
  },
] as const;

export const EventsModal: React.FC<EventsModalProps> = ({
  isOpen,
  onClose,
  motorcycles,
  initialEventType,
  initialDurationId,
  onConfirmEvent,
}) => {
  const defaultDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 10);
    return formatIsoDate(d);
  }, []);

  const [selectedBikeId, setSelectedBikeId] = useState(motorcycles[0]?.id || '');
  const [mode, setMode] = useState<EventServiceMode>('with-rider');
  const [durationId, setDurationId] = useState<EventDurationId>('full-day');
  const [specialRequestOpen, setSpecialRequestOpen] = useState(false);
  const [specialRequestNotes, setSpecialRequestNotes] = useState('');
  const [eventDate, setEventDate] = useState(defaultDate);
  const [province, setProvince] = useState<Province>('Alicante');
  const [eventType, setEventType] = useState(EVENT_TYPES[0]);
  const [venue, setVenue] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [formError, setFormError] = useState('');
  const [confirmed, setConfirmed] = useState<EventBooking | null>(null);
  const [draftId, setDraftId] = useState('');
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const blockedDatesSet = useMemo(() => new Set(blockedDates), [blockedDates]);
  const isEventDateBlocked = Boolean(eventDate && blockedDatesSet.has(eventDate));

  useEffect(() => {
    if (!isOpen) return;
    setConfirmed(null);
    setFormError('');
    setDraftId(
      `BORR-E-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.floor(
        10 + Math.random() * 90
      )}`
    );
    if (!selectedBikeId && motorcycles[0]) {
      setSelectedBikeId(motorcycles[0].id);
    }
    if (initialEventType && EVENT_TYPES.includes(initialEventType)) {
      setEventType(initialEventType);
    }
    if (initialDurationId) {
      setDurationId(initialDurationId);
    }
    fetch('/api/availability/blocked-dates')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.dates)) {
          setBlockedDates(
            data.dates.filter((d: unknown): d is string => typeof d === 'string')
          );
        }
      })
      .catch(() => {
        // Keep previous state
      });
  }, [isOpen, motorcycles, selectedBikeId, initialEventType, initialDurationId]);

  const selectedBike = motorcycles.find((m) => m.id === selectedBikeId) || motorcycles[0];
  const pkg = EVENT_PACKAGES.find((p) => p.id === durationId) || EVENT_PACKAGES[1];

  const getPackageAllowanceEur = (item: (typeof EVENT_PACKAGES)[number]) =>
    item.allowanceFlatEur ??
    (item.allowanceDays > 0 ? item.allowanceDays * EVENT_PILOT_DAILY_ALLOWANCE_EUR : 0);

  const baseEur = pkg.basePriceEur;
  const riderEur = mode === 'with-rider' ? pkg.riderSupplementEur : 0;
  const pilotAllowanceEur = mode === 'with-rider' ? getPackageAllowanceEur(pkg) : 0;
  const travelSurchargeEur = EVENT_PROVINCE_TRAVEL_EUR[province] ?? 30;
  const totalEur = baseEur + riderEur + pilotAllowanceEur + travelSurchargeEur;

  const isSpecialIdeaActive = (note: string) =>
    specialRequestNotes.toLowerCase().includes(note.toLowerCase());

  const toggleSpecialIdea = (idea: (typeof SPECIAL_REQUEST_IDEAS)[number]) => {
    setSpecialRequestNotes((prev) => {
      const lines = prev
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const exists = lines.some((l) => l.toLowerCase() === idea.note.toLowerCase());
      if (exists) {
        return lines
          .filter((l) => l.toLowerCase() !== idea.note.toLowerCase())
          .join('\n');
      }
      return [...lines, idea.note].join('\n');
    });
    if (idea.id === 'passenger-route' && mode !== 'with-rider') {
      setMode('with-rider');
    }
  };

  const buildEventDraftPayload = () => {
    if (!draftId || confirmed || !selectedBike) return null;
    const trimmedName = contactName.trim();
    const trimmedEmail = contactEmail.trim();
    const trimmedPhone = contactPhone.trim();
    const hasEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
    const hasPhone = trimmedPhone.replace(/\D/g, '').length >= 6;
    if (!hasEmail && (!trimmedName || !hasPhone)) return null;

    const abandonedStep = !venue.trim()
      ? 'Evento iniciado sin finalizar (falta lugar)'
      : 'Evento iniciado sin enviar';

    return {
      id: draftId,
      kind: 'event' as const,
      customerName: trimmedName,
      customerEmail: trimmedEmail,
      customerPhone: trimmedPhone,
      title: `${eventType} (${pkg.label})`,
      dateRangeLabel: eventDate ? formatDateSpanish(eventDate) : 'Fecha por confirmar',
      hotelLabel: venue.trim() ? `${venue.trim()} (${province})` : province,
      abandonedStep,
      totalEur,
      summaryText: `Solicitud de evento no completada (${abandonedStep})\nTipo: ${eventType}\nMotocicleta: ${selectedBike.brand} ${selectedBike.model}\nFecha: ${formatDateSpanish(eventDate)}\nProvincia: ${province}${venue.trim() ? ` · ${venue.trim()}` : ''}\nPresupuesto estimado: ${totalEur} €`,
    };
  };

  const sendEventDraft = () => {
    const payload = buildEventDraftPayload();
    if (!payload) return;
    void fetch('/api/bookings/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify(payload),
    }).catch(() => {});
  };

  const handleClose = () => {
    if (!confirmed) {
      sendEventDraft();
    }
    onClose();
  };

  useEffect(() => {
    if (!isOpen || confirmed) return;
    const payload = buildEventDraftPayload();
    if (!payload) return;
    const timer = window.setTimeout(() => {
      void fetch('/api/bookings/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify(payload),
      }).catch(() => {});
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [
    isOpen,
    confirmed,
    draftId,
    selectedBikeId,
    mode,
    durationId,
    eventDate,
    province,
    eventType,
    venue,
    contactName,
    contactEmail,
    contactPhone,
    totalEur,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    isOpen,
    confirmed,
    draftId,
    contactName,
    contactEmail,
    contactPhone,
    venue,
    eventType,
    eventDate,
    province,
    totalEur,
    onClose,
  ]);

  if (!isOpen || !selectedBike) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!venue.trim() || !contactName.trim() || !contactEmail.trim() || !contactPhone.trim()) {
      setFormError('Indica lugar del evento, tu nombre, email y teléfono para confirmarlo.');
      return;
    }
    if (isEventDateBlocked) {
      setFormError('La fecha seleccionada no está disponible. Elige otro día disponible.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setFormError('Introduce un correo electrónico válido.');
      return;
    }

    setFormError('');
    const trimmedNotes = specialRequestNotes.trim();
    const booking: EventBooking = {
      id: `EV-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString(),
      motorcycleId: selectedBike.id,
      motorcycleName: `${selectedBike.brand} ${selectedBike.model}`,
      mode,
      durationId,
      pilotAllowanceEur,
      travelSurchargeEur,
      ...(trimmedNotes ? { specialRequestNotes: trimmedNotes } : {}),
      eventDate,
      province,
      venue: venue.trim(),
      eventType,
      contactName: contactName.trim(),
      contactEmail: contactEmail.trim(),
      contactPhone: contactPhone.trim(),
      totalEur,
    };

    onConfirmEvent(booking, draftId || undefined);
    setConfirmed(booking);
  };

  const confirmedPkg =
    EVENT_PACKAGES.find((p) => p.id === confirmed?.durationId) || pkg;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/45 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="events-modal-title"
    >
      <div className="relative w-full max-w-3xl bg-[#FAF9F6] border border-black/10 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-black/8 bg-white shrink-0">
          <div>
            <p className="text-xs text-[#A8541D] font-medium">
              Bodas VIP, Sesiones, Moda y Eventos
            </p>
            <h2
              id="events-modal-title"
              className="text-xl sm:text-2xl font-serif font-semibold text-[#141413]"
            >
              {confirmed ? 'Solicitud de Evento Confirmada' : 'Alquiler para Eventos y Reportajes'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar ventana de eventos"
            className="h-10 w-10 rounded-full bg-[#F1EEE7] hover:bg-[#E5E0D5] flex items-center justify-center text-[#141413] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmed ? (
          <div className="p-6 sm:p-8 space-y-6 overflow-y-auto">
            <div className="flex items-start gap-4 p-5 rounded-xl bg-white border border-[#A8541D]/35">
              <div className="h-10 w-10 rounded-full bg-[#141413] text-[#FAF9F6] flex items-center justify-center shrink-0">
                <Check className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-xs font-mono tabular-nums text-[#A8541D]">
                  Expediente {confirmed.id}
                </p>
                <h3 className="text-lg font-semibold text-[#141413] mt-0.5">
                  Reserva de evento registrada
                </h3>
                <p className="text-sm text-[#615D57] mt-1">
                  Hemos bloqueado <strong className="text-[#141413]">{confirmed.motorcycleName}</strong>{' '}
                  para el {formatDateSpanish(confirmed.eventDate)} en {confirmed.venue} (
                  {confirmed.province}). Contactaremos enseguida con {confirmed.contactName}.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-black/10 divide-y divide-black/8 text-sm">
              <div className="flex justify-between px-5 py-3">
                <span className="text-[#615D57]">
                  {confirmedPkg.label} ({confirmedPkg.hoursLabel})
                </span>
                <span className="font-mono tabular-nums text-[#141413]">
                  {confirmedPkg.basePriceEur} €
                </span>
              </div>
              <div className="flex justify-between px-5 py-3">
                <span className="text-[#615D57]">Modalidad</span>
                <span className="text-[#141413] font-mono tabular-nums">
                  {confirmed.mode === 'with-rider'
                    ? `Con conductor (+${confirmedPkg.riderSupplementEur} €)`
                    : 'Solo motocicleta en set'}
                </span>
              </div>
              {(confirmed.pilotAllowanceEur ?? 0) > 0 && (
                <div className="flex justify-between px-5 py-3">
                  <span className="text-[#615D57]">
                    {confirmedPkg.allowanceFlatEur != null
                      ? 'Dietas piloto (fin de semana completo)'
                      : `Dietas piloto (>24 h · ${confirmedPkg.allowanceDays} días × ${EVENT_PILOT_DAILY_ALLOWANCE_EUR} €)`}
                  </span>
                  <span className="font-mono tabular-nums text-[#141413]">
                    +{confirmed.pilotAllowanceEur} €
                  </span>
                </div>
              )}
              <div className="flex justify-between px-5 py-3">
                <span className="text-[#615D57]">Desplazamientos ({confirmed.province})</span>
                <span className="font-mono tabular-nums text-[#141413]">
                  +{confirmed.travelSurchargeEur ?? EVENT_PROVINCE_TRAVEL_EUR[confirmed.province]} €
                </span>
              </div>
              {confirmed.specialRequestNotes && (
                <div className="px-5 py-3 space-y-1">
                  <span className="text-xs font-medium text-[#A8541D] block">
                    Petición especial anotada
                  </span>
                  <p className="text-xs text-[#141413] leading-relaxed">
                    {confirmed.specialRequestNotes}
                  </p>
                </div>
              )}
              <div className="flex justify-between px-5 py-4 bg-[#F6F4EF]">
                <span className="font-semibold text-[#141413]">Total del servicio</span>
                <span className="text-lg font-mono font-semibold tabular-nums text-[#A8541D]">
                  {confirmed.totalEur} €
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="px-6 py-3 rounded-full bg-[#141413] text-[#FAF9F6] text-sm font-semibold hover:bg-[#2B2927] transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
            {/* 01. Tipo de evento */}
            <div>
              <label className="block text-sm font-semibold text-[#141413] mb-2">
                01. Tipo de evento o reportaje
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {EVENT_SHOWCASE_CATEGORIES.map((cat) => {
                  const active = eventType === cat.eventTypeValue;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setEventType(cat.eventTypeValue)}
                      className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all ${
                        active
                          ? 'border-[#A8541D] bg-white shadow-sm ring-1 ring-[#A8541D]/25'
                          : 'border-black/10 bg-white hover:border-black/25'
                      }`}
                    >
                      <div className="w-16 h-12 rounded-lg overflow-hidden shrink-0 bg-[#EAE6DD]">
                        <SafeImage
                          src={cat.photos[0].src}
                          alt={cat.photos[0].alt}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[#A8541D] truncate">
                          {cat.badge}
                        </p>
                        <p className="text-xs font-semibold text-[#141413] line-clamp-1">
                          {cat.title}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const matched = EVENT_SHOWCASE_CATEGORIES.find(
                  (c) => c.eventTypeValue === eventType
                );
                if (!matched || matched.photos.length <= 1) return null;
                return (
                  <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {matched.photos.map((photo) => (
                      <div
                        key={photo.src}
                        className="relative aspect-[16/10] rounded-lg overflow-hidden border border-black/10 bg-[#EAE6DD]"
                      >
                        <SafeImage
                          src={photo.src}
                          alt={photo.alt}
                          className="w-full h-full object-cover"
                        />
                        <PhotoWatermark className="bottom-1.5 right-1.5 w-12 sm:w-14" />
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            {/* 02. Duración y Modalidad */}
            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#A8541D]" />
                  <span className="text-sm font-semibold text-[#141413]">
                    02. Duración del reportaje o evento
                  </span>
                </div>
                <SegmentedControl
                  ariaLabel="Duración del alquiler para evento"
                  value={durationId}
                  onChange={(v) => setDurationId(v as EventDurationId)}
                  options={EVENT_PACKAGES.map((item) => ({
                    value: item.id,
                    label: item.label,
                    sublabel: `${item.basePriceEur} €`,
                  }))}
                />
                <p className="text-xs text-[#615D57]">{pkg.hoursLabel}</p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#A8541D]" />
                  <span className="text-sm font-semibold text-[#141413]">
                    03. Modalidad de servicio
                  </span>
                </div>
                <SegmentedControl
                  ariaLabel="Modalidad de alquiler para evento"
                  value={mode}
                  onChange={(v) => setMode(v as EventServiceMode)}
                  options={[
                    {
                      value: 'static',
                      label: 'Solo motocicleta',
                      sublabel: 'Exposición o sesión estática',
                    },
                    {
                      value: 'with-rider',
                      label: 'Con conductor profesional',
                      sublabel:
                        getPackageAllowanceEur(pkg) > 0
                          ? `+${pkg.riderSupplementEur} € + ${getPackageAllowanceEur(pkg)} € dietas`
                          : `+${pkg.riderSupplementEur} € especialista`,
                    },
                  ]}
                />

                {pilotAllowanceEur > 0 && (
                  <p className="text-xs text-[#A8541D] bg-[#FDF7E5] border border-[#A8541D]/25 rounded-lg px-3 py-2">
                    {pkg.allowanceFlatEur != null ? (
                      <>
                        Al durar más de 24 h con conductor (fin de semana completo), se añaden{' '}
                        <strong className="font-mono tabular-nums">{pilotAllowanceEur} €</strong> en
                        concepto de dietas piloto.
                      </>
                    ) : (
                      <>
                        Al durar más de 24 h con conductor, se añaden{' '}
                        <strong className="font-mono tabular-nums">
                          {EVENT_PILOT_DAILY_ALLOWANCE_EUR} €/día
                        </strong>{' '}
                        en concepto de dietas piloto ({pkg.allowanceDays} días ={' '}
                        <strong className="font-mono tabular-nums">{pilotAllowanceEur} €</strong>).
                      </>
                    )}
                  </p>
                )}
              </div>
            </div>

            {/* 04. Provincia del evento */}
            <div className="space-y-2">
              <span className="text-sm font-semibold text-[#141413] inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#A8541D]" />
                <span>04. Provincia del evento</span>
              </span>
              <div
                className="grid grid-cols-3 gap-2"
                role="radiogroup"
                aria-label="Provincia del evento"
              >
                {PROVINCES.map((p) => {
                  const active = province === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setProvince(p)}
                      className={`py-2.5 px-3 rounded-xl border text-center transition-all ${
                        active
                          ? 'border-[#141413] bg-white shadow-[0_2px_8px_rgba(20,20,19,0.08)]'
                          : 'border-black/10 bg-white/75 hover:border-black/25'
                      }`}
                    >
                      <span className="block text-xs font-semibold text-[#141413]">{p}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Botón de petición especial e ideas rápidas */}
            <div className="rounded-xl border border-[#FF6400]/45 bg-gradient-to-r from-[#FFF9F2] via-white to-[#FFF4E8] shadow-[0_6px_18px_rgba(255,100,0,0.08)] overflow-hidden">
              <button
                type="button"
                onClick={() => setSpecialRequestOpen((prev) => !prev)}
                aria-expanded={specialRequestOpen}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FFF5EA]/70 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-full bg-[#FF6400]/12 border border-[#FF6400]/30 text-[#FF6400] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-[#141413]">
                      ¿Sin carnet o con una idea especial? ¡Cuéntanosla!
                    </p>
                    <p className="text-[11px] text-[#615D57] mt-0.5">
                      Ruta de acompañante con piloto, sorpresa, placa personalizada, vestuario o lo
                      que imagines.
                    </p>
                  </div>
                </div>
                <span className="ideas-orange-cta px-3.5 py-1.5 rounded-full text-white text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <span>
                    {specialRequestNotes.trim()
                      ? 'Ideas añadidas'
                      : specialRequestOpen
                        ? 'Ocultar'
                        : 'Ideas / Contarnos'}
                  </span>
                  {specialRequestOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>

              {specialRequestOpen && (
                <div className="px-4 pb-4 pt-3 border-t border-[#FF6400]/15 bg-[#FAF9F6]/75 space-y-3">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#141413]">
                      Elige ideas rápidas con un clic (puedes combinar varias) o escribe la tuya:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {SPECIAL_REQUEST_IDEAS.map((idea) => {
                        const active = isSpecialIdeaActive(idea.note);
                        return (
                          <button
                            key={idea.id}
                            type="button"
                            onClick={() => toggleSpecialIdea(idea)}
                            aria-pressed={active}
                            className={`px-3 py-1.5 rounded-xl border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                              active
                                ? 'bg-[#141413] text-[#FAF9F6] border-[#141413] shadow-sm'
                                : 'bg-white text-[#141413] border-black/12 hover:border-[#FF6400]/60 hover:bg-[#FFF8F1]'
                            }`}
                          >
                            {active ? (
                              <Check className="w-3 h-3 text-[#FF7A1F] shrink-0" />
                            ) : (
                              <Sparkles className="w-3 h-3 text-[#FF6400] shrink-0" />
                            )}
                            <span>{idea.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={specialRequestNotes}
                    onChange={(e) => setSpecialRequestNotes(e.target.value)}
                    placeholder="Añade detalles o escribe cualquier idea propia (ej. ruta de acompañante sin carnet por la costa, llegada sorpresa a las 20:00 h, placa personalizada...)"
                    className="w-full p-3 rounded-xl bg-white border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#FF6400] focus:outline-none resize-none"
                  />
                </div>
              )}
            </div>

            {/* 05. Datos rápidos del evento y contacto */}
            <div className="space-y-2.5">
              <p className="text-sm font-semibold text-[#141413]">
                05. Fecha, lugar y contacto (rápido y sencillo)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <input
                    type="date"
                    aria-label="Fecha del evento"
                    value={eventDate}
                    min={formatIsoDate(new Date())}
                    onChange={(e) => {
                      setEventDate(e.target.value);
                      setFormError('');
                    }}
                    className={`w-full h-11 px-3 rounded-xl bg-white border text-sm font-mono tabular-nums text-[#141413] focus:outline-none ${
                      isEventDateBlocked
                        ? 'border-[#DC2626] bg-[#FEF2F2] focus:border-[#DC2626]'
                        : 'border-black/12 focus:border-[#A8541D]'
                    }`}
                  />
                  {eventDate && (
                    <p
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-1 ${
                        isEventDateBlocked ? 'text-[#B91C1C]' : 'text-[#15803D]'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isEventDateBlocked ? 'bg-[#DC2626]' : 'bg-[#15803D]'
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        {isEventDateBlocked ? 'No disponible' : 'Disponible'}
                      </span>
                    </p>
                  )}
                </div>
                <input
                  type="text"
                  aria-label="Lugar o finca del evento"
                  placeholder="Lugar o finca (ej. Altea / Murcia centro)"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  aria-label="Nombre de contacto"
                  placeholder="Tu nombre"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:outline-none"
                />
                <input
                  type="email"
                  aria-label="Correo electrónico"
                  placeholder="Email de contacto"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:outline-none"
                />
                <input
                  type="tel"
                  aria-label="Teléfono"
                  placeholder="Teléfono"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:outline-none"
                />
              </div>
            </div>

            {formError && (
              <p
                role="alert"
                className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
              >
                {formError}
              </p>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-black/8">
              <div className="space-y-0.5">
                <p className="text-xs text-[#615D57] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span>{pkg.label} ({baseEur} €)</span>
                  {riderEur > 0 && <span>· Conductor (+{riderEur} €)</span>}
                  {pilotAllowanceEur > 0 && (
                    <span>· Dietas piloto (+{pilotAllowanceEur} €)</span>
                  )}
                  <span>
                    · Desplaz. {province} (+{travelSurchargeEur} €)
                  </span>
                </p>
                <p className="text-xl font-mono font-semibold tabular-nums text-[#A8541D]">
                  Total: {totalEur} €
                </p>
              </div>
              <button
                type="submit"
                className="min-h-[48px] px-6 py-3 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Solicitar reserva de evento
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
