import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CalendarDays,
  Check,
  Clock,
  MapPin,
  Package,
  Sparkles,
  X,
} from 'lucide-react';
import {
  addBusinessDaysIso,
  getHotelsByProvince,
  getLuggagePackageById,
  getLuggagePackagePriceEur,
  HOTEL_PROVINCES,
  LUGGAGE_PACKAGES,
  LUGGAGE_PICKUP_TIME_SLOTS,
  LUGGAGE_RETURN_TIME_SLOTS,
  RECOMMENDED_HOTELS,
  toIsoDateLocal,
  validateLuggageTransitWindow,
} from '../data/catalog';
import {
  HotelProvince,
  LuggageDestinationType,
  LuggageShipmentBooking,
  LuggageShippingDetails,
  LuggageWeightId,
} from '../types';
import { SegmentedControl } from './AppleControls';
import { formatDateSpanish } from './DateRangeCalendar';

interface LuggageShippingModalProps {
  isOpen: boolean;
  mode: 'rental' | 'standalone';
  initialDetails: LuggageShippingDetails;
  minReturnDate?: string;
  onClose: () => void;
  onSaveForRental?: (details: LuggageShippingDetails) => void;
  onConfirmStandalone?: (booking: LuggageShipmentBooking, draftId?: string) => void;
  onOpenRentalWithLuggage?: (details: LuggageShippingDetails) => void;
}

const SPECIFICATION_QUICK_TAGS = [
  'Maleta rígida (Trolley)',
  'Bolsa de viaje blanda',
  'Recoger en portería / conserjería',
  'Llamar 15 min antes',
];

export const LuggageShippingModal: React.FC<LuggageShippingModalProps> = ({
  isOpen,
  mode,
  initialDetails,
  minReturnDate,
  onClose,
  onSaveForRental,
  onConfirmStandalone,
  onOpenRentalWithLuggage,
}) => {
  const todayIso = useMemo(() => toIsoDateLocal(new Date()), []);

  const [details, setDetails] = useState<LuggageShippingDetails>(initialDetails);
  const [formError, setFormError] = useState('');
  const [confirmedStandalone, setConfirmedStandalone] =
    useState<LuggageShipmentBooking | null>(null);
  const [draftId, setDraftId] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setDetails(initialDetails);
    setFormError('');
    setConfirmedStandalone(null);
    setDraftId(
      mode === 'standalone'
        ? `BORR-M-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.floor(
            10 + Math.random() * 90
          )}`
        : ''
    );
  }, [isOpen, initialDetails, mode]);

  const transitCheck = useMemo(
    () => validateLuggageTransitWindow(details.pickupDate, details.hotelDeliveryDate),
    [details.pickupDate, details.hotelDeliveryDate]
  );

  const isPickupInPast = details.pickupDate ? details.pickupDate < todayIso : false;

  const hotelsInProvince = useMemo(
    () => getHotelsByProvince(details.partnerProvince),
    [details.partnerProvince]
  );

  const selectedPartnerHotel = useMemo(
    () =>
      hotelsInProvince.find((h) => h.id === details.partnerHotelId) ||
      hotelsInProvince[0] ||
      RECOMMENDED_HOTELS[0],
    [hotelsInProvince, details.partnerHotelId]
  );

  const activePackage = useMemo(
    () => getLuggagePackageById(details.weightId),
    [details.weightId]
  );

  const currentPriceEur = useMemo(
    () => getLuggagePackagePriceEur(details.weightId, details.tripType),
    [details.weightId, details.tripType]
  );

  const buildLuggageDraftPayload = () => {
    if (mode !== 'standalone' || !draftId || confirmedStandalone) return null;
    const trimmedName = details.pickupContactName.trim();
    const trimmedPhone = details.pickupContactPhone.trim();
    if (!trimmedName || trimmedPhone.replace(/\D/g, '').length < 6) return null;

    const destinationLabel =
      details.destinationType === 'partner'
        ? `${selectedPartnerHotel.name} (${selectedPartnerHotel.province})`
        : details.externalHotelName.trim() || 'Hotel externo por definir';

    const tripLabel = details.tripType === 'round-trip' ? 'Ida y vuelta' : 'Solo ida';
    return {
      id: draftId,
      kind: 'luggage' as const,
      customerName: trimmedName,
      customerEmail: '',
      customerPhone: trimmedPhone,
      title: `Envío de maleta ${activePackage.weightKg} kg (${tripLabel})`,
      dateRangeLabel: details.pickupDate
        ? `Recogida ${formatDateSpanish(details.pickupDate)} (${details.pickupTimeSlot})`
        : 'Fecha por confirmar',
      hotelLabel: destinationLabel,
      abandonedStep: 'Envío de equipaje sin finalizar',
      totalEur: currentPriceEur,
      summaryText: `Envío de maleta no completado\nPaquete: ${activePackage.label} · ${tripLabel}\nRecogida: ${details.pickupAddress || 'Dirección pendiente'}, ${details.pickupCity || ''}\nHotel destino: ${destinationLabel}\nImporte estimado: ${currentPriceEur} €`,
    };
  };

  const sendLuggageDraft = () => {
    const payload = buildLuggageDraftPayload();
    if (!payload) return;
    void fetch('/api/bookings/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify(payload),
    }).catch(() => {});
  };

  const handleClose = () => {
    if (mode === 'standalone' && !confirmedStandalone) {
      sendLuggageDraft();
    }
    onClose();
  };

  useEffect(() => {
    if (!isOpen || mode !== 'standalone' || confirmedStandalone) return;
    const payload = buildLuggageDraftPayload();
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
    mode,
    confirmedStandalone,
    draftId,
    details,
    activePackage.weightKg,
    selectedPartnerHotel.id,
    currentPriceEur,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, mode, confirmedStandalone, draftId, details, currentPriceEur, onClose]);

  if (!isOpen) return null;

  const toggleSpecTag = (tag: string) => {
    const current = details.packageNotes.trim();
    if (current.toLowerCase().includes(tag.toLowerCase())) return;
    const next = current ? `${current} · ${tag}` : tag;
    setDetails((prev) => ({ ...prev, packageNotes: next }));
  };

  const handleAutoAdjustPickup = () => {
    if (!details.hotelDeliveryDate) return;
    const recommendedPickup = addBusinessDaysIso(details.hotelDeliveryDate, -2);
    if (recommendedPickup >= todayIso) {
      setDetails((prev) => ({ ...prev, pickupDate: recommendedPickup }));
      setFormError('');
    } else {
      const nextValidPickup = isPickupInPast
        ? addBusinessDaysIso(todayIso, 1)
        : details.pickupDate || todayIso;
      const nextValidDelivery = addBusinessDaysIso(nextValidPickup, 2);
      setDetails((prev) => ({
        ...prev,
        pickupDate: nextValidPickup,
        hotelDeliveryDate: nextValidDelivery,
      }));
      setFormError('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.pickupContactName.trim() || !details.pickupContactPhone.trim()) {
      setFormError('Indica el nombre y teléfono de la persona de contacto para la recogida.');
      return;
    }
    if (
      !details.pickupAddress.trim() ||
      !details.pickupPostalCode.trim() ||
      !details.pickupCity.trim()
    ) {
      setFormError('Completa la dirección de recogida, código postal y localidad.');
      return;
    }
    if (!details.pickupDate || !details.pickupTimeSlot) {
      setFormError('Selecciona la fecha y franja horaria de recogida de la maleta.');
      return;
    }
    if (isPickupInPast) {
      setFormError('La fecha de recogida no puede ser anterior a hoy.');
      return;
    }
    if (!transitCheck.isValid) {
      setFormError(
        transitCheck.reason ||
          'El envío requiere un mínimo de 2 días laborables sin festivos entre medias.'
      );
      return;
    }
    if (!details.packageNotes.trim()) {
      setFormError(
        'Especifica brevemente el tipo de maleta o indicaciones para el mensajero.'
      );
      return;
    }
    if (
      details.destinationType === 'external' &&
      (!details.externalHotelName.trim() || !details.externalHotelAddress.trim())
    ) {
      setFormError('Indica el nombre y la dirección completa del hotel de destino.');
      return;
    }

    setFormError('');
    const normalized: LuggageShippingDetails = {
      ...details,
      pickupContactName: details.pickupContactName.trim(),
      pickupContactPhone: details.pickupContactPhone.trim(),
      pickupAddress: details.pickupAddress.trim(),
      pickupPostalCode: details.pickupPostalCode.trim(),
      pickupCity: details.pickupCity.trim(),
      externalHotelName: details.externalHotelName.trim(),
      externalHotelAddress: details.externalHotelAddress.trim(),
      packageNotes: details.packageNotes.trim(),
      partnerHotelId: selectedPartnerHotel.id,
    };

    if (mode === 'rental') {
      onSaveForRental?.(normalized);
      onClose();
      return;
    }

    const destinationHotelName =
      normalized.destinationType === 'partner'
        ? selectedPartnerHotel.name
        : normalized.externalHotelName;
    const destinationAddress =
      normalized.destinationType === 'partner'
        ? `${selectedPartnerHotel.city} (${selectedPartnerHotel.province})`
        : normalized.externalHotelAddress;

    const booking: LuggageShipmentBooking = {
      id: `ML-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString(),
      shipping: normalized,
      destinationHotelName,
      destinationAddress,
      totalEur: currentPriceEur,
    };

    onConfirmStandalone?.(booking, draftId || undefined);
    setConfirmedStandalone(booking);
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#141413]/55 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="luggage-modal-title"
    >
      <div className="relative w-full max-w-3xl bg-[#FAF9F6] border border-black/12 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-black/8 bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Briefcase className="w-4 h-4 text-[#A8541D] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-[#A8541D] font-medium">
                Logística Puerta a Recepción · Desde 29 €
              </p>
              <h2
                id="luggage-modal-title"
                className="text-lg sm:text-xl font-serif font-semibold text-[#141413] truncate"
              >
                {confirmedStandalone
                  ? 'Envío de Maleta Organizado'
                  : 'Organizar Envío de Maleta'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar organizador de envío de maleta"
            className="h-9 w-9 rounded-full bg-[#F1EEE7] hover:bg-[#E5E0D5] flex items-center justify-center text-[#141413] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmedStandalone ? (
          <div className="p-6 sm:p-8 overflow-y-auto space-y-6 bg-[#FAF9F6]">
            <div className="flex items-start gap-4 p-5 rounded-xl bg-white border border-[#A8541D]/35 shadow-sm">
              <div className="h-10 w-10 rounded-full bg-[#141413] text-[#FAF9F6] flex items-center justify-center shrink-0">
                <Check className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-xs font-mono tabular-nums text-[#A8541D]">
                  Referencia {confirmedStandalone.id} · Recogida programada
                </p>
                <h3 className="text-lg font-semibold text-[#141413] mt-0.5">
                  Hemos registrado tu envío de equipaje ({activePackage.weightKg} kg)
                </h3>
                <p className="text-sm text-[#615D57] mt-1">
                  Pasaremos a recoger tu bulto el{' '}
                  <strong className="text-[#141413]">
                    {formatDateSpanish(confirmedStandalone.shipping.pickupDate)}
                  </strong>{' '}
                  en la franja{' '}
                  <strong className="text-[#141413]">
                    {confirmedStandalone.shipping.pickupTimeSlot}
                  </strong>{' '}
                  para entregarlo en{' '}
                  <strong className="text-[#141413]">
                    {confirmedStandalone.destinationHotelName}
                  </strong>
                  .
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-black/10 divide-y divide-black/8 text-sm">
              <div className="flex items-center justify-between px-5 py-3">
                <span className="text-[#615D57]">Paquete y modalidad</span>
                <span className="font-semibold text-[#141413]">
                  {activePackage.label} ·{' '}
                  {confirmedStandalone.shipping.tripType === 'round-trip'
                    ? 'Ida y vuelta'
                    : 'Solo ida'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-5 py-3">
                <span className="text-[#615D57]">Recogida en origen</span>
                <span className="text-right text-[#141413]">
                  {confirmedStandalone.shipping.pickupAddress},{' '}
                  {confirmedStandalone.shipping.pickupPostalCode}{' '}
                  {confirmedStandalone.shipping.pickupCity}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-5 py-3">
                <span className="text-[#615D57]">Entrega prevista en hotel</span>
                <span className="text-right text-[#141413]">
                  {formatDateSpanish(confirmedStandalone.shipping.hotelDeliveryDate)} ·{' '}
                  {confirmedStandalone.destinationHotelName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-5 py-3">
                <span className="text-[#615D57]">Especificaciones</span>
                <span className="text-right text-xs text-[#57534E]">
                  {confirmedStandalone.shipping.packageNotes}
                </span>
              </div>
              <div className="flex items-center justify-between px-5 py-4 bg-[#F6F4EF]">
                <span className="font-semibold text-[#141413]">Total del envío</span>
                <span className="text-lg font-mono font-semibold tabular-nums text-[#A8541D]">
                  {confirmedStandalone.totalEur} €
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-end gap-3">
              {onOpenRentalWithLuggage && (
                <button
                  type="button"
                  onClick={() => {
                    const saved = confirmedStandalone.shipping;
                    onClose();
                    onOpenRentalWithLuggage(saved);
                  }}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-full border border-[#141413]/20 bg-white hover:bg-[#EFECE4] text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Añadir moto y hotel a este envío</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#A8541D]" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-full bg-[#141413] text-[#FAF9F6] text-xs font-semibold hover:bg-[#2B2927] transition-colors"
              >
                Listo, volver a la web
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Minimum 2 business days without holidays notice */}
              <div className="rounded-xl bg-[#FDF7E5] border border-[#A8541D]/30 p-4 flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-[#A8541D] shrink-0 mt-0.5" />
                <div className="text-xs text-[#141413] leading-relaxed">
                  <p className="font-semibold">
                    Plazo logístico mínimo: 2 días laborables completos sin festivos entre medias
                  </p>
                  <p className="text-[#57534E] mt-0.5">
                    Para garantizar que tu maleta llegue a recepción antes que tú, la recogida debe
                    hacerse con al menos <strong>2 días laborables</strong> de antelación respecto
                    a la llegada al hotel (no cuentan sábados, domingos ni festivos nacionales o
                    locales).
                  </p>
                </div>
              </div>

              {/* 1. Package tiers: 10, 20 (Recommended), 30 kg & Trip type */}
              <section className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#A8541D]" />
                    <h3 className="text-sm font-semibold text-[#141413]">
                      01. Elige el paquete de peso y trayecto
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-[#615D57]">
                    Desde 29 € solo ida · 58 € ida y vuelta (10 kg)
                  </span>
                </div>

                <SegmentedControl
                  ariaLabel="Trayecto del envío de equipaje"
                  value={details.tripType}
                  onChange={(v) =>
                    setDetails((prev) => ({
                      ...prev,
                      tripType: v as 'one-way' | 'round-trip',
                    }))
                  }
                  options={[
                    {
                      value: 'one-way',
                      label: 'Solo ida al hotel',
                      sublabel: 'Desde 29 € (10 kg)',
                    },
                    {
                      value: 'round-trip',
                      label: 'Ida y vuelta',
                      sublabel: 'Desde 58 € (10 kg)',
                    },
                  ]}
                />

                <div
                  className="grid grid-cols-1 sm:grid-cols-3 gap-3"
                  role="radiogroup"
                  aria-label="Paquetes de peso de equipaje"
                >
                  {LUGGAGE_PACKAGES.map((pkg) => {
                    const isSelected = details.weightId === pkg.id;
                    const activePrice =
                      details.tripType === 'round-trip'
                        ? pkg.roundTripPriceEur
                        : pkg.oneWayPriceEur;
                    const pricePerKg = (activePrice / pkg.weightKg)
                      .toFixed(2)
                      .replace('.', ',');

                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() =>
                          setDetails((prev) => ({
                            ...prev,
                            weightId: pkg.id as LuggageWeightId,
                          }))
                        }
                        className={`relative text-left rounded-xl p-4 border transition-all flex flex-col justify-between gap-3 ${
                          isSelected
                            ? 'border-[#141413] bg-white shadow-[0_4px_14px_rgba(20,20,19,0.1)] ring-1 ring-[#141413]/15'
                            : pkg.recommended
                              ? 'border-[#A8541D]/45 bg-[#FDF7E5]/55 hover:border-[#A8541D]'
                              : 'border-black/10 bg-white hover:border-black/25'
                        }`}
                      >
                        {pkg.recommended && (
                          <span className="inline-flex items-center gap-1 self-start px-2.5 py-0.5 rounded-full bg-[#A8541D] text-[#FAF9F6] text-[10px] font-semibold">
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>{pkg.badgeLabel}</span>
                          </span>
                        )}

                        <div className="space-y-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-base font-serif font-semibold text-[#141413]">
                              {pkg.weightKg} kg
                            </span>
                            <span className="text-lg font-mono font-semibold tabular-nums text-[#A8541D]">
                              {activePrice} €
                            </span>
                          </div>
                          <p className="text-[11px] text-[#57534E] leading-snug">
                            {pkg.subtitle}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-black/8 flex items-center justify-between text-[10px] text-[#615D57] font-mono tabular-nums">
                          <span>{pkg.dimensionsHint}</span>
                          <span className="text-[#141413] font-semibold">
                            {pricePerKg} €/kg
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 2. Pickup details: Contact, Address, Date, Time Slot & Specifications */}
              <section className="rounded-2xl bg-white border border-black/10 p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-[#A8541D]" />
                  <h3 className="text-sm font-semibold text-[#141413]">
                    02. Datos de recogida, fecha, hora y especificaciones
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="luggage-contact-name"
                      className="text-xs font-medium text-[#141413]"
                    >
                      Persona de contacto en recogida *
                    </label>
                    <input
                      id="luggage-contact-name"
                      type="text"
                      placeholder="Nombre y apellidos"
                      value={details.pickupContactName}
                      onChange={(e) =>
                        setDetails((prev) => ({
                          ...prev,
                          pickupContactName: e.target.value,
                        }))
                      }
                      className="w-full h-10 px-3.5 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="luggage-contact-phone"
                      className="text-xs font-medium text-[#141413]"
                    >
                      Teléfono de contacto para el mensajero *
                    </label>
                    <input
                      id="luggage-contact-phone"
                      type="tel"
                      placeholder="600 000 000"
                      value={details.pickupContactPhone}
                      onChange={(e) =>
                        setDetails((prev) => ({
                          ...prev,
                          pickupContactPhone: e.target.value,
                        }))
                      }
                      className="w-full h-10 px-3.5 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-6 space-y-1">
                    <label
                      htmlFor="luggage-pickup-address"
                      className="text-xs font-medium text-[#141413]"
                    >
                      Dirección exacta de recogida (calle, nº, piso/puerta) *
                    </label>
                    <input
                      id="luggage-pickup-address"
                      type="text"
                      placeholder="Ej.: Avda. Maisonnave 24, 3º B"
                      value={details.pickupAddress}
                      onChange={(e) =>
                        setDetails((prev) => ({
                          ...prev,
                          pickupAddress: e.target.value,
                        }))
                      }
                      className="w-full h-10 px-3.5 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label
                      htmlFor="luggage-pickup-cp"
                      className="text-xs font-medium text-[#141413]"
                    >
                      Código postal *
                    </label>
                    <input
                      id="luggage-pickup-cp"
                      type="text"
                      placeholder="03003"
                      value={details.pickupPostalCode}
                      onChange={(e) =>
                        setDetails((prev) => ({
                          ...prev,
                          pickupPostalCode: e.target.value,
                        }))
                      }
                      className="w-full h-10 px-3 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm font-mono text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-4 space-y-1">
                    <label
                      htmlFor="luggage-pickup-city"
                      className="text-xs font-medium text-[#141413]"
                    >
                      Localidad y provincia *
                    </label>
                    <input
                      id="luggage-pickup-city"
                      type="text"
                      placeholder="Alicante / Valencia / Madrid..."
                      value={details.pickupCity}
                      onChange={(e) =>
                        setDetails((prev) => ({
                          ...prev,
                          pickupCity: e.target.value,
                        }))
                      }
                      className="w-full h-10 px-3.5 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Pickup Date, Pickup Time Slot, Hotel Delivery Date */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="space-y-1">
                    <label
                      htmlFor="luggage-pickup-date"
                      className="text-xs font-medium text-[#141413]"
                    >
                      Fecha de recogida (día laborable) *
                    </label>
                    <input
                      id="luggage-pickup-date"
                      type="date"
                      min={todayIso}
                      value={details.pickupDate}
                      onChange={(e) =>
                        setDetails((prev) => ({ ...prev, pickupDate: e.target.value }))
                      }
                      className="w-full h-10 px-3 rounded-xl bg-[#FAF9F6] border border-black/12 text-xs font-mono text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="luggage-pickup-slot"
                      className="flex items-center gap-1 text-xs font-medium text-[#141413]"
                    >
                      <Clock className="w-3.5 h-3.5 text-[#A8541D]" />
                      <span>Hora de recogida *</span>
                    </label>
                    <select
                      id="luggage-pickup-slot"
                      value={details.pickupTimeSlot}
                      onChange={(e) =>
                        setDetails((prev) => ({
                          ...prev,
                          pickupTimeSlot: e.target.value,
                        }))
                      }
                      className="w-full h-10 px-3 rounded-xl bg-[#FAF9F6] border border-black/12 text-xs font-mono text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                    >
                      {LUGGAGE_PICKUP_TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot} h
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="luggage-delivery-date"
                      className="text-xs font-medium text-[#141413]"
                    >
                      Fecha necesaria en el hotel *
                    </label>
                    <input
                      id="luggage-delivery-date"
                      type="date"
                      min={todayIso}
                      value={details.hotelDeliveryDate}
                      onChange={(e) =>
                        setDetails((prev) => ({
                          ...prev,
                          hotelDeliveryDate: e.target.value,
                        }))
                      }
                      className="w-full h-10 px-3 rounded-xl bg-[#FAF9F6] border border-black/12 text-xs font-mono text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Business Days Live Validation Feedback */}
                <div
                  className={`rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                    !isPickupInPast && transitCheck.isValid
                      ? 'bg-[#F0FDF4] border-[#15803D]/25 text-[#14532D]'
                      : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                  }`}
                >
                  <div>
                    {isPickupInPast ? (
                      <p>La fecha de recogida no puede ser anterior a hoy.</p>
                    ) : transitCheck.isValid ? (
                      <p>
                        <strong>Plazo válido:</strong> {transitCheck.businessDaysCount} días
                        laborables sin festivos entre medias
                        {transitCheck.nonBusinessNotes.length > 0
                          ? ` (se excluyen: ${transitCheck.nonBusinessNotes.join(', ')})`
                          : ''}
                        .
                      </p>
                    ) : (
                      <p>
                        <strong>Plazo insuficiente:</strong> {transitCheck.reason}
                        {transitCheck.nonBusinessNotes.length > 0
                          ? ` Días no laborables detectados: ${transitCheck.nonBusinessNotes.join(
                              ', '
                            )}.`
                          : ''}
                      </p>
                    )}
                  </div>

                  {(isPickupInPast || !transitCheck.isValid) && (
                    <button
                      type="button"
                      onClick={handleAutoAdjustPickup}
                      className="px-3 py-1.5 rounded-full bg-[#141413] text-[#FAF9F6] text-[11px] font-semibold whitespace-nowrap shrink-0 hover:bg-[#2B2927] transition-colors"
                    >
                      Ajustar plazo válido
                    </button>
                  )}
                </div>

                {/* Round-trip return pickup details */}
                {details.tripType === 'round-trip' && (
                  <div className="rounded-xl bg-[#F6F4EF] border border-black/8 p-3.5 space-y-2.5">
                    <p className="text-xs font-semibold text-[#141413]">
                      Recogida de vuelta en recepción del hotel
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="luggage-return-date"
                          className="text-[11px] font-medium text-[#57534E]"
                        >
                          Fecha de recogida en el hotel
                        </label>
                        <input
                          id="luggage-return-date"
                          type="date"
                          min={minReturnDate || details.hotelDeliveryDate || todayIso}
                          value={details.returnPickupDate || details.hotelDeliveryDate}
                          onChange={(e) =>
                            setDetails((prev) => ({
                              ...prev,
                              returnPickupDate: e.target.value,
                            }))
                          }
                          className="w-full h-9 px-3 rounded-lg bg-white border border-black/12 text-xs font-mono text-[#141413] focus:border-[#A8541D] focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="luggage-return-slot"
                          className="text-[11px] font-medium text-[#57534E]"
                        >
                          Hora de recogida en recepción
                        </label>
                        <select
                          id="luggage-return-slot"
                          value={details.returnPickupTimeSlot || LUGGAGE_RETURN_TIME_SLOTS[0]}
                          onChange={(e) =>
                            setDetails((prev) => ({
                              ...prev,
                              returnPickupTimeSlot: e.target.value,
                            }))
                          }
                          className="w-full h-9 px-3 rounded-lg bg-white border border-black/12 text-xs font-mono text-[#141413] focus:border-[#A8541D] focus:outline-none"
                        >
                          {LUGGAGE_RETURN_TIME_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot} h
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* Package & pickup specifications */}
                <div className="space-y-2">
                  <label
                    htmlFor="luggage-notes"
                    className="block text-xs font-medium text-[#141413]"
                  >
                    Especificar tipo de maleta, peso aproximado o instrucciones de recogida *
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SPECIFICATION_QUICK_TAGS.map((tag) => {
                      const added = details.packageNotes
                        .toLowerCase()
                        .includes(tag.toLowerCase());
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleSpecTag(tag)}
                          className={`px-2.5 py-1 rounded-full text-[11px] border transition-colors ${
                            added
                              ? 'bg-[#141413] text-[#FAF9F6] border-[#141413]'
                              : 'bg-[#FAF9F6] text-[#57534E] border-black/12 hover:border-black/30'
                          }`}
                        >
                          + {tag}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    id="luggage-notes"
                    rows={2}
                    placeholder="Ej.: Maleta trolley mediana (~16 kg), timbre 3ºB, si no respondo entregar al portero."
                    value={details.packageNotes}
                    onChange={(e) =>
                      setDetails((prev) => ({ ...prev, packageNotes: e.target.value }))
                    }
                    className="w-full p-3 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none resize-none"
                  />
                </div>
              </section>

              {/* 3. Destination hotel */}
              <section className="rounded-2xl bg-white border border-black/10 p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#A8541D]" />
                  <h3 className="text-sm font-semibold text-[#141413]">
                    03. Hotel de destino para entregar el equipaje
                  </h3>
                </div>

                <SegmentedControl
                  ariaLabel="Tipo de hotel de destino para el equipaje"
                  value={details.destinationType}
                  onChange={(v) =>
                    setDetails((prev) => ({
                      ...prev,
                      destinationType: v as LuggageDestinationType,
                    }))
                  }
                  options={[
                    {
                      value: 'partner',
                      label: 'Hotel de los nuestros',
                      sublabel: 'Alicante · Murcia · Valencia · Granada · Almería · Albacete',
                    },
                    {
                      value: 'external',
                      label: 'Otro hotel reservado',
                      sublabel: 'Nombre y dirección manual',
                    },
                  ]}
                />

                {details.destinationType === 'partner' ? (
                  <div className="space-y-2.5">
                    <SegmentedControl
                      ariaLabel="Provincia del hotel colaborador"
                      value={details.partnerProvince}
                      onChange={(v) => {
                        const nextProv = v as HotelProvince;
                        const firstHotel = getHotelsByProvince(nextProv)[0];
                        setDetails((prev) => ({
                          ...prev,
                          partnerProvince: nextProv,
                          partnerHotelId: firstHotel?.id || prev.partnerHotelId,
                        }));
                      }}
                      options={HOTEL_PROVINCES.map((p) => ({
                        value: p,
                        label: p,
                      }))}
                    />
                    {hotelsInProvince.length > 1 && (
                      <div className="flex flex-wrap gap-1.5">
                        {hotelsInProvince.map((h) => {
                          const active = selectedPartnerHotel.id === h.id;
                          return (
                            <button
                              key={h.id}
                              type="button"
                              onClick={() =>
                                setDetails((prev) => ({ ...prev, partnerHotelId: h.id }))
                              }
                              className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors ${
                                active
                                  ? 'bg-[#141413] text-[#FAF9F6] border-[#141413]'
                                  : 'bg-[#FAF9F6] text-[#57534E] border-black/12 hover:border-black/30'
                              }`}
                            >
                              {h.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <p className="text-xs text-[#615D57]">
                      Entrega en recepción de{' '}
                      <strong className="text-[#141413]">{selectedPartnerHotel.name}</strong> (
                      {selectedPartnerHotel.city}).
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 pt-1">
                    <input
                      type="text"
                      placeholder="Nombre del hotel *"
                      value={details.externalHotelName}
                      onChange={(e) =>
                        setDetails((prev) => ({
                          ...prev,
                          externalHotelName: e.target.value,
                        }))
                      }
                      className="w-full h-10 px-3.5 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Dirección completa del hotel (calle, localidad y CP) *"
                      value={details.externalHotelAddress}
                      onChange={(e) =>
                        setDetails((prev) => ({
                          ...prev,
                          externalHotelAddress: e.target.value,
                        }))
                      }
                      className="w-full h-10 px-3.5 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}
              </section>

              {formError && (
                <p
                  role="alert"
                  className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-2.5"
                >
                  {formError}
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-white border-t border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-[#615D57]">
                <span className="font-semibold text-[#141413]">
                  {activePackage.label}
                  {activePackage.recommended ? ' (Recomendado)' : ''}
                </span>{' '}
                · {details.tripType === 'round-trip' ? 'Ida y vuelta' : 'Solo ida'} ·{' '}
                <strong className="font-mono text-[#A8541D]">{currentPriceEur} €</strong>
              </div>
              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2.5 rounded-full text-xs font-medium text-[#615D57] hover:text-[#141413] transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {mode === 'rental'
                      ? `Guardar datos de envío · ${currentPriceEur} €`
                      : `Confirmar envío de maleta · ${currentPriceEur} €`}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
