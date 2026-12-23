import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Landmark,
  MapPin,
  Minus,
  Plus,
  RotateCw,
  Shield,
  Smartphone,
  Upload,
} from 'lucide-react';
import {
  calculateRentalDepositEur,
  COMPLIMENTARY_GEAR_IDS,
  DEFAULT_COMPLIMENTARY_GEAR,
  formatEurAmount,
  getHotelBookingUrl,
  getHotelsByProvince,
  getLuggagePackageById,
  getMotorcycleDayPriceEur,
  getWhatsAppUrl,
  HOTEL_PROVINCES,
  LONG_RENTAL_DEPOSIT_EUR,
  LUGGAGE_PACKAGES,
  MAX_DAYS_WITHOUT_DEPOSIT,
  SAFETY_GEAR_CATALOG,
} from '../data/catalog';
import {
  HotelOption,
  HotelProvince,
  HotelSelectionMode,
  LuggageShippingDetails,
  LuggageWeightId,
  Motorcycle,
  PaymentMethod,
  SelectedGearEntry,
} from '../types';
import { AppleSwitch, SegmentedControl } from './AppleControls';
import { AppleScrollWheel, WheelOption } from './AppleScrollWheel';
import { addDaysIso, formatDateSpanish, formatIsoDate, parseIsoDate } from './DateRangeCalendar';
import { DocumentationWithPreviews } from './ExperienceContractModal';
import { SafeImage, WhatsAppOfficialIcon } from './HarleyLogo';

export type GuidedStepId = 'dates' | 'hours' | 'gear' | 'hotel' | 'checkout';

interface GuidedReservationWizardProps {
  todayIso: string;
  rentalTimeSlots: string[];
  motorcycles: Motorcycle[];
  selectedBike: Motorcycle;
  onSelectBike: (bike: Motorcycle) => void;
  selectedDates: string[];
  blockedDates?: string[];
  onChangeSelectedDates: (dates: string[]) => void;
  pickupTime: string;
  returnTime: string;
  onConfirmHours: (pickup: string, ret: string) => void;
  selectedGearItems: SelectedGearEntry[];
  onChangeSelectedGearItems: React.Dispatch<React.SetStateAction<SelectedGearEntry[]>>;
  isEscapadaMode: boolean;
  gearPricing: {
    totalUnits: number;
    hasComplimentaryPack: boolean;
    netTotalEur: number;
  };
  hotelMode: HotelSelectionMode | null;
  onSelectHotelMode: (mode: HotelSelectionMode) => void;
  hotelProvince: HotelProvince;
  onChangeHotelProvince: (prov: HotelProvince) => void;
  selectedHotelId: string;
  onSelectHotelId: (id: string) => void;
  activeHotel: HotelOption | null;
  ownHotelName: string;
  onChangeOwnHotelName: (val: string) => void;
  ownHotelAddress: string;
  onChangeOwnHotelAddress: (val: string) => void;
  needsLuggage: boolean;
  onToggleNeedsLuggage: (next: boolean) => void;
  luggageShipping: LuggageShippingDetails;
  onChangeLuggageShipping: React.Dispatch<React.SetStateAction<LuggageShippingDetails>>;
  isLuggagePickupComplete: boolean;
  luggageTransitStatus: { isValid: boolean; reason?: string };
  onOpenLuggageModal: () => void;
  luggageSubtotal: number;
  luggagePartnerHotel: HotelOption;
  rentalDays: number;
  hotelNights: number;
  bikeSubtotal: number;
  gearSubtotal: number;
  hotelSubtotal: number;
  depositEur: number;
  totalEur: number;
  customerName: string;
  onChangeCustomerName: (v: string) => void;
  customerEmail: string;
  onChangeCustomerEmail: (v: string) => void;
  customerPhone: string;
  onChangeCustomerPhone: (v: string) => void;
  licenseNumber: string;
  onChangeLicenseNumber: (v: string) => void;
  documentation: DocumentationWithPreviews;
  driverUploadedCount: number;
  companionUploadedCount: number;
  isDriverDocsComplete: boolean;
  hasReadFullContract: boolean;
  contractAccepted: boolean;
  onToggleContractAccepted: (v: boolean) => void;
  onOpenContractModal: () => void;
  requiresHotelConfirmation: boolean;
  hotelReservationConfirmed: boolean;
  onToggleHotelReservationConfirmed: (v: boolean) => void;
  hotelWebsiteVisited: boolean;
  onMarkHotelWebsiteVisited: () => void;
  selectedPaymentMethod: PaymentMethod;
  onSelectPaymentMethod: (m: PaymentMethod) => void;
  paypalPaymentCode: string;
  onChangePaypalPaymentCode: (v: string) => void;
  paymentConfirmed: boolean;
  onTogglePaymentConfirmed: (v: boolean) => void;
  paymentConfig: {
    bizumPhone: string;
    paypalUrl: string;
    paypalAccount: string;
    bankIban: string;
    bankIbanIsSample: boolean;
    bankBeneficiary: string;
  };
  paypalCheckoutHref: string;
  paypalRecipientEmail: string;
  copiedPaymentField: string;
  onCopyPaymentField: (key: string, text: string) => void;
  canFinalizePayment: boolean;
  isSubmittingBooking: boolean;
  formError: string;
  onClearFormError: () => void;
  onSetFormError: (msg: string) => void;
  onOpenLegal?: (tab: 'aviso' | 'privacidad') => void;
}

const MONTHS_SHORT_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const MONTHS_FULL_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const WEEKDAYS_FULL_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

const GUIDED_STEPS: Array<{ id: GuidedStepId; number: string; label: string }> = [
  { id: 'dates', number: '01', label: 'Fecha' },
  { id: 'hours', number: '02', label: 'Hora' },
  { id: 'gear', number: '03', label: 'Seguridad' },
  { id: 'hotel', number: '04', label: 'Hoteles' },
  { id: 'checkout', number: '05', label: 'Datos y Pago' },
];

export const GuidedReservationWizard: React.FC<GuidedReservationWizardProps> = ({
  todayIso,
  rentalTimeSlots,
  motorcycles,
  selectedBike,
  onSelectBike,
  selectedDates,
  blockedDates = [],
  onChangeSelectedDates,
  pickupTime,
  returnTime,
  onConfirmHours,
  selectedGearItems,
  onChangeSelectedGearItems,
  isEscapadaMode,
  gearPricing,
  hotelMode,
  onSelectHotelMode,
  hotelProvince,
  onChangeHotelProvince,
  selectedHotelId,
  onSelectHotelId,
  activeHotel,
  ownHotelName,
  onChangeOwnHotelName,
  ownHotelAddress,
  onChangeOwnHotelAddress,
  needsLuggage,
  onToggleNeedsLuggage,
  luggageShipping,
  onChangeLuggageShipping,
  isLuggagePickupComplete,
  luggageTransitStatus,
  onOpenLuggageModal,
  luggageSubtotal,
  luggagePartnerHotel,
  rentalDays,
  hotelNights,
  bikeSubtotal,
  gearSubtotal,
  hotelSubtotal,
  depositEur,
  totalEur,
  customerName,
  onChangeCustomerName,
  customerEmail,
  onChangeCustomerEmail,
  customerPhone,
  onChangeCustomerPhone,
  licenseNumber,
  onChangeLicenseNumber,
  documentation,
  driverUploadedCount,
  companionUploadedCount,
  isDriverDocsComplete,
  hasReadFullContract,
  contractAccepted,
  onToggleContractAccepted,
  onOpenContractModal,
  requiresHotelConfirmation,
  hotelReservationConfirmed,
  onToggleHotelReservationConfirmed,
  hotelWebsiteVisited,
  onMarkHotelWebsiteVisited,
  selectedPaymentMethod,
  onSelectPaymentMethod,
  paypalPaymentCode,
  onChangePaypalPaymentCode,
  paymentConfirmed,
  onTogglePaymentConfirmed,
  paymentConfig,
  paypalCheckoutHref,
  paypalRecipientEmail,
  copiedPaymentField,
  onCopyPaymentField,
  canFinalizePayment,
  isSubmittingBooking,
  formError,
  onClearFormError,
  onSetFormError,
  onOpenLegal,
}) => {
  const [activeStep, setActiveStep] = useState<GuidedStepId>('dates');

  // Local Apple wheel state initialized from any existing date or starting from today
  const initialDateParts = useMemo(() => {
    const baseIso = selectedDates.length > 0 ? [...selectedDates].sort()[0] : todayIso;
    const d = parseIsoDate(baseIso);
    return {
      day: String(d.getDate()).padStart(2, '0'),
      month: String(d.getMonth() + 1).padStart(2, '0'),
      duration: String(Math.max(1, Math.min(21, selectedDates.length || 2))),
    };
  }, []);

  const [wheelDay, setWheelDay] = useState<string>(initialDateParts.day);
  const [wheelMonth, setWheelMonth] = useState<string>(initialDateParts.month);
  const [wheelDuration, setWheelDuration] = useState<string>(initialDateParts.duration);

  const [wheelPickupTime, setWheelPickupTime] = useState<string>(pickupTime || '10:00');
  const [wheelReturnTime, setWheelReturnTime] = useState<string>(returnTime || '10:00');

  // Explicit user confirmation flags per guided step (triggers intermittent prompt until confirmed)
  const [datesStepConfirmed, setDatesStepConfirmed] = useState<boolean>(selectedDates.length > 0);
  const [hoursStepConfirmed, setHoursStepConfirmed] = useState<boolean>(
    Boolean(pickupTime && returnTime)
  );
  const [gearStepConfirmed, setGearStepConfirmed] = useState<boolean>(selectedGearItems.length > 0);
  const [hotelStepConfirmed, setHotelStepConfirmed] = useState<boolean>(hotelMode !== null);

  // Local UI state for hotel card carousels and gear back views
  const [flippedGearIds, setFlippedGearIds] = useState<Record<string, boolean>>({});
  const [hotelPhotoIndices, setHotelPhotoIndices] = useState<Record<string, number>>({});
  const [stepNotice, setStepNotice] = useState<string>('');

  const todayDateObj = useMemo(() => parseIsoDate(todayIso), [todayIso]);
  const currentYear = todayDateObj.getFullYear();

  const dayOptions: WheelOption[] = useMemo(
    () =>
      Array.from({ length: 31 }, (_, i) => {
        const val = String(i + 1).padStart(2, '0');
        return { value: val, label: val };
      }),
    []
  );

  const monthOptions: WheelOption[] = useMemo(
    () =>
      MONTHS_SHORT_ES.map((mName, idx) => ({
        value: String(idx + 1).padStart(2, '0'),
        label: mName,
      })),
    []
  );

  const resolvedStartIso = useMemo(() => {
    const y = currentYear;
    const m = Number(wheelMonth) || 1;
    const maxDays = new Date(y, m, 0).getDate();
    const d = Math.min(Number(wheelDay) || 1, maxDays);
    return formatIsoDate(new Date(y, m - 1, d));
  }, [wheelMonth, wheelDay, currentYear]);

  const isStartDateInPast = resolvedStartIso < todayIso;

  const durationNum = Math.max(1, Number(wheelDuration) || 1);

  const durationOptions: WheelOption[] = useMemo(
    () =>
      Array.from({ length: 21 }, (_, idx) => {
        const days = idx + 1;
        const endIsoPreview = addDaysIso(resolvedStartIso, days - 1);
        const endObj = parseIsoDate(endIsoPreview);
        const endLabel = `${endObj.getDate()} ${MONTHS_SHORT_ES[endObj.getMonth()].toLowerCase()}`;
        return {
          value: String(days),
          label: `${days} ${days === 1 ? 'día' : 'días'}`,
          sublabel: days === 1 ? 'Mismo día (24 h)' : `hasta ${endLabel}`,
        };
      }),
    [resolvedStartIso]
  );

  const timeWheelOptions: WheelOption[] = useMemo(
    () =>
      rentalTimeSlots.map((slot) => ({
        value: slot,
        label: `${slot} h`,
      })),
    [rentalTimeSlots]
  );

  const previewDateRange = useMemo(
    () => Array.from({ length: durationNum }, (_, i) => addDaysIso(resolvedStartIso, i)),
    [resolvedStartIso, durationNum]
  );

  const blockedDatesSet = useMemo(() => new Set(blockedDates), [blockedDates]);

  const previewBlockedDates = useMemo(
    () => previewDateRange.filter((iso) => blockedDatesSet.has(iso)),
    [previewDateRange, blockedDatesSet]
  );

  const previewStartFormatted = useMemo(() => {
    const d = parseIsoDate(resolvedStartIso);
    return `${WEEKDAYS_FULL_ES[d.getDay()]} ${d.getDate()} de ${MONTHS_FULL_ES[d.getMonth()]} de ${d.getFullYear()}`;
  }, [resolvedStartIso]);

  const previewEndIso = previewDateRange[previewDateRange.length - 1] || resolvedStartIso;

  const previewEndFormatted = useMemo(() => {
    const d = parseIsoDate(previewEndIso);
    return `${WEEKDAYS_FULL_ES[d.getDay()]} ${d.getDate()} de ${MONTHS_FULL_ES[d.getMonth()]} de ${d.getFullYear()}`;
  }, [previewEndIso]);

  const previewBikeTotalEur = useMemo(
    () =>
      Math.round(
        previewDateRange.reduce(
          (sum, iso) => sum + getMotorcycleDayPriceEur(selectedBike, iso, isEscapadaMode),
          0
        ) * 100
      ) / 100,
    [previewDateRange, selectedBike, isEscapadaMode]
  );

  useEffect(() => {
    setStepNotice('');
    onClearFormError();
  }, [activeStep]);

  const jumpToTodayWheel = () => {
    const t = parseIsoDate(todayIso);
    setWheelDay(String(t.getDate()).padStart(2, '0'));
    setWheelMonth(String(t.getMonth() + 1).padStart(2, '0'));
    setDatesStepConfirmed(false);
    setStepNotice('');
  };

  const handleConfirmDatesStep = () => {
    if (isStartDateInPast) {
      setStepNotice(
        'La fecha de la ruleta es anterior a hoy. Gira hacia delante o pulsa «Empezar desde hoy».'
      );
      return;
    }
    if (previewBlockedDates.length > 0) {
      setStepNotice(
        'Las fechas seleccionadas incluyen días no disponibles. Elige un tramo disponible en la ruleta.'
      );
      return;
    }
    onChangeSelectedDates(previewDateRange);
    setDatesStepConfirmed(true);
    setStepNotice('');
    onClearFormError();
    setActiveStep('hours');
  };

  const handleConfirmHoursStep = () => {
    if (!wheelPickupTime || !wheelReturnTime) {
      setStepNotice('Elige tanto la hora de recogida como la hora de entrega en las ruletas.');
      return;
    }
    onConfirmHours(wheelPickupTime, wheelReturnTime);
    setHoursStepConfirmed(true);
    setStepNotice('');
    onClearFormError();
    setActiveStep('gear');
  };

  const applyGearPreset = (preset: 'complimentary' | 'sena-duo' | 'none') => {
    if (preset === 'none') {
      onChangeSelectedGearItems([]);
    } else if (preset === 'complimentary') {
      onChangeSelectedGearItems(DEFAULT_COMPLIMENTARY_GEAR);
    } else {
      onChangeSelectedGearItems([
        { itemId: 'casco-sena-intercom', quantity: 2, size: 'L' },
        { itemId: 'guantes-degend-piel', quantity: 2, size: '' },
      ]);
    }
    setGearStepConfirmed(false);
    setStepNotice('');
  };

  const updateGearQty = (itemId: string, delta: number, defaultSize: string) => {
    onChangeSelectedGearItems((prev) => {
      const existing = prev.find((e) => e.itemId === itemId);
      const nextQty = Math.max(0, Math.min(4, (existing?.quantity || 0) + delta));
      if (nextQty === 0) {
        return prev.filter((e) => e.itemId !== itemId);
      }
      if (existing) {
        return prev.map((e) => (e.itemId === itemId ? { ...e, quantity: nextQty } : e));
      }
      return [...prev, { itemId, quantity: nextQty, size: defaultSize }];
    });
    setGearStepConfirmed(false);
  };

  const updateGearSize = (itemId: string, size: string) => {
    onChangeSelectedGearItems((prev) =>
      prev.map((e) => (e.itemId === itemId ? { ...e, size } : e))
    );
    setGearStepConfirmed(false);
  };

  const handleConfirmGearStep = () => {
    setGearStepConfirmed(true);
    setStepNotice('');
    onClearFormError();
    setActiveStep('hotel');
  };

  const handleConfirmHotelStep = () => {
    if (hotelMode === null) {
      setStepNotice('Elige una de las tres opciones de alojamiento para continuar.');
      return;
    }
    if (hotelMode === 'own' && (!ownHotelName.trim() || !ownHotelAddress.trim())) {
      setStepNotice('Indica el nombre y la dirección completa de tu hotel.');
      return;
    }
    if (needsLuggage && !isLuggagePickupComplete) {
      setStepNotice(
        'Has activado envío de maleta: pulsa «Organizar envío de maleta» para guardar los datos de recogida o desactívalo.'
      );
      return;
    }
    setHotelStepConfirmed(true);
    setStepNotice('');
    onClearFormError();
    setActiveStep('checkout');
  };

  const hotelsInProvince = useMemo(
    () => getHotelsByProvince(hotelProvince),
    [hotelProvince]
  );

  const activeLuggagePackage = useMemo(
    () => getLuggagePackageById(luggageShipping.weightId),
    [luggageShipping.weightId]
  );

  const isPresetMatch = (preset: 'complimentary' | 'sena-duo' | 'none') => {
    if (preset === 'none') return selectedGearItems.length === 0;
    if (preset === 'complimentary') {
      return (
        selectedGearItems.length === DEFAULT_COMPLIMENTARY_GEAR.length &&
        DEFAULT_COMPLIMENTARY_GEAR.every((d) =>
          selectedGearItems.some((e) => e.itemId === d.itemId && e.quantity === d.quantity)
        )
      );
    }
    return (
      selectedGearItems.length === 2 &&
      selectedGearItems.some((e) => e.itemId === 'casco-sena-intercom' && e.quantity === 2) &&
      selectedGearItems.some((e) => e.itemId === 'guantes-degend-piel' && e.quantity === 2)
    );
  };

  const stepStatusSummary: Record<GuidedStepId, { done: boolean; subtitle: string }> = {
    dates: {
      done: datesStepConfirmed && selectedDates.length > 0,
      subtitle:
        datesStepConfirmed && selectedDates.length > 0
          ? `${selectedDates.length} ${selectedDates.length === 1 ? 'día' : 'días'}`
          : 'Por elegir',
    },
    hours: {
      done: hoursStepConfirmed && Boolean(pickupTime && returnTime),
      subtitle:
        hoursStepConfirmed && pickupTime && returnTime
          ? `${pickupTime}–${returnTime}`
          : 'Por elegir',
    },
    gear: {
      done: gearStepConfirmed,
      subtitle: !gearStepConfirmed
        ? 'Por elegir'
        : gearPricing.totalUnits === 0
          ? 'Propio (0 €)'
          : `${gearPricing.totalUnits} uds.`,
    },
    hotel: {
      done: hotelStepConfirmed && hotelMode !== null,
      subtitle:
        hotelMode === 'partner' && activeHotel
          ? activeHotel.province
          : hotelMode === 'own'
            ? 'Tu hotel'
            : hotelMode === 'none'
              ? 'Solo moto'
              : 'Por elegir',
    },
    checkout: {
      done: canFinalizePayment,
      subtitle: `${formatEurAmount(totalEur)} €`,
    },
  };

  return (
    <div data-guided-wizard="true" className="p-3 sm:p-4 space-y-3 bg-[#F3EFE6]">
      {/* Compact Motorcycle Selector + Guided Step Progress Bar */}
      <div className="rounded-xl bg-white border border-black/12 p-3 space-y-2.5 shadow-[0_6px_20px_-8px_rgba(20,20,19,0.14),0_2px_6px_rgba(20,20,19,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-8 rounded-lg overflow-hidden bg-[#1B1A18] border border-black/15 shadow-sm shrink-0">
              <SafeImage
                src={selectedBike.image}
                alt={`${selectedBike.brand} ${selectedBike.model}`}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-[#615D57] truncate leading-tight">
                {selectedBike.brand} · {selectedBike.displacementCc} cc · Base{' '}
                {selectedBike.province}
              </p>
              <p className="text-xs sm:text-sm font-semibold text-[#141413] truncate leading-tight">
                {selectedBike.model}
              </p>
            </div>
          </div>

          {motorcycles.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {motorcycles.map((bike) => {
                const disabled = bike.availability === 'coming-soon';
                const active = bike.id === selectedBike.id;
                return (
                  <button
                    key={bike.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelectBike(bike)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors whitespace-nowrap ${
                      disabled
                        ? 'opacity-45 cursor-not-allowed bg-[#F6F4EF] border-black/8 text-[#615D57]'
                        : active
                          ? 'bg-[#141413] text-[#FAF9F6] border-[#141413]'
                          : 'bg-white text-[#141413] border-black/12 hover:border-black/30'
                    }`}
                  >
                    {bike.model}
                  </button>
                );
              })}
            </div>
          )}

          <div className="text-right shrink-0">
            <span className="text-[10px] text-[#615D57] block leading-tight">Total estimado</span>
            <span className="text-sm sm:text-base font-mono font-semibold tabular-nums text-[#A8541D] leading-tight">
              {formatEurAmount(totalEur)} €
            </span>
          </div>
        </div>

        {/* 5 Clickable Progress Steps (compact) */}
        <nav aria-label="Pasos de la reserva guiada" className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {GUIDED_STEPS.map((step) => {
            const isCurrent = activeStep === step.id;
            const info = stepStatusSummary[step.id];
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveStep(step.id)}
                className={`px-2.5 py-1.5 rounded-lg border text-left transition-all flex items-center justify-between gap-1.5 ${
                  isCurrent
                    ? 'bg-[#141413] border-[#141413] text-[#FAF9F6] shadow-[0_3px_10px_rgba(20,20,19,0.22)]'
                    : info.done
                      ? 'bg-[#F0FDF4] border-[#15803D]/35 text-[#141413] hover:border-[#15803D]'
                      : 'bg-[#FAF9F6] border-black/10 text-[#615D57] hover:border-black/25 hover:text-[#141413]'
                }`}
              >
                <div className="min-w-0">
                  <span
                    className={`block text-[11px] font-semibold truncate leading-tight ${
                      isCurrent ? 'text-[#FAF9F6]' : 'text-[#141413]'
                    }`}
                  >
                    {step.number}. {step.label}
                  </span>
                  <span
                    className={`block text-[10px] font-mono tabular-nums truncate leading-tight ${
                      isCurrent
                        ? 'text-[#E5B88B]'
                        : info.done
                          ? 'text-[#15803D]'
                          : 'text-[#78746D]'
                    }`}
                  >
                    {info.subtitle}
                  </span>
                </div>
                {info.done && !isCurrent && (
                  <Check className="w-3 h-3 text-[#15803D] shrink-0" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* STEP 01: DATES (APPLE ALARM INFINITE WHEEL — NO CALENDAR GRID) */}
      {activeStep === 'dates' && (
        <section
          aria-labelledby="guided-dates-heading"
          className={`rounded-xl bg-white border-2 p-3.5 sm:p-4 space-y-3 transition-colors shadow-[0_14px_34px_-12px_rgba(20,20,19,0.18),0_3px_10px_rgba(20,20,19,0.06)] ${
            !datesStepConfirmed ? 'guided-select-prompt' : 'border-[#15803D]/45'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#A8541D]">
                <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                <span>Paso 1 de 5 · Ruleta de fechas (sin calendario)</span>
              </div>
              <h3
                id="guided-dates-heading"
                className="text-base sm:text-lg font-serif font-semibold text-[#141413] leading-tight"
              >
                Elige el día de salida y cuántos días quieres rodar
              </h3>
            </div>

            <span
              className={`self-start sm:self-center text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                datesStepConfirmed ? 'text-[#15803D]' : 'text-[#A8541D]'
              }`}
            >
              {datesStepConfirmed
                ? '✓ Fechas seleccionadas'
                : 'Pendiente · Pulsa seleccionar abajo'}
            </span>
          </div>

          <div className="flex flex-col items-center gap-2">
            {isStartDateInPast && (
              <button
                type="button"
                onClick={jumpToTodayWheel}
                className="text-[11px] font-semibold text-[#A8541D] hover:underline whitespace-nowrap"
              >
                Empezar desde hoy
              </button>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-9 w-full">
              {/* 2-Column Centered Equal-Spacing Wheels for Start Date (Current Year) */}
              <div className="flex items-center justify-center gap-4">
                <AppleScrollWheel
                  label="Día"
                  ariaLabel="Día de recogida"
                  options={dayOptions}
                  value={wheelDay}
                  infinite
                  className="w-[84px] sm:w-[90px]"
                  onChange={(v) => {
                    setWheelDay(v);
                    setDatesStepConfirmed(false);
                    setStepNotice('');
                  }}
                />
                <AppleScrollWheel
                  label="Mes"
                  ariaLabel="Mes de recogida"
                  options={monthOptions}
                  value={wheelMonth}
                  infinite
                  className="w-[84px] sm:w-[90px]"
                  onChange={(v) => {
                    setWheelMonth(v);
                    setDatesStepConfirmed(false);
                    setStepNotice('');
                  }}
                />
              </div>

              <div className="hidden sm:block w-px h-28 bg-black/15 shrink-0" aria-hidden="true" />

              {/* Compact Duration Wheel (clearly separated) */}
              <div className="w-[132px] shrink-0">
                <AppleScrollWheel
                  label="Días (24 h)"
                  ariaLabel="Número de días de alquiler"
                  options={durationOptions}
                  value={wheelDuration}
                  infinite
                  onChange={(v) => {
                    setWheelDuration(v);
                    setDatesStepConfirmed(false);
                    setStepNotice('');
                  }}
                />
              </div>
            </div>
          </div>

          {/* Compact Live Date & Price Summary Strip */}
          <div className="rounded-lg bg-[#FDF7E5] border border-black/10 px-3.5 py-2 space-y-1.5 shadow-inner">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs">
                <span className="text-[#57534E]">
                  Salida: <strong className="text-[#141413]">{previewStartFormatted}</strong>
                </span>
                <span className="text-[#57534E]">
                  Devolución: <strong className="text-[#141413]">{previewEndFormatted}</strong>
                </span>
              </div>
              <div className="flex items-baseline gap-2 shrink-0">
                <span className="text-[11px] text-[#615D57]">
                  {durationNum} {durationNum === 1 ? 'día' : 'días'} · Moto:
                </span>
                <span className="text-base font-mono font-semibold tabular-nums text-[#A8541D]">
                  {formatEurAmount(previewBikeTotalEur)} €
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/10 pt-1.5">
              {!isStartDateInPast && previewBlockedDates.length === 0 ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#15803D]">
                  <span className="w-2 h-2 rounded-full bg-[#15803D]" aria-hidden="true" />
                  <span>Disponible</span>
                </span>
              ) : previewBlockedDates.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#B91C1C]">
                  <span className="w-2 h-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
                  <span>
                    No disponible ({previewBlockedDates.length}{' '}
                    {previewBlockedDates.length === 1 ? 'día ocupado' : 'días ocupados'})
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#B91C1C]">
                  <span className="w-2 h-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
                  <span>No disponible (fecha pasada)</span>
                </span>
              )}
              {calculateRentalDepositEur(durationNum) > 0 && (
                <p className="text-[11px] font-medium text-[#A8541D]">
                  Más de {MAX_DAYS_WITHOUT_DEPOSIT} días ({durationNum} días): requiere fianza
                  reembolsable obligatoria de +{LONG_RENTAL_DEPOSIT_EUR} €.
                </p>
              )}
            </div>
          </div>

          {(isStartDateInPast || stepNotice) && (
            <div
              role="alert"
              className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#991B1B]"
            >
              <span>
                {stepNotice ||
                  'La fecha marcada en la ruleta es anterior a hoy. Gira hacia delante o ajusta a hoy.'}
              </span>
              {isStartDateInPast && (
                <button
                  type="button"
                  onClick={jumpToTodayWheel}
                  className="px-3 py-1 rounded-full bg-[#141413] text-[#FAF9F6] text-[11px] font-semibold whitespace-nowrap"
                >
                  Ajustar a hoy
                </button>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-0.5">
            <p className="text-[11px] text-[#615D57]">
              {!datesStepConfirmed
                ? 'Cuando veas tus días en el centro de la ruleta, pulsa «Seleccionar fecha».'
                : 'Fechas confirmadas. Puedes ajustarlas o pasar a la hora.'}
            </p>
            <button
              type="button"
              onClick={handleConfirmDatesStep}
              className={`h-9 px-5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                datesStepConfirmed
                  ? 'bg-[#15803D] hover:bg-[#166534] text-white shadow-sm'
                  : 'bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-[0_4px_12px_rgba(220,38,38,0.28)]'
              }`}
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>
                {datesStepConfirmed
                  ? 'Fechas seleccionadas · Pasar a hora'
                  : 'Seleccionar fecha y seguir'}
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 02: HOURS (PICKUP & RETURN APPLE SCROLL WHEELS) */}
      {activeStep === 'hours' && (
        <section
          aria-labelledby="guided-hours-heading"
          className={`rounded-xl bg-white border-2 p-3.5 sm:p-4 space-y-3 transition-colors shadow-[0_14px_34px_-12px_rgba(20,20,19,0.18),0_3px_10px_rgba(20,20,19,0.06)] ${
            !hoursStepConfirmed ? 'guided-select-prompt' : 'border-[#15803D]/45'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#A8541D]">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Paso 2 de 5 · Horario de recogida y entrega (cómputo 24 h)</span>
              </div>
              <h3
                id="guided-hours-heading"
                className="text-base sm:text-lg font-serif font-semibold text-[#141413] leading-tight"
              >
                Selecciona en la ruleta a qué hora recoges y devuelves la moto
              </h3>
            </div>

            <span
              className={`self-start sm:self-center text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                hoursStepConfirmed ? 'text-[#15803D]' : 'text-[#A8541D]'
              }`}
            >
              {hoursStepConfirmed
                ? `✓ ${wheelPickupTime} h → ${wheelReturnTime} h`
                : 'Pendiente · Pulsa seleccionar abajo'}
            </span>
          </div>

          <div className="flex items-center justify-center gap-4 sm:gap-6 mx-auto">
            <AppleScrollWheel
              label="Hora de recogida"
              ariaLabel="Hora de recogida en ruleta"
              options={timeWheelOptions}
              value={wheelPickupTime}
              infinite
              className="w-[120px] sm:w-[130px]"
              onChange={(v) => {
                setWheelPickupTime(v);
                setHoursStepConfirmed(false);
                setStepNotice('');
              }}
            />

            <AppleScrollWheel
              label="Hora de entrega"
              ariaLabel="Hora de devolución en ruleta"
              options={timeWheelOptions}
              value={wheelReturnTime}
              infinite
              className="w-[120px] sm:w-[130px]"
              onChange={(v) => {
                setWheelReturnTime(v);
                setHoursStepConfirmed(false);
                setStepNotice('');
              }}
            />
          </div>

          <div className="rounded-lg bg-[#FDF7E5] border border-black/10 px-3.5 py-2 text-xs text-[#57534E] leading-snug">
            <strong className="text-[#141413]">
              Cada día cuenta 24 horas desde las {wheelPickupTime} h.
            </strong>{' '}
            Recogida el{' '}
            <strong className="text-[#141413]">
              {selectedDates[0] ? formatDateSpanish(selectedDates[0]) : formatDateSpanish(resolvedStartIso)}
            </strong>{' '}
            ({wheelPickupTime} h) · Entrega el{' '}
            <strong className="text-[#141413]">
              {selectedDates[selectedDates.length - 1]
                ? formatDateSpanish(selectedDates[selectedDates.length - 1])
                : formatDateSpanish(previewEndIso)}
            </strong>{' '}
            ({wheelReturnTime} h).
          </div>

          {stepNotice && (
            <p
              role="alert"
              className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs text-[#991B1B]"
            >
              {stepNotice}
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setActiveStep('dates')}
              className="h-9 px-4 rounded-full border border-black/15 text-xs font-semibold text-[#141413] hover:bg-[#FAF9F6] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Cambiar fecha</span>
            </button>

            <button
              type="button"
              onClick={handleConfirmHoursStep}
              className={`h-9 px-5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                hoursStepConfirmed
                  ? 'bg-[#15803D] hover:bg-[#166534] text-white shadow-sm'
                  : 'bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-[0_4px_12px_rgba(220,38,38,0.28)]'
              }`}
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>
                Seleccionar horario ({wheelPickupTime} / {wheelReturnTime}) y seguir
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 03: SAFETY GEAR */}
      {activeStep === 'gear' && (
        <section
          aria-labelledby="guided-gear-heading"
          className={`rounded-xl bg-white border-2 p-3.5 sm:p-4 space-y-3 transition-colors shadow-[0_14px_34px_-12px_rgba(20,20,19,0.18),0_3px_10px_rgba(20,20,19,0.06)] ${
            !gearStepConfirmed ? 'guided-select-prompt' : 'border-[#15803D]/45'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#A8541D]">
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>Paso 3 de 5 · Cascos Sena y equipamiento de seguridad</span>
              </div>
              <h3
                id="guided-gear-heading"
                className="text-base sm:text-lg font-serif font-semibold text-[#141413] leading-tight"
              >
                Elige el material de seguridad o continúa con el tuyo
              </h3>
            </div>

            <span
              className={`self-start sm:self-center text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                gearStepConfirmed ? 'text-[#15803D]' : 'text-[#A8541D]'
              }`}
            >
              {gearStepConfirmed
                ? gearPricing.totalUnits > 0
                  ? `✓ ${gearPricing.totalUnits} artículos seleccionados`
                  : '✓ Llevo mi equipamiento'
                : 'Pendiente · Elige una opción'}
            </span>
          </div>

          {/* 3 Instant Presets */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => applyGearPreset('complimentary')}
              className={`text-left p-2.5 rounded-xl border transition-all ${
                gearStepConfirmed && isPresetMatch('complimentary')
                  ? 'border-[#141413] bg-[#FDF7E5] shadow-sm'
                  : 'border-black/10 bg-[#FAF9F6] hover:border-[#A8541D]'
              }`}
            >
              <p className="text-xs font-semibold text-[#141413]">
                Pack Jet + Guantes Degend
              </p>
              <p className="text-[11px] text-[#57534E] mt-0.5 leading-snug">
                1× Casco Jet + 1× Guantes. Gratis con Hotel de los nuestros (11 €/día solo moto).
              </p>
            </button>

            <button
              type="button"
              onClick={() => applyGearPreset('sena-duo')}
              className={`text-left p-2.5 rounded-xl border transition-all ${
                gearStepConfirmed && isPresetMatch('sena-duo')
                  ? 'border-[#141413] bg-[#FDF7E5] shadow-sm'
                  : 'border-black/10 bg-[#FAF9F6] hover:border-[#A8541D]'
              }`}
            >
              <p className="text-xs font-semibold text-[#141413]">
                Dúo Sena Mesh + Guantes
              </p>
              <p className="text-[11px] text-[#57534E] mt-0.5 leading-snug">
                2× Cascos Sena con intercomunicador + 2× Guantes piel Degend.
              </p>
            </button>

            <button
              type="button"
              onClick={() => applyGearPreset('none')}
              className={`text-left p-2.5 rounded-xl border transition-all ${
                gearStepConfirmed && isPresetMatch('none')
                  ? 'border-[#141413] bg-[#FDF7E5] shadow-sm'
                  : 'border-black/10 bg-[#FAF9F6] hover:border-[#A8541D]'
              }`}
            >
              <p className="text-xs font-semibold text-[#141413]">
                No necesito equipamiento (0 €)
              </p>
              <p className="text-[11px] text-[#57534E] mt-0.5 leading-snug">
                Llevo mi propio casco homologado, guantes y chaqueta.
              </p>
            </button>
          </div>

          {/* Individual Gear Catalog Cards (compact horizontal/grid) */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-[#141413]">
              O personaliza pieza a pieza (cascos, chaquetas de piel y vaqueros Degend):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {SAFETY_GEAR_CATALOG.map((item) => {
                const existing = selectedGearItems.find((e) => e.itemId === item.id);
                const qty = existing?.quantity || 0;
                const activeSize = existing?.size || item.sizes[1] || item.sizes[0] || '';
                const isComplimentary = isEscapadaMode && COMPLIMENTARY_GEAR_IDS.has(item.id);
                const showingBack = Boolean(flippedGearIds[item.id] && item.backImage);
                const photoSrc = showingBack && item.backImage ? item.backImage : item.image;

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2 transition-all ${
                      qty > 0
                        ? 'border-[#141413] bg-white shadow-sm'
                        : 'border-black/10 bg-[#FAF9F6]/65'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="relative w-14 h-14 rounded-lg bg-white border border-black/8 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                        <SafeImage
                          src={photoSrc}
                          alt={item.name}
                          className="w-full h-full object-contain"
                        />
                        {item.backImage && (
                          <button
                            type="button"
                            onClick={() =>
                              setFlippedGearIds((prev) => ({
                                ...prev,
                                [item.id]: !prev[item.id],
                              }))
                            }
                            aria-label="Cambiar vista"
                            className="absolute bottom-0.5 right-0.5 p-0.5 rounded bg-[#F6F4EF] border border-black/10 text-[#A8541D]"
                          >
                            <RotateCw className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-1.5">
                          <h4 className="text-[11px] font-semibold text-[#141413] leading-snug line-clamp-2">
                            {item.name}
                          </h4>
                          <span className="text-[11px] font-mono font-semibold tabular-nums text-[#A8541D] shrink-0">
                            {isComplimentary && qty <= 1 ? 'Gratis' : `${item.dailyRateEur} €/día`}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#615D57] leading-tight line-clamp-2 mt-0.5">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="pt-1.5 border-t border-black/8 flex items-center justify-between gap-2">
                      {qty > 0 && item.sizes.length > 0 ? (
                        item.sizes.length === 1 ? (
                          <span className="text-[10px] font-mono font-semibold text-[#141413]">
                            Talla única: {item.sizes[0]}
                          </span>
                        ) : (
                          <div className="flex items-center gap-0.5 flex-wrap">
                            {item.sizes.map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => updateGearSize(item.id, sz)}
                                className={`min-w-[20px] h-5 px-1 rounded text-[10px] font-mono ${
                                  activeSize === sz
                                    ? 'bg-[#141413] text-[#FAF9F6] font-semibold'
                                    : 'bg-white border border-black/10 text-[#615D57]'
                                }`}
                              >
                                {sz}
                              </button>
                            ))}
                          </div>
                        )
                      ) : (
                        <span className="text-[10px] text-[#615D57]">
                          {item.sizes.length === 1 ? `Talla ${item.sizes[0]}` : 'Cantidad'}
                        </span>
                      )}

                      <div className="inline-flex items-center gap-1 bg-white border border-black/10 rounded-full p-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={qty === 0}
                          onClick={() =>
                            updateGearQty(
                              item.id,
                              -1,
                              item.sizes[1] || item.sizes[0] || ''
                            )
                          }
                          aria-label={`Quitar ${item.name}`}
                          className="h-6 w-6 rounded-full flex items-center justify-center text-[#141413] hover:bg-[#F6F4EF] disabled:opacity-30"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-4 text-center text-[11px] font-mono font-semibold tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          disabled={qty >= 4}
                          onClick={() =>
                            updateGearQty(
                              item.id,
                              1,
                              item.sizes[1] || item.sizes[0] || ''
                            )
                          }
                          aria-label={`Añadir ${item.name}`}
                          className="h-6 w-6 rounded-full flex items-center justify-center bg-[#141413] text-[#FAF9F6] hover:bg-[#2B2927] disabled:opacity-30"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setActiveStep('hours')}
              className="h-9 px-4 rounded-full border border-black/15 text-xs font-semibold text-[#141413] hover:bg-[#FAF9F6] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Cambiar hora</span>
            </button>

            <button
              type="button"
              onClick={handleConfirmGearStep}
              className={`h-9 px-5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                gearStepConfirmed
                  ? 'bg-[#15803D] hover:bg-[#166534] text-white shadow-sm'
                  : 'bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-[0_4px_12px_rgba(220,38,38,0.28)]'
              }`}
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>
                {gearPricing.totalUnits > 0
                  ? `Confirmar material (${gearPricing.totalUnits} uds.) y ver hoteles`
                  : 'Continuar sin material y ver hoteles'}
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 04: HOTELS LISTING + OPTIONAL LUGGAGE */}
      {activeStep === 'hotel' && (
        <section
          aria-labelledby="guided-hotel-heading"
          className={`rounded-xl bg-white border-2 p-3.5 sm:p-4 space-y-3.5 transition-colors shadow-[0_14px_34px_-12px_rgba(20,20,19,0.18),0_3px_10px_rgba(20,20,19,0.06)] ${
            !hotelStepConfirmed ? 'guided-select-prompt' : 'border-[#15803D]/45'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#A8541D]">
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>Paso 4 de 5 · Listado de hoteles y envío de maleta</span>
              </div>
              <h3
                id="guided-hotel-heading"
                className="text-base sm:text-lg font-serif font-semibold text-[#141413] leading-tight"
              >
                Elige uno de nuestros hoteles boutique o indica tu alojamiento
              </h3>
            </div>

            <span
              className={`self-start sm:self-center text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                hotelStepConfirmed && hotelMode !== null ? 'text-[#15803D]' : 'text-[#A8541D]'
              }`}
            >
              {hotelMode === null
                ? 'Pendiente · Elige una opción'
                : hotelMode === 'partner' && activeHotel
                  ? `✓ ${activeHotel.name}`
                  : hotelMode === 'own'
                    ? '✓ Tengo mi hotel'
                    : '✓ No quiero hotel'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Tipo de alojamiento">
            <button
              type="button"
              role="radio"
              aria-checked={hotelMode === 'partner'}
              onClick={() => {
                onSelectHotelMode('partner');
                setHotelStepConfirmed(false);
                setStepNotice('');
              }}
              className={`text-left p-2.5 rounded-xl border transition-all ${
                hotelMode === 'partner'
                  ? 'border-[#141413] bg-[#FDF7E5] shadow-sm'
                  : 'border-black/10 bg-[#FAF9F6] hover:border-[#A8541D]'
              }`}
            >
              <p className="text-xs font-semibold text-[#141413]">Hotel de los nuestros</p>
              <p className="text-[11px] text-[#57534E] mt-0.5 leading-snug">
                Hoteles con encanto seleccionados (+ Casco Jet y guantes gratis).
              </p>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={hotelMode === 'own'}
              onClick={() => {
                onSelectHotelMode('own');
                setHotelStepConfirmed(false);
                setStepNotice('');
              }}
              className={`text-left p-2.5 rounded-xl border transition-all ${
                hotelMode === 'own'
                  ? 'border-[#141413] bg-[#FDF7E5] shadow-sm'
                  : 'border-black/10 bg-[#FAF9F6] hover:border-[#A8541D]'
              }`}
            >
              <p className="text-xs font-semibold text-[#141413]">Tengo mi propio hotel</p>
              <p className="text-[11px] text-[#57534E] mt-0.5 leading-snug">
                Indica tu reserva particular si quieres envío de maleta.
              </p>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={hotelMode === 'none'}
              onClick={() => {
                onSelectHotelMode('none');
                setHotelStepConfirmed(false);
                setStepNotice('');
              }}
              className={`text-left p-2.5 rounded-xl border transition-all ${
                hotelMode === 'none'
                  ? 'border-[#141413] bg-[#FDF7E5] shadow-sm'
                  : 'border-black/10 bg-[#FAF9F6] hover:border-[#A8541D]'
              }`}
            >
              <p className="text-xs font-semibold text-[#141413]">No quiero hotel</p>
              <p className="text-[11px] text-[#57534E] mt-0.5 leading-snug">
                Alquiler solo moto desde 50 €/día sin alojamiento vinculado.
              </p>
            </button>
          </div>

          {hotelMode === 'partner' && (
            <div className="space-y-3">
              <SegmentedControl
                ariaLabel="Filtrar hoteles por provincia"
                value={hotelProvince}
                onChange={(v) => {
                  const nextProv = v as HotelProvince;
                  onChangeHotelProvince(nextProv);
                  const first = getHotelsByProvince(nextProv)[0];
                  if (first) onSelectHotelId(first.id);
                  setHotelStepConfirmed(false);
                }}
                options={HOTEL_PROVINCES.map((prov) => {
                  const list = getHotelsByProvince(prov);
                  const minPrice = Math.min(...list.map((h) => h.nightlyRateEur));
                  return {
                    value: prov,
                    label: prov,
                    sublabel: `${list.length} · desde ${minPrice} €`,
                  };
                })}
              />

              {/* Full Interactive Listing of Hotels in Selected Province */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {hotelsInProvince.map((hotel) => {
                  const isSelected = selectedHotelId === hotel.id;
                  const photos = hotel.images;
                  const photoIdx = (hotelPhotoIndices[hotel.id] || 0) % Math.max(1, photos.length);
                  const currentPhoto = photos[photoIdx] || {
                    src: hotel.image,
                    alt: hotel.name,
                    caption: hotel.name,
                  };
                  const startDateIso = selectedDates[0] || resolvedStartIso;
                  const endDateIso = selectedDates[selectedDates.length - 1] || previewEndIso;

                  return (
                    <div
                      key={hotel.id}
                      className={`rounded-xl border overflow-hidden flex flex-col justify-between transition-all ${
                        isSelected
                          ? 'border-[#141413] bg-white ring-2 ring-[#141413]/15 shadow-md'
                          : 'border-black/10 bg-[#FAF9F6]/60 hover:border-black/25'
                      }`}
                    >
                      <div>
                        <div
                          className={`relative aspect-[16/9] w-full overflow-hidden ${
                            currentPhoto.fullFrame ? 'bg-white' : 'bg-[#1B1A18]'
                          }`}
                        >
                          <SafeImage
                            src={currentPhoto.src}
                            alt={currentPhoto.alt}
                            className={`w-full h-full ${
                              currentPhoto.fullFrame
                                ? 'object-contain object-center px-5 pt-8 pb-6'
                                : 'object-cover'
                            }`}
                          />
                          <div
                            className={`pointer-events-none ${
                              currentPhoto.fullFrame
                                ? 'absolute inset-x-0 bottom-0 h-11 bg-gradient-to-t from-[#141413]/70 to-transparent'
                                : 'absolute inset-0 bg-gradient-to-t from-[#141413]/80 via-transparent to-transparent'
                            }`}
                          />

                          {photos.length > 1 && (
                            <>
                              <button
                                type="button"
                                aria-label={`Foto anterior de ${hotel.name}`}
                                onClick={() =>
                                  setHotelPhotoIndices((prev) => ({
                                    ...prev,
                                    [hotel.id]:
                                      ((prev[hotel.id] || 0) - 1 + photos.length) %
                                      photos.length,
                                  }))
                                }
                                className="absolute left-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-[#141413]/65 text-white flex items-center justify-center hover:bg-[#141413]"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Foto siguiente de ${hotel.name}`}
                                onClick={() =>
                                  setHotelPhotoIndices((prev) => ({
                                    ...prev,
                                    [hotel.id]: ((prev[hotel.id] || 0) + 1) % photos.length,
                                  }))
                                }
                                className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-[#141413]/65 text-white flex items-center justify-center hover:bg-[#141413]"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}

                          <p className="absolute bottom-1.5 inset-x-3 text-[10px] text-[#FAF9F6] truncate pointer-events-none">
                            {photoIdx + 1}/{photos.length} · {currentPhoto.caption}
                          </p>
                        </div>

                        <div className="p-3 space-y-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <h4 className="text-sm font-semibold min-w-0">
                              <a
                                href={getHotelBookingUrl(hotel, startDateIso, endDateIso)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={onMarkHotelWebsiteVisited}
                                className="hotel-name-link text-[#141413] hover:text-[#A8541D]"
                              >
                                {hotel.name}
                              </a>
                            </h4>
                            <span className="text-xs font-mono font-semibold tabular-nums text-[#A8541D] shrink-0">
                              Desde {hotel.nightlyRateEur} €/n
                            </span>
                          </div>
                          <p className="text-[11px] text-[#615D57] flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#A8541D] shrink-0" />
                            <span>{hotel.city}</span>
                          </p>
                          <p className="text-[11px] text-[#57534E] leading-snug line-clamp-2">
                            {hotel.description}
                          </p>
                        </div>
                      </div>

                      <div className="px-3 pb-3 pt-1 flex items-center justify-between gap-2">
                        <a
                          href={getHotelBookingUrl(hotel, startDateIso, endDateIso)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={onMarkHotelWebsiteVisited}
                          className="text-[11px] font-semibold text-[#A8541D] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Ver web de reserva</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>

                        <button
                          type="button"
                          onClick={() => {
                            onSelectHotelId(hotel.id);
                            setHotelStepConfirmed(true);
                            setStepNotice('');
                          }}
                          className={`h-8 px-3.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                            isSelected
                              ? 'bg-[#15803D] text-white'
                              : 'bg-[#141413] text-[#FAF9F6] hover:bg-[#2B2927]'
                          }`}
                        >
                          {isSelected ? '✓ Seleccionado' : 'Elegir hotel'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {hotelMode === 'own' && (
            <div className="rounded-xl bg-[#FAF9F6] border border-black/10 p-3 space-y-2">
              <p className="text-xs font-semibold text-[#141413]">Datos de tu hotel reservado</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Nombre del hotel *"
                  value={ownHotelName}
                  onChange={(e) => {
                    onChangeOwnHotelName(e.target.value);
                    setHotelStepConfirmed(false);
                    setStepNotice('');
                  }}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-black/12 text-xs text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Dirección completa (calle, localidad y CP) *"
                  value={ownHotelAddress}
                  onChange={(e) => {
                    onChangeOwnHotelAddress(e.target.value);
                    setHotelStepConfirmed(false);
                    setStepNotice('');
                  }}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-black/12 text-xs text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Optional Luggage Delivery Inside Step 4 */}
          <div className="rounded-xl bg-[#F6F4EF] border border-black/10 p-3 space-y-2.5">
            <AppleSwitch
              id="guided-toggle-luggage"
              checked={needsLuggage}
              onChange={(next) => {
                onToggleNeedsLuggage(next);
                setHotelStepConfirmed(false);
              }}
              label="¿Quieres enviar tu maleta directamente al hotel? (opcional)"
              description="Recogida en tu casa y entrega en recepción antes de tu llegada. Desde 29 € solo ida (10 kg)."
              priceLabel={needsLuggage ? `+${luggageSubtotal} €` : 'Opcional'}
            />

            {needsLuggage && (
              <div className="space-y-2 pt-0.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {LUGGAGE_PACKAGES.map((pkg) => {
                    const selected = luggageShipping.weightId === pkg.id;
                    const price =
                      luggageShipping.tripType === 'round-trip'
                        ? pkg.roundTripPriceEur
                        : pkg.oneWayPriceEur;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() =>
                          onChangeLuggageShipping((prev) => ({
                            ...prev,
                            weightId: pkg.id as LuggageWeightId,
                          }))
                        }
                        className={`text-left rounded-lg p-2 border transition-all ${
                          selected
                            ? 'border-[#141413] bg-white shadow-sm'
                            : 'border-black/10 bg-white/75 hover:border-black/25'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#141413]">{pkg.weightKg} kg</span>
                          <span className="font-mono font-semibold text-[#A8541D]">{price} €</span>
                        </div>
                        <span className="block text-[10px] text-[#615D57] truncate">
                          {pkg.dimensionsHint}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-white border border-black/10 p-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#141413]">
                      {isLuggagePickupComplete
                        ? `Recogida lista · ${formatDateSpanish(luggageShipping.pickupDate)} (${luggageShipping.pickupTimeSlot})`
                        : 'Completa dirección, fecha y franja de recogida'}
                    </p>
                    {!luggageTransitStatus.isValid && (
                      <p className="text-[11px] text-[#B91C1C] mt-0.5">
                        {luggageTransitStatus.reason}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeLuggageShipping((prev) => ({
                        ...prev,
                        pickupContactName: prev.pickupContactName || customerName,
                        pickupContactPhone: prev.pickupContactPhone || customerPhone,
                        hotelDeliveryDate: prev.hotelDeliveryDate || selectedDates[0] || resolvedStartIso,
                        returnPickupDate:
                          prev.returnPickupDate ||
                          selectedDates[selectedDates.length - 1] ||
                          previewEndIso,
                      }));
                      onOpenLuggageModal();
                    }}
                    className="h-8 px-3.5 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Briefcase className="w-3.5 h-3.5 text-[#E5B88B]" />
                    <span>
                      {isLuggagePickupComplete
                        ? 'Editar envío de maleta'
                        : 'Organizar envío de maleta'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {stepNotice && (
            <p
              role="alert"
              className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs text-[#991B1B]"
            >
              {stepNotice}
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setActiveStep('gear')}
              className="h-9 px-4 rounded-full border border-black/15 text-xs font-semibold text-[#141413] hover:bg-[#FAF9F6] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Cambiar material</span>
            </button>

            <button
              type="button"
              onClick={handleConfirmHotelStep}
              className={`h-9 px-5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                hotelStepConfirmed && hotelMode !== null
                  ? 'bg-[#15803D] hover:bg-[#166534] text-white shadow-sm'
                  : 'bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-[0_4px_12px_rgba(220,38,38,0.28)]'
              }`}
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>Confirmar alojamiento y seguir a pago</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 05: PERSONAL DATA, DOCUMENTATION, CONTRACT & PAYMENT */}
      {activeStep === 'checkout' && (
        <section aria-labelledby="guided-checkout-heading" className="grid lg:grid-cols-12 gap-3.5">
          {/* Summary + Driver Data */}
          <div className="lg:col-span-6 rounded-xl bg-white border border-black/12 p-4 space-y-3 shadow-[0_12px_28px_-12px_rgba(20,20,19,0.16)]">
            <div>
              <p className="text-[11px] font-semibold text-[#A8541D]">
                Paso 5 de 5 · Datos personales y resumen
              </p>
              <h3
                id="guided-checkout-heading"
                className="text-base sm:text-lg font-serif font-semibold text-[#141413] leading-tight"
              >
                Tu configuración lista para confirmar
              </h3>
            </div>

            {/* Compact Price Breakdown */}
            <div className="rounded-lg bg-[#F6F4EF] border border-black/8 divide-y divide-black/8 text-xs">
              <div className="flex items-center justify-between px-3 py-2 gap-2">
                <span className="text-[#615D57]">
                  {selectedBike.model} ({rentalDays} {rentalDays === 1 ? 'día' : 'días'} ·{' '}
                  {pickupTime || wheelPickupTime} → {returnTime || wheelReturnTime})
                </span>
                <span className="font-mono tabular-nums text-[#141413] shrink-0">
                  {formatEurAmount(bikeSubtotal)} €
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2 gap-2">
                <span className="text-[#615D57]">
                  {gearPricing.hasComplimentaryPack
                    ? `Pack cortesía + material extra (${Math.max(1, rentalDays)} ${Math.max(1, rentalDays) === 1 ? 'día' : 'días'})`
                    : gearPricing.totalUnits > 0
                      ? `Material seguridad (${gearPricing.totalUnits} uds. · ${Math.max(1, rentalDays)} ${Math.max(1, rentalDays) === 1 ? 'día' : 'días'})`
                      : 'Equipamiento propio'}
                </span>
                <span className="font-mono tabular-nums text-[#141413] shrink-0">
                  {gearSubtotal} €
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2 gap-2">
                <span className="text-[#615D57] truncate">
                  {hotelMode === 'partner' && activeHotel
                    ? `${activeHotel.name} (${hotelNights} ${
                        hotelNights === 1 ? 'noche' : 'noches'
                      })`
                    : hotelMode === 'own'
                      ? `Tu hotel: ${ownHotelName.trim() || 'Por indicar'}`
                      : 'Sin hotel'}
                </span>
                <span className="font-mono tabular-nums text-[#141413] shrink-0">
                  {hotelSubtotal} €
                </span>
              </div>
              {needsLuggage && (
                <div className="flex items-center justify-between px-3 py-2 gap-2">
                  <span className="text-[#615D57]">
                    Envío maleta {activeLuggagePackage.weightKg} kg (
                    {luggageShipping.tripType === 'round-trip' ? 'Ida y vuelta' : 'Solo ida'})
                  </span>
                  <span className="font-mono tabular-nums text-[#141413] shrink-0">
                    {luggageSubtotal} €
                  </span>
                </div>
              )}
              {depositEur > 0 && (
                <div className="flex items-center justify-between px-3 py-2 gap-2 bg-[#FDF7E5]">
                  <div className="min-w-0">
                    <span className="text-[#141413] font-medium block">
                      Fianza obligatoria (&gt; {MAX_DAYS_WITHOUT_DEPOSIT} días)
                    </span>
                    <span className="text-[10px] text-[#A8541D] block">
                      Reembolsable tras la devolución sin incidencias
                    </span>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[#A8541D] shrink-0">
                    +{formatEurAmount(depositEur)} €
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between px-3 py-2.5 bg-[#EFECE4]">
                <div>
                  <span className="font-semibold text-[#141413] block">Total estimado</span>
                  {depositEur > 0 && (
                    <span className="text-[10px] text-[#615D57] block">
                      Incluye {formatEurAmount(depositEur)} € de fianza reembolsable
                    </span>
                  )}
                </div>
                <span className="text-base font-mono font-semibold tabular-nums text-[#A8541D]">
                  {formatEurAmount(totalEur)} €
                </span>
              </div>
            </div>

            {/* Personal Details */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#141413]">Datos del piloto titular</h4>
              <input
                type="text"
                placeholder="Nombre completo *"
                value={customerName}
                onChange={(e) => onChangeCustomerName(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-xs text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="email"
                  placeholder="Correo electrónico *"
                  value={customerEmail}
                  onChange={(e) => onChangeCustomerEmail(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-xs text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                />
                <input
                  type="tel"
                  placeholder="Teléfono *"
                  value={customerPhone}
                  onChange={(e) => onChangeCustomerPhone(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-xs text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                />
              </div>
              <input
                type="text"
                placeholder="Nº Carnet de conducir (Permiso A / A2) *"
                value={licenseNumber}
                onChange={(e) => onChangeLicenseNumber(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-xs text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Documentation & Conditions */}
            <div className="rounded-lg bg-[#F6F4EF] border border-black/10 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#141413] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#A8541D]" />
                  <span>Documentación y condiciones del contrato</span>
                </span>
                {hasReadFullContract && (
                  <span className="text-[11px] font-semibold text-[#15803D]">Leído ✓</span>
                )}
              </div>

              <button
                type="button"
                onClick={onOpenContractModal}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors ${
                  isDriverDocsComplete && hasReadFullContract
                    ? 'bg-white border-[#15803D]/35'
                    : 'bg-white border-black/15 hover:border-[#A8541D]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Upload className="w-3.5 h-3.5 text-[#A8541D] shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[#141413]">
                      Subir documentación y aceptar condiciones
                    </span>
                    <span className="block text-[10px] text-[#615D57] truncate">
                      Conductor: {driverUploadedCount}/3
                      {documentation.hasCompanion
                        ? ` · Acompañante: ${companionUploadedCount}/2`
                        : ''}
                    </span>
                  </span>
                </span>
                <span className="text-[11px] font-semibold text-[#A8541D] shrink-0">
                  {isDriverDocsComplete && hasReadFullContract ? 'Listo' : 'Abrir'}
                </span>
              </button>

              {hasReadFullContract && (
                <label className="flex items-start gap-2 pt-0.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={contractAccepted}
                    onChange={(e) => onToggleContractAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-black/25 accent-[#141413] cursor-pointer"
                  />
                  <span className="text-[11px] text-[#141413] leading-snug">
                    He leído y acepto las <strong>Normas Generales</strong> y el{' '}
                    <strong>Contrato de Experiencia</strong>.
                  </span>
                </label>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveStep('hotel')}
              className="h-8 px-3.5 rounded-full border border-black/15 text-xs font-semibold text-[#141413] hover:bg-[#FAF9F6] inline-flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Cambiar hotel o maleta</span>
            </button>
          </div>

          {/* Hotel Confirmation + Payment Methods */}
          <div className="lg:col-span-6 rounded-xl bg-white border border-black/12 p-4 flex flex-col justify-between space-y-3 shadow-[0_12px_28px_-12px_rgba(20,20,19,0.16)]">
            <div className="space-y-3">
              {requiresHotelConfirmation && activeHotel && (
                <div
                  className={`rounded-lg border p-3 space-y-2 ${
                    hotelReservationConfirmed
                      ? 'bg-[#F0FDF4] border-[#15803D]/35'
                      : 'bg-[#FDF7E5] border-[#A8541D]/45 guided-select-prompt'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {hotelReservationConfirmed ? (
                      <Check className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[#A8541D] shrink-0 mt-0.5" />
                    )}
                    <div className="text-[11px] leading-snug">
                      <p className="font-semibold text-[#141413]">
                        Confirmación obligatoria de {activeHotel.name}
                      </p>
                      <p className="text-[#57534E] mt-0.5">
                        Visita su web oficial para confirmar habitación en tus fechas o marca la
                        casilla si ya tienes reserva.
                      </p>
                    </div>
                  </div>

                  <a
                    href={getHotelBookingUrl(
                      activeHotel,
                      selectedDates[0] || resolvedStartIso,
                      selectedDates[selectedDates.length - 1] || previewEndIso
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onMarkHotelWebsiteVisited}
                    className="w-full h-8 px-3 rounded-full bg-white border border-black/15 hover:border-[#A8541D] text-xs font-semibold text-[#141413] inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span className="truncate">Confirmar fechas en {activeHotel.name}</span>
                    <ExternalLink className="w-3 h-3 text-[#A8541D] shrink-0" />
                  </a>

                  {hotelWebsiteVisited && !hotelReservationConfirmed && (
                    <p className="text-[11px] font-medium text-[#A8541D] text-center">
                      Web abierta: marca el check inferior al completar tu reserva en el hotel.
                    </p>
                  )}

                  <label className="flex items-start gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={hotelReservationConfirmed}
                      onChange={(e) => {
                        onToggleHotelReservationConfirmed(e.target.checked);
                        onClearFormError();
                      }}
                      className="mt-0.5 h-4 w-4 rounded border-black/25 accent-[#15803D] cursor-pointer"
                    />
                    <span className="text-[11px] font-medium text-[#141413]">
                      Confirmo que ya tengo o acabo de confirmar reserva en{' '}
                      <strong>{activeHotel.name}</strong>.
                    </span>
                  </label>
                </div>
              )}

              {/* Payment Method */}
              <div className="rounded-lg bg-[#F6F4EF] border border-black/10 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#141413]">Método de pago</span>
                  <span className="text-sm font-mono font-semibold text-[#A8541D]">
                    {formatEurAmount(totalEur)} €
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Métodos de pago">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selectedPaymentMethod === 'bizum'}
                    onClick={() => onSelectPaymentMethod('bizum')}
                    className={`h-10 px-2.5 rounded-lg border text-left transition-all flex items-center ${
                      selectedPaymentMethod === 'bizum'
                        ? 'bg-white border-[#059669] ring-1 ring-[#059669]/25 shadow-sm'
                        : 'bg-white/80 border-black/10'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
                      <Smartphone className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                      <span>Bizum</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={selectedPaymentMethod === 'paypal'}
                    onClick={() => onSelectPaymentMethod('paypal')}
                    className={`h-10 px-2.5 rounded-lg border text-left transition-all flex items-center ${
                      selectedPaymentMethod === 'paypal'
                        ? 'bg-white border-[#0070BA] ring-1 ring-[#0070BA]/25 shadow-sm'
                        : 'bg-white/80 border-black/10'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
                      <CreditCard className="w-3.5 h-3.5 text-[#0070BA] shrink-0" />
                      <span>PayPal</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={selectedPaymentMethod === 'transfer'}
                    onClick={() => onSelectPaymentMethod('transfer')}
                    className={`h-10 px-2.5 rounded-lg border text-left transition-all flex items-center ${
                      selectedPaymentMethod === 'transfer'
                        ? 'bg-white border-[#141413] ring-1 ring-[#141413]/20 shadow-sm'
                        : 'bg-white/80 border-black/10'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[#141413] truncate">
                      <Landmark className="w-3.5 h-3.5 text-[#A8541D] shrink-0" />
                      <span className="truncate">Banco</span>
                    </span>
                  </button>
                </div>

                {selectedPaymentMethod === 'bizum' && (
                  <div className="rounded-lg bg-white border border-black/10 p-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#141413]">
                        Bizum · {formatEurAmount(totalEur)} €
                      </p>
                      <p className="text-[11px] text-[#615D57] truncate">
                        Concepto: {customerName.trim() || 'Piloto'} · {selectedBike.model}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onCopyPaymentField('bizum', paymentConfig.bizumPhone.replace(/\s+/g, ''))
                      }
                      className="px-2.5 py-1 rounded-full bg-[#F6F4EF] border border-black/10 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      {copiedPaymentField === 'bizum' ? (
                        <>
                          <Check className="w-3 h-3 text-[#15803D]" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copiar teléfono</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {selectedPaymentMethod === 'paypal' && (
                  <div className="rounded-lg bg-white border border-black/10 p-2.5 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={paypalCheckoutHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1 rounded-full bg-[#0070BA] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <span>Pagar en PayPal</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onCopyPaymentField('paypal', paypalRecipientEmail)}
                        className="px-2.5 py-1 rounded-full bg-[#F6F4EF] border border-black/10 text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" />
                        <span>
                          {copiedPaymentField === 'paypal' ? 'Correo copiado' : 'Copiar correo'}
                        </span>
                      </button>
                    </div>
                    <input
                      type="text"
                      value={paypalPaymentCode}
                      onChange={(e) => onChangePaypalPaymentCode(e.target.value)}
                      placeholder="Código o ID de transacción PayPal"
                      className="w-full h-8 px-2.5 rounded-lg bg-[#FAF9F6] border border-black/12 text-xs font-mono"
                    />
                  </div>
                )}

                {selectedPaymentMethod === 'transfer' && (
                  <div className="rounded-lg bg-white border border-black/10 p-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#141413]">
                        Transferencia · {paymentConfig.bankBeneficiary}
                      </p>
                      <p className="text-[11px] text-[#615D57] truncate">
                        Importe: {formatEurAmount(totalEur)} €
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onCopyPaymentField('iban', paymentConfig.bankIban.replace(/\s+/g, ''))
                      }
                      className="px-2.5 py-1 rounded-full bg-[#F6F4EF] border border-black/10 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedPaymentField === 'iban' ? 'IBAN copiado' : 'Copiar cuenta'}</span>
                    </button>
                  </div>
                )}

                <label
                  className={`flex items-start gap-2 rounded-lg border p-2.5 cursor-pointer select-none ${
                    paymentConfirmed
                      ? 'bg-[#F0FDF4] border-[#15803D]/35'
                      : 'bg-[#FDF7E5] border-[#A8541D]/45 guided-select-prompt'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={paymentConfirmed}
                    onChange={(e) => {
                      onTogglePaymentConfirmed(e.target.checked);
                      onClearFormError();
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-black/25 accent-[#15803D] cursor-pointer"
                  />
                  <span className="text-[11px] font-medium text-[#141413]">
                    Confirmo el pago de <strong>{formatEurAmount(totalEur)} €</strong>
                    {depositEur > 0 ? ` (incluye ${formatEurAmount(depositEur)} € de fianza)` : ''}{' '}
                    para finalizar mi reserva.
                  </span>
                </label>
              </div>

              {formError && (
                <p
                  role="alert"
                  className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
                >
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmittingBooking}
                onClick={() => {
                  if (!canFinalizePayment) {
                    if (!hasReadFullContract || !contractAccepted) {
                      onSetFormError(
                        'Abre «Subir documentación y aceptar condiciones», lee el contrato y marca la casilla de aceptación.'
                      );
                    } else if (requiresHotelConfirmation && !hotelReservationConfirmed) {
                      onSetFormError(
                        `Marca la confirmación de reserva con ${activeHotel?.name} antes de finalizar.`
                      );
                    } else if (!paymentConfirmed) {
                      onSetFormError('Marca la casilla de confirmación de pago para finalizar.');
                    }
                  }
                }}
                className={`w-full h-10 px-5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  canFinalizePayment
                    ? 'bg-[#15803D] hover:bg-[#166534] text-white shadow-sm'
                    : 'bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-[0_4px_12px_rgba(220,38,38,0.28)]'
                }`}
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  {isSubmittingBooking
                    ? 'Guardando reserva...'
                    : `Finalizar reserva · ${formatEurAmount(totalEur)} €`}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <p className="text-[11px] text-[#615D57]">
                ¿Alguna duda antes de finalizar? Escríbenos directo por WhatsApp.
              </p>
              <a
                href={getWhatsAppUrl(
                  `Hola Harley Experiences, tengo una duda con mi reserva guiada de ${selectedBike.brand} ${selectedBike.model}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                title="Contactar por WhatsApp"
                aria-label="Contactar por WhatsApp"
                className="rounded-full shadow-md shadow-black/15 transition-transform duration-150 hover:scale-110 shrink-0"
              >
                <WhatsAppOfficialIcon className="w-9 h-9" />
              </a>
            </div>

            {onOpenLegal && (
              <p className="text-[10px] text-center text-[#78746D]">
                <button
                  type="button"
                  onClick={() => onOpenLegal('privacidad')}
                  className="underline hover:text-[#141413]"
                >
                  Protección de Datos (RGPD)
                </button>{' '}
                ·{' '}
                <button
                  type="button"
                  onClick={() => onOpenLegal('aviso')}
                  className="underline hover:text-[#141413]"
                >
                  Aviso Legal
                </button>
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
