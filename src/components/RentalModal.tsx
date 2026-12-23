import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Landmark,
  MapPin,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import {
  addBusinessDaysIso,
  BIZUM_PHONE_DISPLAY,
  calculateGearPricing,
  calculateRentalDepositEur,
  COMPLIMENTARY_GEAR_IDS,
  DEFAULT_COMPLIMENTARY_GEAR,
  formatEurAmount,
  getHotelBookingUrl,
  getHotelById,
  getHotelsByProvince,
  getLuggagePackageById,
  getLuggagePackagePriceEur,
  getMotorcycleDayPriceEur,
  getWhatsAppUrl,
  HOTEL_PROVINCES,
  LONG_RENTAL_DEPOSIT_EUR,
  LUGGAGE_PACKAGES,
  LUGGAGE_PICKUP_TIME_SLOTS,
  LUGGAGE_RETURN_TIME_SLOTS,
  MAX_DAYS_WITHOUT_DEPOSIT,
  PAYPAL_EMAIL,
  RECOMMENDED_HOTELS,
  SAMPLE_BANK_IBAN,
  toIsoDateLocal,
  validateLuggageTransitWindow,
} from '../data/catalog';
import {
  EmailDeliveryStatus,
  HotelProvince,
  HotelSelectionMode,
  LuggageOptionId,
  LuggageShippingDetails,
  LuggageWeightId,
  Motorcycle,
  PaymentMethod,
  Province,
  RentalBooking,
  SelectedGearEntry,
} from '../types';
import { AppleSwitch, SegmentedControl } from './AppleControls';
import {
  buildContiguousDateRange,
  calculate24hRentalDays,
  DateRangeCalendar,
  diffDaysInclusive,
  formatDateSpanish,
  formatIsoDate,
} from './DateRangeCalendar';
import {
  DocumentationWithPreviews,
  ExperienceContractModal,
} from './ExperienceContractModal';
import { PhotoWatermark, SafeImage, WhatsAppOfficialIcon } from './HarleyLogo';
import { LuggageShippingModal } from './LuggageShippingModal';
import { GuidedReservationWizard } from './GuidedReservationWizard';
import { SafetyGearModal } from './SafetyGearModal';
import { buildRentalSummaryText } from './ThankYouReservationModal';

interface RentalModalProps {
  isOpen: boolean;
  onClose: () => void;
  motorcycles: Motorcycle[];
  initialMotorcycleId: string | null;
  initialHotelId?: string | null;
  initialLuggageDetails?: LuggageShippingDetails | null;
  onConfirmBooking: (booking: RentalBooking) => void;
  onOpenLegal?: (tab: 'aviso' | 'privacidad') => void;
}

const toHotelProvince = (province: Province): HotelProvince => province;

const RENTAL_TIME_SLOTS = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
];

export const RentalModal: React.FC<RentalModalProps> = ({
  isOpen,
  onClose,
  motorcycles,
  initialMotorcycleId,
  initialHotelId = null,
  initialLuggageDetails = null,
  onConfirmBooking,
  onOpenLegal,
}) => {
  const todayIso = useMemo(() => toIsoDateLocal(new Date()), []);

  const defaultDates = useMemo(() => {
    const start = new Date();
    start.setDate(start.getDate() + 4);
    const end = new Date(start);
    end.setDate(start.getDate() + 2);
    return {
      start: formatIsoDate(start),
      end: formatIsoDate(end),
    };
  }, []);

  const defaultAvailableBike =
    motorcycles.find((m) => m.availability !== 'coming-soon') || motorcycles[0];

  const [selectedBikeId, setSelectedBikeId] = useState<string>(
    initialMotorcycleId || defaultAvailableBike?.id || ''
  );
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [pickupTime, setPickupTime] = useState<string>('');
  const [returnTime, setReturnTime] = useState<string>('');
  const [hoursError, setHoursError] = useState<string>('');
  const hoursSectionRef = useRef<HTMLDivElement | null>(null);
  const pickupSelectRef = useRef<HTMLSelectElement | null>(null);
  const returnSelectRef = useRef<HTMLSelectElement | null>(null);

  const [selectedGearItems, setSelectedGearItems] = useState<SelectedGearEntry[]>([]);
  const [gearModalOpen, setGearModalOpen] = useState<boolean>(false);

  const [hotelMode, setHotelMode] = useState<HotelSelectionMode | null>(null);
  const [hotelProvince, setHotelProvince] = useState<HotelProvince>('Alicante');
  const [selectedHotelId, setSelectedHotelId] = useState<string>(
    RECOMMENDED_HOTELS[0]?.id || ''
  );
  const [ownHotelName, setOwnHotelName] = useState<string>('');
  const [ownHotelAddress, setOwnHotelAddress] = useState<string>('');
  const [activeHotelPhotoIdx, setActiveHotelPhotoIdx] = useState<number>(0);

  const [needsLuggage, setNeedsLuggage] = useState<boolean>(false);
  const [luggageModalOpen, setLuggageModalOpen] = useState<boolean>(false);
  const [luggageShipping, setLuggageShipping] = useState<LuggageShippingDetails>(() => ({
    weightId: '20kg',
    tripType: 'round-trip',
    destinationType: 'partner',
    partnerProvince: 'Alicante',
    partnerHotelId: RECOMMENDED_HOTELS[0]?.id || '',
    externalHotelName: '',
    externalHotelAddress: '',
    pickupContactName: '',
    pickupContactPhone: '',
    pickupAddress: '',
    pickupPostalCode: '',
    pickupCity: '',
    pickupDate: addBusinessDaysIso(defaultDates.start, -2),
    pickupTimeSlot: LUGGAGE_PICKUP_TIME_SLOTS[0],
    hotelDeliveryDate: defaultDates.start,
    returnPickupDate: defaultDates.end,
    returnPickupTimeSlot: LUGGAGE_RETURN_TIME_SLOTS[0],
    packageNotes: '',
  }));

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');

  const [hasReadFullContract, setHasReadFullContract] = useState<boolean>(false);
  const [contractAccepted, setContractAccepted] = useState<boolean>(false);
  const [hotelReservationConfirmed, setHotelReservationConfirmed] = useState<boolean>(false);
  const [hotelWebsiteVisited, setHotelWebsiteVisited] = useState<boolean>(false);
  const [showLeaveWarning, setShowLeaveWarning] = useState<boolean>(false);
  const hotelConfirmSectionRef = useRef<HTMLDivElement | null>(null);
  const [contractModalOpen, setContractModalOpen] = useState<boolean>(false);
  const [contractFocusDocs, setContractFocusDocs] = useState<boolean>(false);
  const [documentation, setDocumentation] = useState<DocumentationWithPreviews>({
    hasCompanion: false,
  });

  const [formError, setFormError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<RentalBooking | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<PaymentMethod>('bizum');
  const [paymentConfirmed, setPaymentConfirmed] = useState<boolean>(false);
  const [paypalPaymentCode, setPaypalPaymentCode] = useState<string>('');
  const [isSubmittingBooking, setIsSubmittingBooking] = useState<boolean>(false);
  const [copiedPaymentField, setCopiedPaymentField] = useState<string>('');
  const [isGuidedMode, setIsGuidedMode] = useState<boolean>(false);
  const [draftId, setDraftId] = useState<string>('');
  const [paymentConfig, setPaymentConfig] = useState<{
    bizumPhone: string;
    paypalUrl: string;
    paypalAccount: string;
    bankIban: string;
    bankIbanIsSample: boolean;
    bankBeneficiary: string;
  }>({
    bizumPhone: BIZUM_PHONE_DISPLAY,
    paypalUrl: '',
    paypalAccount: PAYPAL_EMAIL,
    bankIban: SAMPLE_BANK_IBAN,
    bankIbanIsSample: false,
    bankBeneficiary: 'Harley Experiences',
  });

  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const blockedDatesSet = useMemo(() => new Set(blockedDates), [blockedDates]);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/payment-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data === 'object') {
          setPaymentConfig((prev) => ({
            bizumPhone: data.bizumPhone || prev.bizumPhone,
            paypalUrl: data.paypalUrl || '',
            paypalAccount: data.paypalAccount || PAYPAL_EMAIL,
            bankIban: data.bankIban || SAMPLE_BANK_IBAN,
            bankIbanIsSample:
              typeof data.bankIbanIsSample === 'boolean'
                ? data.bankIbanIsSample
                : !data.bankIban,
            bankBeneficiary: data.bankBeneficiary || prev.bankBeneficiary,
          }));
        }
      })
      .catch(() => {
        // Keep defaults
      });

    fetch('/api/availability/blocked-dates')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const incoming = Array.isArray(data?.dates)
          ? data.dates.filter((d: unknown): d is string => typeof d === 'string')
          : [];
        setBlockedDates(incoming);
        if (incoming.length > 0) {
          const blockedSet = new Set(incoming);
          setSelectedDates((prev) => prev.filter((iso) => !blockedSet.has(iso)));
        }
      })
      .catch(() => {
        // Keep previous state on network error
      });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const requested = motorcycles.find((m) => m.id === initialMotorcycleId);
    const targetBike =
      (requested && requested.availability !== 'coming-soon' ? requested : null) ||
      motorcycles.find((m) => m.availability !== 'coming-soon') ||
      motorcycles[0];
    const requestedHotel = getHotelById(initialHotelId);

    if (targetBike) {
      setSelectedBikeId(targetBike.id);
    }

    setSelectedGearItems(requestedHotel ? DEFAULT_COMPLIMENTARY_GEAR : []);

    const mappedHotelProvince = requestedHotel
      ? requestedHotel.province
      : targetBike
        ? toHotelProvince(targetBike.province)
        : 'Alicante';
    const firstInProvince =
      requestedHotel ||
      getHotelsByProvince(mappedHotelProvince)[0] ||
      RECOMMENDED_HOTELS[0];

    setHotelProvince(mappedHotelProvince);
    if (firstInProvince) {
      setSelectedHotelId(firstInProvince.id);
    }

    if (requestedHotel) {
      setHotelMode('partner');
    } else if (initialLuggageDetails) {
      setHotelMode(initialLuggageDetails.destinationType === 'partner' ? 'partner' : 'own');
      if (initialLuggageDetails.destinationType === 'partner') {
        setHotelProvince(initialLuggageDetails.partnerProvince);
        setSelectedHotelId(initialLuggageDetails.partnerHotelId);
      } else {
        setOwnHotelName(initialLuggageDetails.externalHotelName);
        setOwnHotelAddress(initialLuggageDetails.externalHotelAddress);
      }
    } else {
      setHotelMode(null);
    }

    if (initialLuggageDetails) {
      setNeedsLuggage(true);
      setLuggageShipping(initialLuggageDetails);
      if (initialLuggageDetails.hotelDeliveryDate) {
        const preDates =
          initialLuggageDetails.returnPickupDate &&
          initialLuggageDetails.returnPickupDate !== initialLuggageDetails.hotelDeliveryDate
            ? [
                initialLuggageDetails.hotelDeliveryDate,
                initialLuggageDetails.returnPickupDate,
              ].sort()
            : [initialLuggageDetails.hotelDeliveryDate];
        setSelectedDates(preDates);
      } else {
        setSelectedDates([]);
      }
    } else {
      setSelectedDates([]);
      setNeedsLuggage(false);
      setLuggageShipping({
        weightId: '20kg',
        tripType: 'round-trip',
        destinationType: 'partner',
        partnerProvince: mappedHotelProvince,
        partnerHotelId: firstInProvince?.id || RECOMMENDED_HOTELS[0]?.id || '',
        externalHotelName: '',
        externalHotelAddress: '',
        pickupContactName: '',
        pickupContactPhone: '',
        pickupAddress: '',
        pickupPostalCode: '',
        pickupCity: '',
        pickupDate: addBusinessDaysIso(defaultDates.start, -2),
        pickupTimeSlot: LUGGAGE_PICKUP_TIME_SLOTS[0],
        hotelDeliveryDate: defaultDates.start,
        returnPickupDate: defaultDates.end,
        returnPickupTimeSlot: LUGGAGE_RETURN_TIME_SLOTS[0],
        packageNotes: '',
      });
      setOwnHotelName('');
      setOwnHotelAddress('');
    }

    setActiveHotelPhotoIdx(0);
    setPickupTime('');
    setReturnTime('');
    setHoursError('');
    setHasReadFullContract(false);
    setContractAccepted(false);
    setHotelReservationConfirmed(false);
    setHotelWebsiteVisited(false);
    setShowLeaveWarning(false);
    setContractFocusDocs(false);
    setDocumentation({ hasCompanion: false });
    setConfirmedBooking(null);
    setSelectedPaymentMethod('bizum');
    setPaymentConfirmed(false);
    setPaypalPaymentCode('');
    setIsSubmittingBooking(false);
    setCopiedPaymentField('');
    setIsGuidedMode(false);
    setFormError('');
    setDraftId(
      `BORR-R-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.floor(
        10 + Math.random() * 90
      )}`
    );
  }, [
    isOpen,
    initialMotorcycleId,
    initialHotelId,
    initialLuggageDetails,
    motorcycles,
    defaultDates,
  ]);

  useEffect(() => {
    setActiveHotelPhotoIdx(0);
  }, [hotelProvince, selectedHotelId]);

  useEffect(() => {
    setHotelReservationConfirmed(false);
    setHotelWebsiteVisited(false);
  }, [hotelMode, selectedHotelId]);

  useEffect(() => {
    if (hotelMode === 'partner') {
      setLuggageShipping((prev) => ({
        ...prev,
        destinationType: 'partner',
        partnerProvince: hotelProvince,
        partnerHotelId: selectedHotelId,
      }));
    } else if (hotelMode === 'own') {
      setLuggageShipping((prev) => ({
        ...prev,
        destinationType: 'external',
        externalHotelName: ownHotelName,
        externalHotelAddress: ownHotelAddress,
      }));
    }
  }, [hotelMode, hotelProvince, selectedHotelId, ownHotelName, ownHotelAddress]);

  const sortedSelectedDates = useMemo(() => {
    const raw = [...selectedDates].sort();
    if (raw.length <= 1) return raw;
    return buildContiguousDateRange(raw[0], raw[raw.length - 1]);
  }, [selectedDates]);
  const startDate = sortedSelectedDates[0] || '';
  const endDate = sortedSelectedDates[sortedSelectedDates.length - 1] || '';

  const buildRentalDraftPayload = (reasonStep?: string) => {
    const bike = motorcycles.find((m) => m.id === selectedBikeId) || motorcycles[0];
    if (!bike || !draftId || confirmedBooking) return null;
    const trimmedName = customerName.trim();
    const trimmedEmail = customerEmail.trim();
    const trimmedPhone = customerPhone.trim();
    const hasEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
    const hasPhone = trimmedPhone.replace(/\D/g, '').length >= 6;
    if (!hasEmail && (!trimmedName || !hasPhone)) return null;

    const dateRangeLabel =
      startDate && endDate
        ? `${formatDateSpanish(startDate)}${pickupTime ? ` (${pickupTime} h)` : ''} — ${formatDateSpanish(endDate)}${returnTime ? ` (${returnTime} h)` : ''}`
        : 'Fechas por confirmar';

    const partnerList = getHotelsByProvince(hotelProvince);
    const partnerHotel =
      hotelMode === 'partner'
        ? partnerList.find((h) => h.id === selectedHotelId) || partnerList[0] || null
        : null;
    const nightsCount =
      sortedSelectedDates.length === 0
        ? 0
        : Math.max(1, diffDaysInclusive(startDate, endDate) > 1 ? diffDaysInclusive(startDate, endDate) - 1 : 1);
    const hotelLabel =
      hotelMode === 'partner' && partnerHotel
        ? `${partnerHotel.name} (${nightsCount} ${nightsCount === 1 ? 'noche' : 'noches'})`
        : hotelMode === 'own' && ownHotelName.trim()
          ? `Hotel propio: ${ownHotelName.trim()}`
          : 'Por definir';

    const driverDocsCount = [
      documentation.driverDniFront,
      documentation.driverDniBack,
      documentation.driverLicense,
    ].filter(Boolean).length;

    const abandonedStep =
      reasonStep ||
      (sortedSelectedDates.length === 0
        ? 'Selección de fechas'
        : !pickupTime || !returnTime
          ? 'Horarios de recogida y entrega'
          : hotelMode === null
            ? 'Elección de hotel'
            : !hasReadFullContract || !contractAccepted
              ? 'Datos de contacto / Condiciones'
              : hotelMode === 'partner' && !hotelReservationConfirmed
                ? 'Confirmación de hotel'
                : driverDocsCount < 3
                  ? 'Documentación pendiente'
                  : 'Paso de pago (sin confirmar)');

    const draftBikeSubtotal =
      Math.round(
        sortedSelectedDates.reduce(
          (sum, iso) => sum + getMotorcycleDayPriceEur(bike, iso, hotelMode === 'partner'),
          0
        ) * 100
      ) / 100;
    const draftGearSubtotal = calculateGearPricing(
      selectedGearItems,
      hotelMode === 'partner',
      Math.max(1, sortedSelectedDates.length)
    ).netTotalEur;
    const draftHotelSubtotal = partnerHotel ? partnerHotel.nightlyRateEur * nightsCount : 0;
    const draftLuggageSubtotal = needsLuggage
      ? getLuggagePackagePriceEur(luggageShipping.weightId, luggageShipping.tripType)
      : 0;
    const draftDepositEur = calculateRentalDepositEur(sortedSelectedDates.length);
    const estimatedTotalEur =
      Math.round(
        (draftBikeSubtotal +
          draftGearSubtotal +
          draftHotelSubtotal +
          draftLuggageSubtotal +
          draftDepositEur) *
          100
      ) / 100;

    return {
      id: draftId,
      kind: 'rental' as const,
      customerName: trimmedName,
      customerEmail: trimmedEmail,
      customerPhone: trimmedPhone,
      title: `${bike.brand} ${bike.model}`,
      dateRangeLabel,
      hotelLabel,
      abandonedStep,
      totalEur: estimatedTotalEur,
      summaryText: `Reserva no completada (${abandonedStep})\nMotocicleta: ${bike.brand} ${bike.model}\nFechas: ${dateRangeLabel}\nAlojamiento: ${hotelLabel}${
        draftDepositEur > 0 ? `\nFianza reembolsable (> ${MAX_DAYS_WITHOUT_DEPOSIT} días): ${draftDepositEur} €` : ''
      }\nTotal estimado: ${formatEurAmount(estimatedTotalEur)} €`,
    };
  };

  const sendIncompleteDraft = (reasonStep?: string) => {
    const payload = buildRentalDraftPayload(reasonStep);
    if (!payload) return;
    void fetch('/api/bookings/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify(payload),
    }).catch(() => {});
  };

  useEffect(() => {
    if (!isOpen || confirmedBooking) return;
    const payload = buildRentalDraftPayload();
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
    confirmedBooking,
    draftId,
    selectedBikeId,
    sortedSelectedDates,
    pickupTime,
    returnTime,
    hotelMode,
    hotelProvince,
    selectedHotelId,
    ownHotelName,
    selectedGearItems,
    needsLuggage,
    luggageShipping.weightId,
    luggageShipping.tripType,
    customerName,
    customerEmail,
    customerPhone,
    hasReadFullContract,
    contractAccepted,
    hotelReservationConfirmed,
    documentation.driverDniFront,
    documentation.driverDniBack,
    documentation.driverLicense,
    paymentConfirmed,
  ]);

  const handleRequestClose = () => {
    if (confirmedBooking) {
      onClose();
      return;
    }
    sendIncompleteDraft();
    setShowLeaveWarning(true);
  };

  useEffect(() => {
    if (!isOpen || confirmedBooking) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isOpen, confirmedBooking]);

  useEffect(() => {
    if (!isOpen || gearModalOpen || contractModalOpen || luggageModalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showLeaveWarning) {
          setShowLeaveWarning(false);
        } else {
          handleRequestClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    isOpen,
    gearModalOpen,
    contractModalOpen,
    luggageModalOpen,
    showLeaveWarning,
    confirmedBooking,
    hotelMode,
    selectedDates.length,
    needsLuggage,
    customerName,
    customerEmail,
  ]);

  const selectedBike = useMemo(
    () => motorcycles.find((m) => m.id === selectedBikeId) || motorcycles[0],
    [motorcycles, selectedBikeId]
  );

  const rentalDays = sortedSelectedDates.length;
  const rentalPeriod = useMemo(
    () =>
      startDate && endDate && pickupTime && returnTime
        ? calculate24hRentalDays(startDate, pickupTime, endDate, returnTime)
        : { days: 0, totalHours: 0, returnedEarlyWithoutBonus: false },
    [startDate, pickupTime, endDate, returnTime]
  );

  const hotelNights = useMemo(() => {
    if (sortedSelectedDates.length === 0) return 0;
    const calendarDays = diffDaysInclusive(startDate, endDate);
    return Math.max(1, calendarDays > 1 ? calendarDays - 1 : 1);
  }, [sortedSelectedDates.length, startDate, endDate]);

  const isEscapadaMode = hotelMode === 'partner';

  const gearPricing = useMemo(
    () => calculateGearPricing(selectedGearItems, isEscapadaMode, Math.max(1, rentalDays)),
    [selectedGearItems, isEscapadaMode, rentalDays]
  );

  const detailedGearLines = gearPricing.lines;
  const hasGearSelected = gearPricing.totalUnits > 0;
  const hasComplimentaryPack = gearPricing.hasComplimentaryPack;
  const gearSubtotal = gearPricing.netTotalEur;
  const gearUnitsCount = gearPricing.totalUnits;

  const driverUploadedCount = [
    documentation.driverDniFront,
    documentation.driverDniBack,
    documentation.driverLicense,
  ].filter(Boolean).length;
  const companionUploadedCount = [
    documentation.companionDniFront,
    documentation.companionDniBack,
  ].filter(Boolean).length;
  const isDriverDocsComplete = driverUploadedCount === 3;

  const hotelsInProvince = useMemo(
    () => getHotelsByProvince(hotelProvince),
    [hotelProvince]
  );

  const activeHotel = useMemo(() => {
    if (hotelMode !== 'partner') return null;
    return (
      hotelsInProvince.find((h) => h.id === selectedHotelId) ||
      hotelsInProvince[0] ||
      RECOMMENDED_HOTELS[0] ||
      null
    );
  }, [hotelMode, hotelsInProvince, selectedHotelId]);

  const luggageHotelsInProvince = useMemo(
    () => getHotelsByProvince(luggageShipping.partnerProvince),
    [luggageShipping.partnerProvince]
  );

  const luggagePartnerHotel = useMemo(
    () =>
      luggageHotelsInProvince.find((h) => h.id === luggageShipping.partnerHotelId) ||
      luggageHotelsInProvince[0] ||
      RECOMMENDED_HOTELS[0],
    [luggageHotelsInProvince, luggageShipping.partnerHotelId]
  );

  const activeLuggageId: LuggageOptionId = needsLuggage
    ? luggageShipping.tripType
    : 'none';
  const activeLuggagePackage = useMemo(
    () => getLuggagePackageById(luggageShipping.weightId),
    [luggageShipping.weightId]
  );
  const luggageTransitStatus = useMemo(
    () =>
      validateLuggageTransitWindow(
        luggageShipping.pickupDate,
        luggageShipping.hotelDeliveryDate
      ),
    [luggageShipping.pickupDate, luggageShipping.hotelDeliveryDate]
  );
  const isLuggagePickupComplete = Boolean(
    luggageShipping.pickupContactName.trim() &&
      luggageShipping.pickupContactPhone.trim() &&
      luggageShipping.pickupAddress.trim() &&
      luggageShipping.pickupPostalCode.trim() &&
      luggageShipping.pickupCity.trim() &&
      luggageShipping.pickupDate &&
      luggageShipping.pickupDate >= todayIso &&
      luggageShipping.packageNotes.trim() &&
      luggageTransitStatus.isValid &&
      (luggageShipping.destinationType === 'partner' ||
        (luggageShipping.externalHotelName.trim() &&
          luggageShipping.externalHotelAddress.trim()))
  );

  const bikeDayBreakdown = useMemo(() => {
    if (!selectedBike || sortedSelectedDates.length === 0) return [];
    return sortedSelectedDates.map((iso) => ({
      iso,
      priceEur: getMotorcycleDayPriceEur(selectedBike, iso, isEscapadaMode),
    }));
  }, [selectedBike, sortedSelectedDates, isEscapadaMode]);

  const bikeSubtotal = useMemo(
    () =>
      Math.round(bikeDayBreakdown.reduce((sum, item) => sum + item.priceEur, 0) * 100) /
      100,
    [bikeDayBreakdown]
  );

  const pricingLegend = useMemo(() => {
    if (!selectedBike || selectedBike.pricingMode !== 'weekday-tiered') {
      return `${formatEurAmount(selectedBike?.dailyRateEur || 0)} € / día`;
    }
    const mult = selectedBike.rateMultiplier ?? 1;
    const soloWk = formatEurAmount(50 * mult);
    const soloWkd = formatEurAmount(60 * mult);
    const escWk = formatEurAmount(60 * mult);
    const escWkd = formatEurAmount(75 * mult);
    return isEscapadaMode
      ? `Escapada: L–V ${escWk} € · S–D ${escWkd} € (Solo moto: ${soloWk}/${soloWkd} €)`
      : `Solo moto: L–V ${soloWk} € · S–D ${soloWkd} € (Con escapada: ${escWk}/${escWkd} €)`;
  }, [selectedBike, isEscapadaMode]);

  const hotelSubtotal = activeHotel ? activeHotel.nightlyRateEur * hotelNights : 0;
  const luggageSubtotal = needsLuggage
    ? getLuggagePackagePriceEur(luggageShipping.weightId, luggageShipping.tripType)
    : 0;
  const depositEur = useMemo(
    () => calculateRentalDepositEur(rentalDays),
    [rentalDays]
  );
  const totalEur =
    Math.round(
      (bikeSubtotal + gearSubtotal + hotelSubtotal + luggageSubtotal + depositEur) * 100
    ) / 100;

  const areHoursSelected = Boolean(pickupTime && returnTime);
  const areHoursConfirmed = areHoursSelected;
  const requiresHotelConfirmation = hotelMode === 'partner' && Boolean(activeHotel);
  const isHotelConfirmSatisfied = !requiresHotelConfirmation || hotelReservationConfirmed;
  const canFinalizePayment =
    areHoursConfirmed &&
    hasReadFullContract &&
    contractAccepted &&
    isHotelConfirmSatisfied &&
    paymentConfirmed;

  const paypalRecipientEmail = paymentConfig.paypalAccount || PAYPAL_EMAIL;
  const paypalCheckoutHref =
    paymentConfig.paypalUrl ||
    `https://www.paypal.com/cgi-bin/webscr?cmd=_xclick&business=${encodeURIComponent(
      paypalRecipientEmail
    )}&item_name=${encodeURIComponent(
      `Harley Experiences - ${selectedBike ? `${selectedBike.brand} ${selectedBike.model}` : 'Reserva'}`
    )}&amount=${encodeURIComponent(
      (Math.round(totalEur * 100) / 100).toFixed(2)
    )}&currency_code=EUR`;

  if (!isOpen || !selectedBike) return null;

  const isUntouchedDefaultPack = (items: SelectedGearEntry[]) =>
    items.length === DEFAULT_COMPLIMENTARY_GEAR.length &&
    DEFAULT_COMPLIMENTARY_GEAR.every((def) =>
      items.some((e) => e.itemId === def.itemId && e.quantity === def.quantity)
    );

  const handleSelectHotelMode = (nextMode: HotelSelectionMode) => {
    const prevMode = hotelMode;
    setHotelMode(nextMode);
    setFormError('');
    if (nextMode === 'partner') {
      if (selectedGearItems.length === 0) {
        setSelectedGearItems(DEFAULT_COMPLIMENTARY_GEAR);
      }
    } else if (prevMode === 'partner' && isUntouchedDefaultPack(selectedGearItems)) {
      setSelectedGearItems([]);
    }
  };

  const handleToggleGearSwitch = (nextChecked: boolean) => {
    if (nextChecked) {
      setSelectedGearItems(DEFAULT_COMPLIMENTARY_GEAR);
    } else {
      setSelectedGearItems([]);
    }
  };

  const handleInlineGearSizeChange = (itemId: string, size: string) => {
    setSelectedGearItems((prev) =>
      prev.map((entry) => (entry.itemId === itemId ? { ...entry, size } : entry))
    );
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPaymentField(key);
      setTimeout(() => setCopiedPaymentField(''), 2000);
    } catch {
      setCopiedPaymentField('');
    }
  };

  const processPaymentAndSave = async (method: PaymentMethod) => {
    if (isSubmittingBooking) return;
    if (sortedSelectedDates.length === 0) {
      setFormError(
        'Selecciona al menos un día en el calendario (en negro) para alquilar la moto.'
      );
      return;
    }
    if (sortedSelectedDates.some((iso) => blockedDatesSet.has(iso))) {
      setFormError(
        'Alguno de los días seleccionados no está disponible. Elige otras fechas disponibles en el calendario.'
      );
      return;
    }
    if (!pickupTime || !returnTime) {
      setFormError(
        'En el apartado 02 debes seleccionar hora de recogida y hora de entrega para poder continuar.'
      );
      hoursSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (hotelMode === null) {
      setFormError(
        'En el apartado 04 debes elegir una opción de hotel: Hotel de los nuestros, Tengo mi hotel o No quiero hotel.'
      );
      return;
    }
    if (hotelMode === 'own' && (!ownHotelName.trim() || !ownHotelAddress.trim())) {
      setFormError('Indica el nombre y la dirección completa de tu hotel.');
      return;
    }
    if (!customerName.trim() || !customerEmail.trim() || !customerPhone.trim()) {
      setFormError('Por favor, completa nombre, correo electrónico y teléfono de contacto.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setFormError('Introduce un correo electrónico válido para enviarte la confirmación.');
      return;
    }
    if (!licenseNumber.trim()) {
      setFormError('Indica tu número de permiso de conducción (A / A2 según cilindrada).');
      return;
    }
    if (needsLuggage && !isLuggagePickupComplete) {
      setFormError(
        'Pulsa «Organizar envío de maleta» en el apartado 05 para completar los datos de recogida, fecha, franja horaria y especificaciones (mín. 2 días laborables sin festivos).'
      );
      return;
    }
    if (selectedBike?.availability === 'coming-soon') {
      setFormError(
        'Esta motocicleta estará disponible próximamente. Selecciona una unidad disponible.'
      );
      return;
    }
    if (!hasReadFullContract || !contractAccepted) {
      setFormError(
        'Abre «Subir documentación y aceptar condiciones», lee las condiciones hasta el final y acéptalas antes de proceder al pago.'
      );
      return;
    }
    if (requiresHotelConfirmation && !hotelReservationConfirmed) {
      setFormError(
        `Debes marcar el check de confirmación de reserva en ${activeHotel?.name} antes de finalizar el pago.`
      );
      hotelConfirmSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!paymentConfirmed) {
      setFormError(
        'Debes marcar el check de confirmación de pago antes de finalizar la reserva.'
      );
      return;
    }

    setFormError('');
    setIsSubmittingBooking(true);

    const resolvedLuggageHotel =
      luggageShipping.destinationType === 'partner'
        ? luggagePartnerHotel.name
        : luggageShipping.externalHotelName.trim();
    const resolvedLuggageAddress =
      luggageShipping.destinationType === 'partner'
        ? `${luggagePartnerHotel.city} (${luggagePartnerHotel.province})`
        : luggageShipping.externalHotelAddress.trim();

    const { previews: _previews, ...cleanDocumentation } = documentation;
    const bookingId = `HE-${Math.floor(1000 + Math.random() * 9000)}`;

    const baseBooking: RentalBooking = {
      id: bookingId,
      createdAt: new Date().toISOString(),
      motorcycleId: selectedBike.id,
      motorcycleName: `${selectedBike.brand} ${selectedBike.model}`,
      startDate,
      endDate,
      pickupTime,
      returnTime,
      days: rentalDays,
      selectedGearItems,
      complimentaryPackIncluded: hasComplimentaryPack,
      gearTotalEur: gearSubtotal,
      hotelMode,
      includeHotel: hotelMode === 'partner',
      hotelProvince:
        hotelMode === 'partner' ? activeHotel?.province || hotelProvince : undefined,
      hotelId: hotelMode === 'partner' ? activeHotel?.id : undefined,
      hotelName: hotelMode === 'partner' ? activeHotel?.name : undefined,
      hotelReservationConfirmed:
        hotelMode === 'partner' ? hotelReservationConfirmed : undefined,
      ownHotelName: hotelMode === 'own' ? ownHotelName.trim() : undefined,
      ownHotelAddress: hotelMode === 'own' ? ownHotelAddress.trim() : undefined,
      nights: hotelMode === 'partner' ? hotelNights : 0,
      luggageOptionId: activeLuggageId,
      luggageWeightId: needsLuggage ? luggageShipping.weightId : undefined,
      luggagePriceEur: needsLuggage ? luggageSubtotal : 0,
      luggageDestinationType: needsLuggage ? luggageShipping.destinationType : undefined,
      luggageHotelName: needsLuggage ? resolvedLuggageHotel : undefined,
      luggageAddress: needsLuggage ? resolvedLuggageAddress : undefined,
      luggageShipping: needsLuggage ? luggageShipping : undefined,
      documentation: cleanDocumentation,
      contractAccepted: true,
      paymentMethod: method,
      paymentReference:
        method === 'paypal' && paypalPaymentCode.trim()
          ? paypalPaymentCode.trim()
          : bookingId,
      managementStatus: 'pendiente-verificacion',
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerPhone: customerPhone.trim(),
      licenseNumber: licenseNumber.trim().toUpperCase(),
      depositEur,
      totalEur,
    };

    const methodDisplay =
      method === 'bizum'
        ? 'Bizum'
        : method === 'paypal'
          ? paypalPaymentCode.trim()
            ? `PayPal (Cód: ${paypalPaymentCode.trim()})`
            : 'PayPal (confirmado)'
          : 'Transferencia bancaria';

    const hotelDisplay =
      hotelMode === 'partner' && activeHotel
        ? `${activeHotel.name} (${hotelNights} ${hotelNights === 1 ? 'noche' : 'noches'})`
        : hotelMode === 'own'
          ? `Hotel propio: ${ownHotelName.trim()}`
          : 'Sin hotel';

    let emailStatus: EmailDeliveryStatus = 'pending_smtp_config';
    let emailStatusNote =
      'Reserva registrada. Pulsa «Enviar resumen por correo» si deseas enviártelo desde tu gestor de email.';

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: bookingId,
          draftId: draftId || undefined,
          kind: 'rental',
          customerName: baseBooking.customerName,
          customerEmail: baseBooking.customerEmail,
          customerPhone: baseBooking.customerPhone,
          title: baseBooking.motorcycleName,
          dateRangeLabel: `${formatDateSpanish(startDate)} (${pickupTime} h) — ${formatDateSpanish(endDate)} (${returnTime} h)`,
          hotelLabel: hotelDisplay,
          paymentMethod: methodDisplay,
          totalEur: baseBooking.totalEur,
          documentationUploaded: isDriverDocsComplete,
          summaryText: buildRentalSummaryText(baseBooking),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          emailStatus?: EmailDeliveryStatus;
          emailStatusNote?: string;
        };
        if (data.emailStatus) emailStatus = data.emailStatus;
        if (data.emailStatusNote) emailStatusNote = data.emailStatusNote;
      }
    } catch {
      // Proceed cleanly with local state fallback
    } finally {
      setIsSubmittingBooking(false);
    }

    const finalBooking: RentalBooking = {
      ...baseBooking,
      emailStatus,
      emailStatusNote,
    };

    setConfirmedBooking(finalBooking);
    onConfirmBooking(finalBooking);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void processPaymentAndSave(selectedPaymentMethod);
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/60 backdrop-blur-md p-2 sm:p-4 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rental-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget && !showLeaveWarning) {
            handleRequestClose();
          }
        }}
      >
        <div className="relative w-full max-w-5xl bg-[#FAF9F6] border border-black/15 rounded-2xl shadow-[0_28px_70px_-15px_rgba(20,20,19,0.5),0_8px_24px_-6px_rgba(20,20,19,0.22)] overflow-hidden my-auto max-h-[95vh] flex flex-col">
          {/* Modal Header */}
          <div
            className={`flex items-center justify-between gap-4 px-5 border-b border-black/10 bg-white shrink-0 shadow-[0_2px_8px_rgba(20,20,19,0.03)] ${
              isGuidedMode ? 'py-2.5' : 'py-3.5'
            }`}
          >
            <div>
              <p className="text-[11px] text-[#A8541D] font-semibold">
                Configurador de Experiencia
              </p>
              <h2
                id="rental-modal-title"
                className={`font-serif font-semibold text-[#141413] leading-tight ${
                  isGuidedMode ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
                }`}
              >
                {confirmedBooking ? 'Reserva y Contrato Confirmados' : 'Alquiler de Motocicleta'}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleRequestClose}
              aria-label="Cerrar configurador"
              className="h-9 w-9 rounded-full bg-[#F1EEE7] hover:bg-[#E5E0D5] border border-black/10 flex items-center justify-center text-[#141413] shadow-sm transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Top Bar: Reserva Guiada Toggle right above Calendar / Configurator */}
          {!confirmedBooking && (
            <div className="px-5 py-2 bg-[#FDF7E5] border-b border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
              <div className="min-w-0 flex items-center gap-2">
                <p className="text-xs font-semibold text-[#141413] truncate">
                  {isGuidedMode
                    ? 'Reserva Guiada paso a paso'
                    : '¿Prefieres que te guiemos paso a paso?'}
                </p>
                {!isGuidedMode && (
                  <span className="hidden md:inline text-[11px] text-[#57534E] truncate">
                    · Reserva paso a paso sin calendario
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsGuidedMode((prev) => !prev);
                  setFormError('');
                }}
                className={`h-8 px-4 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isGuidedMode
                    ? 'bg-white border border-black/15 text-[#141413] hover:bg-[#EFECE4] shadow-sm'
                    : 'guided-green-cta text-white border border-[#16A34A]/60'
                }`}
              >
                <Compass className={`w-3.5 h-3.5 shrink-0 relative z-10 ${!isGuidedMode ? 'animate-pulse' : ''}`} />
                <span className="relative z-10">
                  {isGuidedMode ? 'Ver calendario completo' : 'Reserva Guiada'}
                </span>
              </button>
            </div>
          )}

          {confirmedBooking ? (
            <div className="p-6 sm:p-8 overflow-y-auto space-y-6 bg-[#FAF9F6]">
              <div className="flex items-start gap-4 p-5 rounded-xl bg-white border border-[#A8541D]/35 shadow-sm">
                <div className="h-10 w-10 rounded-full bg-[#141413] text-[#FAF9F6] flex items-center justify-center shrink-0">
                  <Check className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <p className="text-xs font-mono tabular-nums text-[#A8541D]">
                    Referencia {confirmedBooking.id} · Contrato de Experiencia aceptado
                  </p>
                  <h3 className="text-lg font-semibold text-[#141413] mt-0.5">
                    Tu experiencia está reservada, {confirmedBooking.customerName}
                  </h3>
                  <p className="text-sm text-[#615D57] mt-1">
                    Hemos registrado tu itinerario para{' '}
                    <strong className="text-[#141413]">
                      {confirmedBooking.motorcycleName}
                    </strong>{' '}
                    del {formatDateSpanish(confirmedBooking.startDate)} ({confirmedBooking.pickupTime || pickupTime}) al{' '}
                    {formatDateSpanish(confirmedBooking.endDate)} ({confirmedBooking.returnTime || returnTime}). Recibirás el contrato en{' '}
                    {confirmedBooking.customerEmail}.
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-white border border-black/10 divide-y divide-black/8 text-sm">
                <div className="flex items-center justify-between px-5 py-3.5">
                  <span className="text-[#615D57]">
                    Motocicleta ({confirmedBooking.days}{' '}
                    {confirmedBooking.days === 1 ? 'día' : 'días'} × 24 h desde{' '}
                    {confirmedBooking.pickupTime || pickupTime})
                  </span>
                  <span className="font-mono tabular-nums text-[#141413]">
                    {formatEurAmount(bikeSubtotal)} €
                  </span>
                </div>
                {confirmedBooking.complimentaryPackIncluded && (
                  <div className="flex items-center justify-between px-5 py-3.5">
                    <span className="text-[#15803D] font-medium">
                      Pack cortesía (1× Casco Jet + 1× Guantes Degend)
                    </span>
                    <span className="text-xs font-semibold text-[#15803D]">
                      Incluido
                    </span>
                  </div>
                )}
                {confirmedBooking.gearTotalEur > 0 && (
                  <div className="flex items-center justify-between px-5 py-3.5">
                    <span className="text-[#615D57]">
                      {confirmedBooking.complimentaryPackIncluded
                        ? `Equipamiento adicional (${gearUnitsCount} uds.)`
                        : `Cascos y equipamiento (${gearUnitsCount} uds.)`}
                    </span>
                    <span className="font-mono tabular-nums text-[#141413]">
                      {confirmedBooking.gearTotalEur} €
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <span className="text-[#615D57]">
                    {confirmedBooking.documentation?.driverDniFront &&
                    confirmedBooking.documentation?.driverDniBack &&
                    confirmedBooking.documentation?.driverLicense
                      ? `Documentación adjunta (Conductor: DNI ambas caras + Permiso${
                          confirmedBooking.documentation.hasCompanion &&
                          (confirmedBooking.documentation.companionDniFront ||
                            confirmedBooking.documentation.companionDniBack)
                            ? ' · Acompañante: DNI'
                            : ''
                        })`
                      : 'Documentación: obligatoria antes de la recogida (sin verificación en recogida no se realiza la escapada)'}
                  </span>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      confirmedBooking.documentation?.driverDniFront &&
                      confirmedBooking.documentation?.driverDniBack &&
                      confirmedBooking.documentation?.driverLicense
                        ? 'text-[#15803D]'
                        : 'text-[#A8541D]'
                    }`}
                  >
                    {confirmedBooking.documentation?.driverDniFront &&
                    confirmedBooking.documentation?.driverDniBack &&
                    confirmedBooking.documentation?.driverLicense
                      ? 'Subida'
                      : 'Pendiente'}
                  </span>
                </div>
                {confirmedBooking.hotelMode === 'partner' && confirmedBooking.hotelName && (
                  <div className="flex items-center justify-between px-5 py-3.5">
                    <span className="text-[#615D57]">
                      {confirmedBooking.hotelName} ({confirmedBooking.hotelProvince} ·{' '}
                      {confirmedBooking.nights}{' '}
                      {confirmedBooking.nights === 1 ? 'noche' : 'noches'})
                    </span>
                    <span className="font-mono tabular-nums text-[#141413]">
                      {hotelSubtotal} €
                    </span>
                  </div>
                )}
                {confirmedBooking.hotelMode === 'own' && confirmedBooking.ownHotelName && (
                  <div className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="text-[#615D57]">
                      <span>Tu hotel: {confirmedBooking.ownHotelName}</span>
                      {confirmedBooking.ownHotelAddress && (
                        <span className="block text-xs text-[#615D57]">
                          {confirmedBooking.ownHotelAddress}
                        </span>
                      )}
                    </div>
                    <span className="font-mono tabular-nums text-[#141413] shrink-0">0 €</span>
                  </div>
                )}
                {confirmedBooking.hotelMode === 'none' && (
                  <div className="flex items-center justify-between px-5 py-3.5">
                    <span className="text-[#615D57]">Alojamiento: No quiero hotel</span>
                    <span className="font-mono tabular-nums text-[#141413]">0 €</span>
                  </div>
                )}
                {confirmedBooking.luggageOptionId !== 'none' && (
                  <div className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="text-[#615D57]">
                      <span>
                        Envío maleta {activeLuggagePackage.weightKg} kg (
                        {confirmedBooking.luggageOptionId === 'round-trip'
                          ? 'Ida y vuelta'
                          : 'Solo ida'}
                        )
                      </span>
                      {confirmedBooking.luggageShipping && (
                        <span className="block text-xs text-[#615D57]">
                          Recogida: {formatDateSpanish(confirmedBooking.luggageShipping.pickupDate)} (
                          {confirmedBooking.luggageShipping.pickupTimeSlot}) ·{' '}
                          {confirmedBooking.luggageShipping.pickupAddress}
                        </span>
                      )}
                      {confirmedBooking.luggageHotelName && (
                        <span className="block text-xs text-[#A8541D]">
                          Destino: {confirmedBooking.luggageHotelName} —{' '}
                          {confirmedBooking.luggageAddress}
                        </span>
                      )}
                    </div>
                    <span className="font-mono tabular-nums text-[#141413] shrink-0">
                      {confirmedBooking.luggagePriceEur ?? luggageSubtotal} €
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between px-5 py-4 bg-[#F6F4EF]">
                  <span className="font-semibold text-[#141413]">
                    Total de la Experiencia
                  </span>
                  <span className="text-lg font-mono font-semibold tabular-nums text-[#A8541D]">
                    {formatEurAmount(confirmedBooking.totalEur)} €
                  </span>
                </div>
              </div>

              {confirmedBooking.hotelMode === 'partner' && activeHotel && (
                <div className="rounded-xl bg-white border border-[#A8541D]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-[#57534E] leading-relaxed">
                    <p className="font-semibold text-[#141413]">
                      Confirma tu alojamiento en {activeHotel.name}
                    </p>
                    <p className="mt-0.5">
                      Te recomendamos verificar de nuevo las fechas (
                      {formatDateSpanish(confirmedBooking.startDate)} –{' '}
                      {formatDateSpanish(confirmedBooking.endDate)}) en la web oficial del hotel al
                      realizar la reserva.
                    </p>
                  </div>
                  <a
                    href={getHotelBookingUrl(
                      activeHotel,
                      confirmedBooking.startDate,
                      confirmedBooking.endDate
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 py-2 rounded-full border border-[#141413]/20 bg-[#FAF9F6] hover:bg-[#EFECE4] text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Confirmar reserva con el hotel</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#A8541D]" />
                  </a>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-3 rounded-full bg-[#141413] text-[#FAF9F6] text-sm font-semibold hover:bg-[#2B2927] transition-colors"
                >
                  Volver a Harley Experiences
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="overflow-y-auto flex-1">
              {isGuidedMode ? (
                <GuidedReservationWizard
                  todayIso={todayIso}
                  rentalTimeSlots={RENTAL_TIME_SLOTS}
                  motorcycles={motorcycles}
                  selectedBike={selectedBike}
                  onSelectBike={(bike) => {
                    if (bike.availability === 'coming-soon') return;
                    setSelectedBikeId(bike.id);
                    const mappedProv = toHotelProvince(bike.province);
                    setHotelProvince(mappedProv);
                    const firstHotel = getHotelsByProvince(mappedProv)[0];
                    if (firstHotel) setSelectedHotelId(firstHotel.id);
                  }}
                  selectedDates={selectedDates}
                  blockedDates={blockedDates}
                  onChangeSelectedDates={(dates) => {
                    setSelectedDates(dates);
                    const sorted = [...dates].sort();
                    const first = sorted[0];
                    const last = sorted[sorted.length - 1];
                    if (first && last) {
                      setLuggageShipping((prev) => ({
                        ...prev,
                        hotelDeliveryDate: first,
                        pickupDate: prev.pickupDate || addBusinessDaysIso(first, -2),
                        returnPickupDate: last,
                      }));
                    }
                    setFormError('');
                  }}
                  pickupTime={pickupTime}
                  returnTime={returnTime}
                  onConfirmHours={(pTime, rTime) => {
                    setPickupTime(pTime);
                    setReturnTime(rTime);
                    setHoursError('');
                    setFormError('');
                  }}
                  selectedGearItems={selectedGearItems}
                  onChangeSelectedGearItems={setSelectedGearItems}
                  isEscapadaMode={isEscapadaMode}
                  gearPricing={gearPricing}
                  hotelMode={hotelMode}
                  onSelectHotelMode={handleSelectHotelMode}
                  hotelProvince={hotelProvince}
                  onChangeHotelProvince={setHotelProvince}
                  selectedHotelId={selectedHotelId}
                  onSelectHotelId={setSelectedHotelId}
                  activeHotel={activeHotel}
                  ownHotelName={ownHotelName}
                  onChangeOwnHotelName={setOwnHotelName}
                  ownHotelAddress={ownHotelAddress}
                  onChangeOwnHotelAddress={setOwnHotelAddress}
                  needsLuggage={needsLuggage}
                  onToggleNeedsLuggage={setNeedsLuggage}
                  luggageShipping={luggageShipping}
                  onChangeLuggageShipping={setLuggageShipping}
                  isLuggagePickupComplete={isLuggagePickupComplete}
                  luggageTransitStatus={luggageTransitStatus}
                  onOpenLuggageModal={() => setLuggageModalOpen(true)}
                  luggageSubtotal={luggageSubtotal}
                  luggagePartnerHotel={luggagePartnerHotel}
                  rentalDays={rentalDays}
                  hotelNights={hotelNights}
                  bikeSubtotal={bikeSubtotal}
                  gearSubtotal={gearSubtotal}
                  hotelSubtotal={hotelSubtotal}
                  depositEur={depositEur}
                  totalEur={totalEur}
                  customerName={customerName}
                  onChangeCustomerName={setCustomerName}
                  customerEmail={customerEmail}
                  onChangeCustomerEmail={setCustomerEmail}
                  customerPhone={customerPhone}
                  onChangeCustomerPhone={setCustomerPhone}
                  licenseNumber={licenseNumber}
                  onChangeLicenseNumber={setLicenseNumber}
                  documentation={documentation}
                  driverUploadedCount={driverUploadedCount}
                  companionUploadedCount={companionUploadedCount}
                  isDriverDocsComplete={isDriverDocsComplete}
                  hasReadFullContract={hasReadFullContract}
                  contractAccepted={contractAccepted}
                  onToggleContractAccepted={setContractAccepted}
                  onOpenContractModal={() => {
                    setContractFocusDocs(true);
                    setContractModalOpen(true);
                  }}
                  requiresHotelConfirmation={requiresHotelConfirmation}
                  hotelReservationConfirmed={hotelReservationConfirmed}
                  onToggleHotelReservationConfirmed={setHotelReservationConfirmed}
                  hotelWebsiteVisited={hotelWebsiteVisited}
                  onMarkHotelWebsiteVisited={() => setHotelWebsiteVisited(true)}
                  selectedPaymentMethod={selectedPaymentMethod}
                  onSelectPaymentMethod={(m) => {
                    setSelectedPaymentMethod(m);
                    setPaymentConfirmed(false);
                  }}
                  paypalPaymentCode={paypalPaymentCode}
                  onChangePaypalPaymentCode={setPaypalPaymentCode}
                  paymentConfirmed={paymentConfirmed}
                  onTogglePaymentConfirmed={setPaymentConfirmed}
                  paymentConfig={paymentConfig}
                  paypalCheckoutHref={paypalCheckoutHref}
                  paypalRecipientEmail={paypalRecipientEmail}
                  copiedPaymentField={copiedPaymentField}
                  onCopyPaymentField={handleCopyText}
                  canFinalizePayment={canFinalizePayment}
                  isSubmittingBooking={isSubmittingBooking}
                  formError={formError}
                  onClearFormError={() => setFormError('')}
                  onSetFormError={setFormError}
                  onOpenLegal={onOpenLegal}
                />
              ) : (
              <div className="grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-black/8">
                {/* Left Column */}
                <div className="lg:col-span-7 p-6 space-y-6 bg-[#FAF9F6]">
                  {/* 1. Selected Motorcycle Selector */}
                  <section aria-labelledby="step-bike">
                    <div className="flex items-center justify-between mb-3">
                      <h3 id="step-bike" className="text-sm font-semibold text-[#141413]">
                        01. Motocicleta seleccionada
                      </h3>
                      <span className="text-xs font-mono tabular-nums text-[#A8541D] font-medium">
                        {selectedBike.pricingMode === 'weekday-tiered'
                          ? `Desde ${formatEurAmount(selectedBike.dailyRateEur)} € / día`
                          : `${formatEurAmount(selectedBike.dailyRateEur)} € / día`}
                      </span>
                    </div>

                    <div
                      className={`grid grid-cols-1 gap-2.5 ${
                        motorcycles.length === 1
                          ? ''
                          : motorcycles.length === 2
                            ? 'sm:grid-cols-2'
                            : 'sm:grid-cols-3'
                      }`}
                    >
                      {motorcycles.map((bike) => {
                        const isComingSoon = bike.availability === 'coming-soon';
                        const active = bike.id === selectedBike.id && !isComingSoon;
                        const isSingle = motorcycles.length === 1;
                        return (
                          <button
                            key={bike.id}
                            type="button"
                            disabled={isComingSoon}
                            onClick={() => {
                              if (isComingSoon) return;
                              setSelectedBikeId(bike.id);
                              const mappedProv = toHotelProvince(bike.province);
                              setHotelProvince(mappedProv);
                              const firstHotel = getHotelsByProvince(mappedProv)[0];
                              if (firstHotel) setSelectedHotelId(firstHotel.id);
                            }}
                            className={`group text-left rounded-xl overflow-hidden border transition-all duration-150 ${
                              isSingle ? 'flex flex-col sm:flex-row sm:items-center' : 'flex flex-col'
                            } ${
                              isComingSoon
                                ? 'border-black/8 bg-[#F6F4EF] opacity-70 cursor-not-allowed'
                                : active
                                  ? 'border-[#141413] bg-white shadow-[0_2px_8px_rgba(20,20,19,0.08)]'
                                  : 'border-black/10 bg-white hover:border-black/25'
                            }`}
                          >
                            <div
                              className={`relative overflow-hidden bg-[#1B1A18] ${
                                isSingle ? 'aspect-[16/10] sm:w-52 shrink-0' : 'aspect-[16/10] w-full'
                              }`}
                            >
                              {bike.fullFrame && (
                                <img
                                  src={bike.image}
                                  alt=""
                                  aria-hidden="true"
                                  className="absolute inset-0 w-full h-full object-cover blur-lg scale-110 brightness-90 pointer-events-none"
                                />
                              )}
                              <SafeImage
                                src={bike.image}
                                alt={`${bike.brand} ${bike.model}`}
                                className={`relative z-10 w-full h-full ${
                                  bike.fullFrame
                                    ? 'object-contain object-center'
                                    : `object-cover ${bike.imageClassName || ''}`
                                } ${isComingSoon ? 'grayscale-[35%]' : ''}`}
                              />
                              <span
                                className={`absolute top-2 left-2 z-20 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  isComingSoon
                                    ? 'bg-[#141413]/80 text-[#FAF9F6]'
                                    : 'bg-[#15803D] text-white'
                                }`}
                              >
                                {isComingSoon ? 'Próximamente' : 'Disponible'}
                              </span>
                              <PhotoWatermark className="bottom-2 right-2 w-14 sm:w-16" />
                            </div>
                            <div className={isSingle ? 'p-3.5 space-y-1 min-w-0' : 'p-2.5'}>
                              <p className="text-[11px] text-[#615D57] truncate">
                                {bike.brand} · {bike.displacementCc} cc · {bike.seats}{' '}
                                {bike.seats === 1 ? 'plaza' : 'plazas'} · {bike.province}
                              </p>
                              <p className="text-sm font-semibold text-[#141413] truncate">
                                {bike.model}
                              </p>
                              {isSingle && (
                                <p className="text-[11px] text-[#57534E] line-clamp-2">
                                  {bike.summary}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* 2. Calendar of Dates & 24h Pickup/Return Hours */}
                  <section aria-labelledby="step-dates" className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CalendarDays className="w-4 h-4 text-[#A8541D]" />
                        <h3 id="step-dates" className="text-sm font-semibold text-[#141413]">
                          02. Fechas y hora de recogida (cómputo 24 h)
                        </h3>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-[#615D57]">
                        {rentalDays} {rentalDays === 1 ? 'día' : 'días'} ({rentalDays * 24} h máx.)
                        {depositEur > 0 && (
                          <span className="ml-1.5 font-semibold text-[#A8541D]">
                            · +{LONG_RENTAL_DEPOSIT_EUR} € fianza
                          </span>
                        )}
                      </span>
                    </div>
                    <DateRangeCalendar
                      selectedDates={selectedDates}
                      blockedDates={blockedDates}
                      getDayPriceEur={(iso) =>
                        getMotorcycleDayPriceEur(selectedBike, iso, isEscapadaMode)
                      }
                      pricingLegend={pricingLegend}
                      onChangeSelectedDates={(dates) => {
                        setSelectedDates(dates);
                        const sorted = [...dates].sort();
                        const first = sorted[0];
                        const last = sorted[sorted.length - 1];
                          if (first && last) {
                            setLuggageShipping((prev) => ({
                              ...prev,
                              hotelDeliveryDate: first,
                              pickupDate: prev.pickupDate || addBusinessDaysIso(first, -2),
                              returnPickupDate: last,
                            }));
                          }
                        setFormError('');
                      }}
                    />

                    {/* Pickup & Return Time Selectors (Mandatory) */}
                    <div
                      ref={hoursSectionRef}
                      className="rounded-xl bg-white border border-black/10 p-4 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="pickup-time-select"
                            className="flex items-center gap-1.5 text-xs font-semibold text-[#141413]"
                          >
                            <Clock className="w-3.5 h-3.5 text-[#A8541D]" />
                            <span>Hora de recogida (obligatoria)</span>
                          </label>
                          <select
                            ref={pickupSelectRef}
                            id="pickup-time-select"
                            value={pickupTime}
                            onChange={(e) => {
                              setPickupTime(e.target.value);
                              setHoursError('');
                              setFormError('');
                            }}
                            className={`w-full h-10 px-3 rounded-xl border text-xs font-mono focus:bg-white focus:outline-none ${
                              pickupTime
                                ? 'bg-[#FAF9F6] border-black/15 text-[#141413] focus:border-[#A8541D]'
                                : 'bg-[#FEF2F2]/60 border-[#DC2626]/45 text-[#991B1B] focus:border-[#DC2626]'
                            }`}
                          >
                            <option value="" disabled>
                              Selecciona hora de recogida...
                            </option>
                            {RENTAL_TIME_SLOTS.map((slot) => (
                              <option key={slot} value={slot}>
                                {slot} h
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="return-time-select"
                            className="flex items-center gap-1.5 text-xs font-semibold text-[#141413]"
                          >
                            <Clock className="w-3.5 h-3.5 text-[#615D57]" />
                            <span>Hora de entrega (obligatoria)</span>
                          </label>
                          <select
                            ref={returnSelectRef}
                            id="return-time-select"
                            value={returnTime}
                            onChange={(e) => {
                              setReturnTime(e.target.value);
                              setHoursError('');
                              setFormError('');
                            }}
                            className={`w-full h-10 px-3 rounded-xl border text-xs font-mono focus:bg-white focus:outline-none ${
                              returnTime
                                ? 'bg-[#FAF9F6] border-black/15 text-[#141413] focus:border-[#A8541D]'
                                : 'bg-[#FEF2F2]/60 border-[#DC2626]/45 text-[#991B1B] focus:border-[#DC2626]'
                            }`}
                          >
                            <option value="" disabled>
                              Selecciona hora de entrega...
                            </option>
                            {RENTAL_TIME_SLOTS.map((slot) => (
                              <option key={slot} value={slot}>
                                {slot} h
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (!pickupTime) {
                              setHoursError(
                                'Selecciona la hora de recogida y la hora de entrega para quedar confirmadas.'
                              );
                              pickupSelectRef.current?.focus();
                              return;
                            }
                            if (!returnTime) {
                              setHoursError(
                                'Selecciona también la hora de entrega para quedar confirmadas.'
                              );
                              returnSelectRef.current?.focus();
                              return;
                            }
                            setHoursError('');
                            setFormError('');
                          }}
                          className={`w-full min-h-[42px] px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                            areHoursConfirmed
                              ? 'bg-[#15803D] hover:bg-[#166534] text-white'
                              : 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                          }`}
                        >
                          {areHoursConfirmed ? (
                            <>
                              <Check className="w-4 h-4 shrink-0" />
                              <span>
                                Horario confirmado · Recogida {pickupTime} h / Entrega {returnTime} h
                              </span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-4 h-4 shrink-0" />
                              <span>
                                {!pickupTime && !returnTime
                                  ? 'Selecciona hora de recogida y entrega (obligatorio)'
                                  : !pickupTime
                                    ? 'Falta elegir la hora de recogida'
                                    : 'Falta elegir la hora de entrega'}
                              </span>
                            </>
                          )}
                        </button>

                        {hoursError && (
                          <p role="alert" className="text-[11px] font-medium text-[#B91C1C]">
                            {hoursError}
                          </p>
                        )}
                      </div>

                      <div className="rounded-lg bg-[#FDF7E5] border border-black/8 px-3 py-2 text-[11px] text-[#57534E] leading-relaxed">
                        {pickupTime ? (
                          <>
                            <strong className="text-[#141413]">
                              Cada día cuenta 24 horas desde las {pickupTime} h
                            </strong>{' '}
                            ({pricingLegend}).{' '}
                            {rentalPeriod.returnedEarlyWithoutBonus
                              ? `Si devuelves antes de la hora límite (${pickupTime} h) no hay bonificación: se factura el periodo completo (${rentalDays} ${
                                  rentalDays === 1 ? 'día' : 'días'
                                }).`
                              : 'Si la devolución se realiza antes de cumplir la hora límite del periodo contratado no existe bonificación ni descuento.'}
                          </>
                        ) : (
                          <>
                            <strong className="text-[#141413]">
                              Cada día cuenta 24 horas desde la hora de recogida
                            </strong>{' '}
                            ({pricingLegend}). Al elegir ambas horas se confirmará en verde
                            automáticamente.
                          </>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* 3. Safety Gear: Complimentary only on Escapada (moto + partner hotel); paid in Solo Moto */}
                  <section aria-labelledby="step-gear" className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-[#A8541D]" />
                        <h3 id="step-gear" className="text-sm font-semibold text-[#141413]">
                          03. Cascos y material de seguridad
                        </h3>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                          isEscapadaMode
                            ? 'text-[#15803D] bg-[#15803D]/10'
                            : 'text-[#A8541D] bg-[#A8541D]/12'
                        }`}
                      >
                        {isEscapadaMode
                          ? 'Pack cortesía incluido (escapada)'
                          : hotelMode === null
                            ? 'Cortesía solo en escapada'
                            : 'Con cargo (solo moto)'}
                      </span>
                    </div>

                    <AppleSwitch
                      id="toggle-gear"
                      checked={hasGearSelected}
                      onChange={handleToggleGearSwitch}
                      label={
                        isEscapadaMode
                          ? 'Incluir pack cortesía (Casco Jet + Guantes) y equipamiento opcional'
                          : 'Añadir casco, guantes y equipamiento opcional (con cargo)'
                      }
                      description={
                        isEscapadaMode
                          ? 'Tu escapada en hotel seleccionado incluye el pack cortesía (1 Casco Jet Clásico + 1 par de Guantes Degend sin coste). Puedes añadir cascos Sena, chaquetas de piel y vaqueros por día.'
                          : 'En alquiler solo moto no hay cortesía: Casco Jet (8 €/día) y Guantes Degend (3 €/día) llevan cargo. Si eliges «Hotel de los nuestros» (escapada) en el paso 04 pasarán a ser cortesía.'
                      }
                      priceLabel={
                        hasGearSelected
                          ? gearSubtotal === 0
                            ? 'Incluido'
                            : `${gearSubtotal} €`
                          : 'Sin equipamiento'
                      }
                    />

                    {!hasGearSelected && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setGearModalOpen(true)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A8541D] hover:text-[#141413] transition-colors px-1 py-0.5"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>Elegir casco, guantes o prenda suelta</span>
                        </button>
                      </div>
                    )}

                    {hasGearSelected && (
                      <div className="rounded-xl bg-white border border-black/10 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-semibold text-[#141413]">
                            Equipamiento seleccionado ({gearUnitsCount}{' '}
                            {gearUnitsCount === 1 ? 'artículo' : 'artículos'})
                          </span>
                          <button
                            type="button"
                            onClick={() => setGearModalOpen(true)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A8541D] hover:text-[#141413] transition-colors"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>Cambiar o añadir más</span>
                          </button>
                        </div>

                        <div className="divide-y divide-black/6 text-xs">
                          {detailedGearLines.map((line) => (
                            <div
                              key={line.itemId}
                              className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-10 h-10 rounded-lg border border-black/8 bg-white p-1 shrink-0">
                                  <SafeImage
                                    src={line.item.image}
                                    alt={line.item.name}
                                    className="w-full h-full object-contain"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[#141413] truncate font-medium">
                                    <strong className="font-mono tabular-nums">
                                      {line.quantity}×
                                    </strong>{' '}
                                    {line.item.name}
                                  </p>
                                  {!COMPLIMENTARY_GEAR_IDS.has(line.itemId) &&
                                    line.item.sizes.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1 mt-1">
                                        <span className="text-[11px] text-[#615D57] mr-1">
                                          {line.item.sizes.length === 1 ? 'Talla única:' : 'Talla:'}
                                        </span>
                                        {line.item.sizes.length === 1 ? (
                                          <span className="min-w-[24px] h-5 px-1.5 rounded text-[10px] font-mono bg-[#141413] text-[#FAF9F6] font-semibold inline-flex items-center justify-center">
                                            {line.item.sizes[0]}
                                          </span>
                                        ) : (
                                          line.item.sizes.map((sz) => (
                                            <button
                                              key={sz}
                                              type="button"
                                              onClick={() =>
                                                handleInlineGearSizeChange(line.itemId, sz)
                                              }
                                              className={`min-w-[24px] h-5 px-1.5 rounded text-[10px] font-mono transition-colors ${
                                                line.size === sz
                                                  ? 'bg-[#141413] text-[#FAF9F6] font-semibold'
                                                  : 'bg-[#F6F4EF] text-[#615D57] hover:text-[#141413]'
                                              }`}
                                            >
                                              {sz}
                                            </button>
                                          ))
                                        )}
                                      </div>
                                    )}
                                </div>
                              </div>
                              <div className="text-right shrink-0 pl-12 sm:pl-0">
                                {line.complimentaryUnits > 0 ? (
                                  line.paidUnits === 0 ? (
                                    <span className="text-[11px] font-semibold text-[#15803D] bg-[#15803D]/10 px-2 py-0.5 rounded-full">
                                      Pack cortesía · Incluido
                                    </span>
                                  ) : (
                                    <div className="flex flex-col items-end gap-0.5">
                                      <span className="font-mono tabular-nums font-semibold text-[#141413]">
                                        {line.netEur} €
                                      </span>
                                      <span className="text-[10px] font-medium text-[#15803D]">
                                        1.ª ud. cortesía + {line.paidUnits} extra
                                      </span>
                                    </div>
                                  )
                                ) : (
                                  <div className="flex flex-col items-end gap-0.5">
                                    <span className="font-mono tabular-nums text-[#141413] font-medium">
                                      {line.netEur} €
                                    </span>
                                    <span className="text-[10px] text-[#615D57] font-mono tabular-nums">
                                      {line.item.dailyRateEur} €/día × {Math.max(1, rentalDays)} {Math.max(1, rentalDays) === 1 ? 'día' : 'días'}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </section>

                  {/* 4. Mandatory Hotel Selection: Hotel de los nuestros / Tengo mi hotel / No quiero hotel */}
                  <section aria-labelledby="step-hotel" className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-[#A8541D]" />
                        <h3 id="step-hotel" className="text-sm font-semibold text-[#141413]">
                          04. Alojamiento en ruta (selección obligatoria)
                        </h3>
                      </div>
                      <span
                        className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                          hotelMode === null
                            ? 'bg-[#A8541D]/12 text-[#A8541D]'
                            : 'bg-[#141413]/8 text-[#141413]'
                        }`}
                      >
                        {hotelMode === null
                          ? 'Elige una opción'
                          : hotelMode === 'partner' && activeHotel
                            ? `Desde ${activeHotel.nightlyRateEur} €/noche`
                            : hotelMode === 'own'
                              ? 'Tu propio hotel'
                              : 'Sin alojamiento'}
                      </span>
                    </div>

                    <div
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                      role="radiogroup"
                      aria-label="Opción de alojamiento"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={hotelMode === 'partner'}
                        onClick={() => handleSelectHotelMode('partner')}
                        className={`text-left p-3.5 rounded-xl border transition-all ${
                          hotelMode === 'partner'
                            ? 'border-[#141413] bg-white shadow-[0_2px_8px_rgba(20,20,19,0.08)]'
                            : 'border-black/10 bg-white hover:border-black/25'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#141413]">
                          Hotel de los nuestros
                        </p>
                        <p className="text-[11px] text-[#615D57] mt-0.5">
                          Hoteles boutique seleccionados (tarifa escapada + Casco Jet y guantes de cortesía)
                        </p>
                      </button>

                      <button
                        type="button"
                        role="radio"
                        aria-checked={hotelMode === 'own'}
                        onClick={() => handleSelectHotelMode('own')}
                        className={`text-left p-3.5 rounded-xl border transition-all ${
                          hotelMode === 'own'
                            ? 'border-[#141413] bg-white shadow-[0_2px_8px_rgba(20,20,19,0.08)]'
                            : 'border-black/10 bg-white hover:border-black/25'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#141413]">Tengo mi hotel</p>
                        <p className="text-[11px] text-[#615D57] mt-0.5">
                          Indica tu reserva (tarifa solo moto · casco y guantes con cargo)
                        </p>
                      </button>

                      <button
                        type="button"
                        role="radio"
                        aria-checked={hotelMode === 'none'}
                        onClick={() => handleSelectHotelMode('none')}
                        className={`text-left p-3.5 rounded-xl border transition-all ${
                          hotelMode === 'none'
                            ? 'border-[#141413] bg-white shadow-[0_2px_8px_rgba(20,20,19,0.08)]'
                            : 'border-black/10 bg-white hover:border-black/25'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#141413]">No quiero hotel</p>
                        <p className="text-[11px] text-[#615D57] mt-0.5">
                          Solo moto desde 50 €/día (casco y guantes con cargo si se solicitan)
                        </p>
                      </button>
                    </div>

                    {hotelMode === 'own' && (
                      <div className="rounded-xl bg-white border border-black/10 p-4 space-y-2.5">
                        <p className="text-xs font-semibold text-[#141413]">
                          Datos de tu hotel reservado
                        </p>
                        <input
                          type="text"
                          placeholder="Nombre del hotel *"
                          value={ownHotelName}
                          onChange={(e) => setOwnHotelName(e.target.value)}
                          className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                        />
                        <input
                          type="text"
                          placeholder="Dirección completa del hotel (calle, localidad y CP) *"
                          value={ownHotelAddress}
                          onChange={(e) => setOwnHotelAddress(e.target.value)}
                          className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                        />
                      </div>
                    )}

                    {hotelMode === 'partner' && (
                      <div className="space-y-3">
                        <SegmentedControl
                          ariaLabel="Provincia del hotel recomendado"
                          value={hotelProvince}
                          onChange={(v) => {
                            const nextProv = v as HotelProvince;
                            setHotelProvince(nextProv);
                            const firstHotel = getHotelsByProvince(nextProv)[0];
                            if (firstHotel) setSelectedHotelId(firstHotel.id);
                          }}
                          options={HOTEL_PROVINCES.map((prov) => {
                            const list = getHotelsByProvince(prov);
                            const minPrice = Math.min(...list.map((h) => h.nightlyRateEur));
                            return {
                              value: prov,
                              label: prov,
                              sublabel:
                                list.length > 1
                                  ? `${list.length} · desde ${minPrice} €`
                                  : `desde ${minPrice} €`,
                            };
                          })}
                        />

                        {hotelsInProvince.length > 1 && (
                          <div
                            className={`grid grid-cols-1 gap-2 ${
                              hotelsInProvince.length === 2 || hotelsInProvince.length === 4
                                ? 'sm:grid-cols-2'
                                : 'sm:grid-cols-3'
                            }`}
                            role="radiogroup"
                            aria-label={`Elegir hotel en ${hotelProvince}`}
                          >
                            {hotelsInProvince.map((hotelOption) => {
                              const isSelected = activeHotel?.id === hotelOption.id;
                              return (
                                <button
                                  key={hotelOption.id}
                                  type="button"
                                  role="radio"
                                  aria-checked={isSelected}
                                  onClick={() => setSelectedHotelId(hotelOption.id)}
                                  className={`text-left p-2.5 rounded-xl border transition-all ${
                                    isSelected
                                      ? 'border-[#141413] bg-white shadow-[0_2px_8px_rgba(20,20,19,0.07)]'
                                      : 'border-black/10 bg-white/80 hover:border-black/25'
                                  }`}
                                >
                                  <p className="text-xs font-semibold text-[#141413] truncate">
                                    {hotelOption.name}
                                  </p>
                                  <p className="text-[11px] text-[#615D57] truncate mt-0.5">
                                    {hotelOption.city.split(',')[0]}
                                  </p>
                                  <p className="text-[11px] font-mono tabular-nums text-[#A8541D] font-semibold mt-1">
                                    Desde {hotelOption.nightlyRateEur} €/noche
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {activeHotel && (() => {
                          const photos = activeHotel.images;
                          const safePhotoIdx = activeHotelPhotoIdx % Math.max(1, photos.length);
                          const currentPhoto = photos[safePhotoIdx] || {
                            src: activeHotel.image,
                            alt: activeHotel.name,
                            caption: activeHotel.name,
                          };
                          return (
                            <div className="rounded-xl bg-white border border-black/10 overflow-hidden">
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
                                <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#141413]/75 text-[#FAF9F6] text-[11px] font-medium backdrop-blur-sm inline-flex items-center gap-1 max-w-[65%]">
                                  <MapPin className="w-3 h-3 text-[#E5B88B] shrink-0" />
                                  <span className="truncate">
                                    {activeHotel.city.split(',')[0].trim()}, {activeHotel.province}
                                  </span>
                                </div>
                                <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#141413]/75 text-[#FAF9F6] text-[11px] font-mono tabular-nums backdrop-blur-sm">
                                  {safePhotoIdx + 1} / {photos.length}
                                </span>
                                {photos.length > 1 && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setActiveHotelPhotoIdx(
                                          (prev) =>
                                            (prev - 1 + photos.length) %
                                            Math.max(1, photos.length)
                                        )
                                      }
                                      aria-label={`Foto anterior de ${activeHotel.name}`}
                                      className="absolute left-2.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-[#141413]/65 hover:bg-[#141413]/85 text-[#FAF9F6] flex items-center justify-center border border-white/15 backdrop-blur-sm transition-colors"
                                    >
                                      <ChevronLeft className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setActiveHotelPhotoIdx(
                                          (prev) => (prev + 1) % Math.max(1, photos.length)
                                        )
                                      }
                                      aria-label={`Foto siguiente de ${activeHotel.name}`}
                                      className="absolute right-2.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-[#141413]/65 hover:bg-[#141413]/85 text-[#FAF9F6] flex items-center justify-center border border-white/15 backdrop-blur-sm transition-colors"
                                    >
                                      <ChevronRight className="w-4 h-4" />
                                    </button>
                                  </>
                                )}
                                <p className="absolute bottom-2.5 inset-x-3 text-[11px] text-[#FAF9F6]/95 font-medium truncate pointer-events-none">
                                  {currentPhoto.caption}
                                </p>
                              </div>

                              {photos.length > 1 && (
                                <div className="px-4 pt-2.5 flex items-center gap-1.5 overflow-x-auto">
                                  {photos.map((photo, idx) => (
                                    <button
                                      key={photo.src}
                                      type="button"
                                      onClick={() => setActiveHotelPhotoIdx(idx)}
                                      aria-label={`Ver ${photo.caption}`}
                                      className={`relative w-14 h-10 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                                        idx === safePhotoIdx
                                          ? 'border-[#A8541D] opacity-100'
                                          : 'border-black/10 opacity-65 hover:opacity-100'
                                      }`}
                                    >
                                      <SafeImage
                                        src={photo.src}
                                        alt={photo.alt}
                                        className="w-full h-full object-cover"
                                      />
                                    </button>
                                  ))}
                                </div>
                              )}

                              <div className="p-4 space-y-1.5">
                                <div className="flex items-baseline justify-between gap-2">
                                  <h4 className="text-sm font-semibold min-w-0">
                                    <a
                                      href={getHotelBookingUrl(activeHotel, startDate, endDate)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => setHotelWebsiteVisited(true)}
                                      title={`Reservar fechas en ${activeHotel.name}`}
                                      className="hotel-name-link text-[#141413] hover:text-[#A8541D]"
                                    >
                                      {activeHotel.name}
                                    </a>
                                  </h4>
                                  <span className="text-xs font-mono tabular-nums text-[#A8541D] font-medium shrink-0">
                                    Desde {activeHotel.nightlyRateEur} €/noche
                                  </span>
                                </div>
                                <p className="text-xs text-[#615D57] flex items-center gap-1.5">
                                  <MapPin className="w-3.5 h-3.5 text-[#A8541D] shrink-0" />
                                  <span>
                                    {activeHotel.city} · {activeHotel.category}
                                  </span>
                                </p>
                                <p className="text-xs text-[#615D57] leading-relaxed pt-1">
                                  {activeHotel.description}
                                </p>
                                <p className="text-[11px] text-[#A8541D] font-medium pt-1">
                                  {activeHotel.parkingNote}
                                </p>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </section>

                  {/* 5. Luggage Delivery with 3 Package Tiers (10/20/30 kg) & Dedicated Organizer Modal */}
                  <section aria-labelledby="step-luggage" className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Briefcase className="w-4 h-4 text-[#A8541D]" />
                        <h3 id="step-luggage" className="text-sm font-semibold text-[#141413]">
                          05. Envío de maleta al hotel
                        </h3>
                      </div>
                      <span className="text-[11px] font-mono text-[#A8541D] font-medium">
                        Desde 29 € ida · 58 € ida y vuelta (10 kg)
                      </span>
                    </div>

                    <AppleSwitch
                      id="toggle-luggage"
                      checked={needsLuggage}
                      onChange={setNeedsLuggage}
                      label="Servicio de envío directo de equipaje"
                      description="Paquetes de 10 kg (desde 29 € ida / 58 € ida y vuelta), 20 kg (recomendado) y 30 kg. Requiere mínimo 2 días laborables sin festivos entre medias."
                      priceLabel={
                        needsLuggage ? `+${luggageSubtotal} €` : 'Desde 29 €'
                      }
                    />

                    {needsLuggage && (
                      <div className="rounded-xl bg-white border border-black/10 p-4 space-y-3.5">
                        <SegmentedControl
                          ariaLabel="Modalidad de envío de equipaje"
                          value={luggageShipping.tripType}
                          onChange={(v) =>
                            setLuggageShipping((prev) => ({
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

                        {/* 3 Weight Tiers Quick Switcher */}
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
                                  setLuggageShipping((prev) => ({
                                    ...prev,
                                    weightId: pkg.id as LuggageWeightId,
                                  }))
                                }
                                className={`text-left rounded-xl p-2.5 border transition-all ${
                                  selected
                                    ? 'border-[#141413] bg-[#FAF9F6] shadow-sm'
                                    : pkg.recommended
                                      ? 'border-[#A8541D]/40 bg-[#FDF7E5]/55 hover:border-[#A8541D]'
                                      : 'border-black/10 bg-white hover:border-black/25'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-semibold text-[#141413]">
                                    {pkg.weightKg} kg
                                  </span>
                                  <span className="text-xs font-mono font-semibold text-[#A8541D]">
                                    {price} €
                                  </span>
                                </div>
                                {pkg.recommended ? (
                                  <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-[#A8541D] text-[#FAF9F6] text-[9px] font-semibold">
                                    Recomendado · Mejor precio
                                  </span>
                                ) : (
                                  <span className="block mt-1 text-[10px] text-[#615D57] truncate">
                                    {pkg.dimensionsHint}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {/* Pickup status summary & dedicated modal trigger button */}
                        <div className="rounded-xl bg-[#F6F4EF] border border-black/8 p-3.5 space-y-2.5">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="text-xs space-y-0.5 min-w-0">
                              <p className="font-semibold text-[#141413]">
                                {isLuggagePickupComplete
                                  ? `Recogida programada · ${formatDateSpanish(
                                      luggageShipping.pickupDate
                                    )} (${luggageShipping.pickupTimeSlot})`
                                  : 'Completa dirección, fecha, hora y especificaciones de recogida'}
                              </p>
                              <p className="text-[11px] text-[#57534E] truncate">
                                {isLuggagePickupComplete
                                  ? `${luggageShipping.pickupAddress} (${luggageShipping.pickupCity}) → ${
                                      luggageShipping.destinationType === 'partner'
                                        ? luggagePartnerHotel.name
                                        : luggageShipping.externalHotelName
                                    }`
                                  : 'Plazo mínimo requerido: 2 días laborables sin festivos entre medias.'}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setLuggageShipping((prev) => ({
                                  ...prev,
                                  pickupContactName:
                                    prev.pickupContactName || customerName,
                                  pickupContactPhone:
                                    prev.pickupContactPhone || customerPhone,
                                  hotelDeliveryDate: prev.hotelDeliveryDate || startDate,
                                  returnPickupDate: prev.returnPickupDate || endDate,
                                }));
                                setLuggageModalOpen(true);
                              }}
                              className="min-h-[40px] px-4 py-2 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                            >
                              <Briefcase className="w-3.5 h-3.5 text-[#E5B88B]" />
                              <span>
                                {isLuggagePickupComplete
                                  ? 'Editar envío de maleta'
                                  : 'Organizar envío de maleta'}
                              </span>
                            </button>
                          </div>

                          {!luggageTransitStatus.isValid && (
                            <p className="text-[11px] text-[#B91C1C] font-medium">
                              Aviso plazo: {luggageTransitStatus.reason}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </section>
                </div>

                {/* Right Column: Live Summary, Driver Details, Contract & Payment */}
                <div className="lg:col-span-5 p-6 bg-white flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs text-[#615D57]">Resumen de tu ruta</p>
                      <h3 className="text-lg font-serif font-semibold text-[#141413] mt-0.5">
                        {selectedBike.brand} {selectedBike.model}
                      </h3>
                      <p className="text-xs text-[#615D57] mt-0.5">
                        {selectedBike.displacementCc} cc · {selectedBike.seats}{' '}
                        {selectedBike.seats === 1 ? 'plaza' : 'plazas'} · Base{' '}
                        {selectedBike.province}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F6F4EF] border border-black/8 divide-y divide-black/8 text-xs">
                      <div className="flex items-center justify-between px-4 py-2.5 gap-2">
                        <div className="min-w-0">
                          <span className="text-[#615D57] block">
                            Alquiler ({rentalDays} {rentalDays === 1 ? 'día' : 'días'} ·{' '}
                            {isEscapadaMode ? 'con escapada' : 'solo moto'} ·{' '}
                            {areHoursConfirmed
                              ? `recogida ${pickupTime} h / entrega ${returnTime} h`
                              : 'hora pendiente'}
                            )
                          </span>
                          {selectedBike.pricingMode === 'weekday-tiered' && (
                            <span className="text-[10px] text-[#78746D] font-mono tabular-nums block mt-0.5 truncate">
                              {bikeDayBreakdown.length <= 5
                                ? bikeDayBreakdown
                                    .map((d) => `${formatEurAmount(d.priceEur)} €`)
                                    .join(' + ')
                                : pricingLegend}
                            </span>
                          )}
                        </div>
                        <span className="font-mono tabular-nums text-[#141413] shrink-0">
                          {formatEurAmount(bikeSubtotal)} €
                        </span>
                      </div>

                      {hasComplimentaryPack && (
                        <div className="flex items-center justify-between px-4 py-2.5">
                          <span className="text-[#15803D] font-medium">
                            Pack cortesía (1× Jet + 1× Guantes)
                          </span>
                          <span className="text-[11px] font-semibold text-[#15803D]">
                            Incluido
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between px-4 py-2.5">
                        <span className="text-[#615D57]">
                          {gearSubtotal > 0
                            ? hasComplimentaryPack
                              ? 'Equipamiento adicional'
                              : `Cascos y equipamiento (${gearUnitsCount} uds.)`
                            : hasGearSelected
                              ? 'Material extra'
                              : isEscapadaMode
                                ? 'Sin equipamiento extra'
                                : 'Equipamiento propio (sin cargo)'}
                        </span>
                        <span className="font-mono tabular-nums text-[#141413]">
                          {gearSubtotal} €
                        </span>
                      </div>

                      <div className="flex items-center justify-between px-4 py-2.5 gap-3">
                        <span className="text-[#615D57] truncate">
                          {hotelMode === 'partner' && activeHotel
                            ? `${activeHotel.name} (${hotelNights} ${
                                hotelNights === 1 ? 'noche' : 'noches'
                              } · desde ${activeHotel.nightlyRateEur} €/n)`
                            : hotelMode === 'own'
                              ? `Tu hotel: ${ownHotelName.trim() || 'Por indicar'}`
                              : hotelMode === 'none'
                                ? 'No quiero hotel'
                                : 'Alojamiento: pendiente de elegir'}
                        </span>
                        <span className="font-mono tabular-nums text-[#141413] shrink-0">
                          {hotelSubtotal} €
                        </span>
                      </div>

                      <div className="flex items-center justify-between px-4 py-2.5 gap-2">
                        <span className="text-[#615D57] truncate">
                          {needsLuggage
                            ? `Maleta ${activeLuggagePackage.weightKg} kg (${
                                luggageShipping.tripType === 'round-trip'
                                  ? 'Ida y vuelta'
                                  : 'Solo ida'
                              } · ${
                                luggageShipping.destinationType === 'partner'
                                  ? luggagePartnerHotel.province
                                  : luggageShipping.externalHotelName.trim() || 'Hotel propio'
                              })`
                            : 'Sin envío de maleta'}
                        </span>
                        <span className="font-mono tabular-nums text-[#141413] shrink-0">
                          {luggageSubtotal} €
                        </span>
                      </div>

                      {depositEur > 0 && (
                        <div className="flex items-center justify-between px-4 py-2.5 gap-2 bg-[#FDF7E5]">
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

                      <div className="flex items-center justify-between px-4 py-3 bg-[#EFECE4]">
                        <div>
                          <span className="text-sm font-semibold text-[#141413] block">
                            Total estimado
                          </span>
                          {depositEur > 0 && (
                            <span className="text-[10px] text-[#615D57] block">
                              Incluye {formatEurAmount(depositEur)} € de fianza reembolsable
                            </span>
                          )}
                        </div>
                        <span className="text-xl font-mono font-semibold tabular-nums text-[#A8541D]">
                          {formatEurAmount(totalEur)} €
                        </span>
                      </div>
                    </div>

                    {/* Driver Details */}
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-semibold text-[#141413]">
                        Datos del piloto titular
                      </h4>
                      <input
                        type="text"
                        placeholder="Nombre completo"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full h-10 px-3.5 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="email"
                          placeholder="Correo electrónico"
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          className="w-full h-10 px-3.5 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                        />
                        <input
                          type="tel"
                          placeholder="Teléfono"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          className="w-full h-10 px-3.5 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Nº Carnet de conducir (Permiso A)"
                        value={licenseNumber}
                        onChange={(e) => setLicenseNumber(e.target.value)}
                        className="w-full h-10 px-3.5 rounded-xl bg-[#FAF9F6] border border-black/12 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                      />
                    </div>

                    {/* General Rules, Documentation Upload & Experience Contract Acceptance before Payment */}
                    <div className="rounded-xl bg-[#F6F4EF] border border-black/10 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#141413] flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-[#A8541D]" />
                          <span>Normas generales, documentación y contrato</span>
                        </span>
                        {hasReadFullContract && (
                          <span className="text-[11px] font-semibold text-[#15803D]">
                            Condiciones leídas
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-[#57534E] leading-relaxed">
                        Devolución obligatoria con depósito lleno (+25 € gestión si falta),
                        permiso A/A2 vigente (+2 años), uso exclusivo en vía asfaltada y
                        franquicia de 900 €. La documentación debe estar subida antes de la
                        recogida; sin documentación subida y verificada a la recogida de la moto no
                        se podrá realizar la escapada, por seguridad y tranquilidad de los usuarios.
                      </p>

                      {/* Unified Documentation & Conditions Modal Trigger */}
                      <button
                        type="button"
                        onClick={() => {
                          setContractFocusDocs(true);
                          setContractModalOpen(true);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left transition-colors ${
                          isDriverDocsComplete && hasReadFullContract
                            ? 'bg-white border-[#15803D]/35 hover:border-[#15803D]'
                            : 'bg-white border-black/15 hover:border-[#A8541D]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Upload
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isDriverDocsComplete && hasReadFullContract
                                ? 'text-[#15803D]'
                                : 'text-[#A8541D]'
                            }`}
                          />
                          <span className="min-w-0">
                            <span className="block text-xs font-semibold text-[#141413]">
                              Subir documentación y aceptar condiciones
                            </span>
                            <span className="block text-[11px] text-[#615D57] truncate">
                              Conductor: {driverUploadedCount}/3 (DNI + permiso)
                              {documentation.hasCompanion
                                ? ` · Acompañante: ${companionUploadedCount}/2`
                                : ''}
                              {' · '}
                              {hasReadFullContract
                                ? 'Condiciones leídas'
                                : 'Incluye normas y contrato'}
                            </span>
                          </span>
                        </span>
                        <span
                          className={`text-[11px] font-semibold shrink-0 px-2 py-0.5 rounded-full ${
                            isDriverDocsComplete && hasReadFullContract
                              ? 'bg-[#15803D]/10 text-[#15803D]'
                              : 'bg-[#A8541D]/10 text-[#A8541D]'
                          }`}
                        >
                          {isDriverDocsComplete && hasReadFullContract ? 'Listo' : 'Abrir'}
                        </span>
                      </button>

                      {hasReadFullContract && (
                        <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={contractAccepted}
                            onChange={(e) => setContractAccepted(e.target.checked)}
                            className="mt-0.5 h-4 w-4 rounded border-black/25 accent-[#141413] cursor-pointer"
                          />
                          <span className="text-xs text-[#141413] leading-snug">
                            He leído por completo y acepto las{' '}
                            <strong>Normas Generales de Uso</strong> y el{' '}
                            <strong>Contrato de Experiencia</strong> antes del pago.
                          </span>
                        </label>
                      )}
                    </div>

                    {formError && (
                      <p
                        role="alert"
                        className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
                      >
                        {formError}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 space-y-3">
                    {/* Hotel Reservation Mandatory Confirmation BEFORE Payment */}
                    {hotelMode === 'partner' && activeHotel && (
                      <div
                        ref={hotelConfirmSectionRef}
                        className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                          hotelReservationConfirmed
                            ? 'bg-[#F0FDF4] border-[#15803D]/35'
                            : 'bg-[#FDF7E5] border-[#A8541D]/35'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {hotelReservationConfirmed ? (
                            <Check className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-[#A8541D] shrink-0 mt-0.5" />
                          )}
                          <div className="text-[11px] leading-relaxed">
                            <p className="font-semibold text-[#141413]">
                              Confirmación obligatoria del hotel antes de pagar
                            </p>
                            <p className="text-[#57534E] mt-0.5">
                              Sin confirmar este check no podrás finalizar el pago ni la reserva. Si
                              ya tienes reserva en <strong>{activeHotel.name}</strong> márcalo
                              directamente; si no, visita su web oficial y verifica las fechas
                              {startDate && endDate
                                ? ` (${formatDateSpanish(startDate)} – ${formatDateSpanish(
                                    endDate
                                  )})`
                                : ''}
                              .
                            </p>
                          </div>
                        </div>

                        <a
                          href={getHotelBookingUrl(activeHotel, startDate, endDate)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setHotelWebsiteVisited(true)}
                          className="w-full min-h-[38px] px-3.5 py-2 rounded-full bg-white hover:bg-[#FAF9F6] border border-black/15 hover:border-[#A8541D] text-xs font-semibold text-[#141413] inline-flex items-center justify-center gap-2 transition-colors"
                        >
                          <span className="truncate">
                            Confirmar reserva con {activeHotel.name}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-[#A8541D] shrink-0" />
                        </a>

                        {hotelWebsiteVisited && !hotelReservationConfirmed && (
                          <p className="text-[11px] font-medium text-[#A8541D] text-center">
                            Has abierto la web del hotel. Cuando completes tu reserva allí, marca la
                            casilla inferior para habilitar el pago.
                          </p>
                        )}

                        <label className="flex items-start gap-2.5 pt-0.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={hotelReservationConfirmed}
                            onChange={(e) => {
                              setHotelReservationConfirmed(e.target.checked);
                              setFormError('');
                            }}
                            className="mt-0.5 h-4 w-4 rounded border-black/25 accent-[#15803D] cursor-pointer"
                          />
                          <span className="text-xs font-medium text-[#141413] leading-snug">
                            Confirmo que ya tengo o acabo de confirmar mi reserva con{' '}
                            <strong>{activeHotel.name}</strong>
                            {startDate && endDate
                              ? ` (${formatDateSpanish(startDate)} – ${formatDateSpanish(
                                  endDate
                                )})`
                              : ''}
                            .
                          </span>
                        </label>
                      </div>
                    )}

                    {/* 3 Payment Method Buttons: Bizum (hidden phone + copy button), PayPal (wrc41971@gmail.com), Bank Transfer (IBAN + copy) */}
                    <div className="rounded-xl bg-[#F6F4EF] border border-black/10 p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#141413]">
                          Elige método de pago
                        </span>
                        <span className="text-xs font-mono font-semibold text-[#A8541D]">
                          {formatEurAmount(totalEur)} €
                        </span>
                      </div>

                      <div
                        className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                        role="radiogroup"
                        aria-label="Métodos de pago"
                      >
                        <button
                          type="button"
                          role="radio"
                          aria-checked={selectedPaymentMethod === 'bizum'}
                          onClick={() => {
                            setSelectedPaymentMethod('bizum');
                            setPaymentConfirmed(false);
                          }}
                          className={`min-h-[52px] px-3 py-2 rounded-xl border text-left transition-all flex flex-col justify-center ${
                            selectedPaymentMethod === 'bizum'
                              ? 'bg-white border-[#059669] ring-1 ring-[#059669]/25 shadow-sm'
                              : 'bg-white/80 border-black/10 hover:border-black/25'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
                            <Smartphone className="w-3.5 h-3.5 text-[#059669]" />
                            <span>Bizum</span>
                          </span>
                          <span className="text-[10px] text-[#059669] font-medium mt-0.5">
                            Copiar teléfono
                          </span>
                        </button>

                        <button
                          type="button"
                          role="radio"
                          aria-checked={selectedPaymentMethod === 'paypal'}
                          onClick={() => {
                            setSelectedPaymentMethod('paypal');
                            setPaymentConfirmed(false);
                          }}
                          className={`min-h-[52px] px-3 py-2 rounded-xl border text-left transition-all flex flex-col justify-center ${
                            selectedPaymentMethod === 'paypal'
                              ? 'bg-white border-[#0070BA] ring-1 ring-[#0070BA]/25 shadow-sm'
                              : 'bg-white/80 border-black/10 hover:border-black/25'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
                            <CreditCard className="w-3.5 h-3.5 text-[#0070BA]" />
                            <span>PayPal</span>
                          </span>
                          <span className="text-[10px] text-[#615D57] mt-0.5 truncate">
                            Pago directo online
                          </span>
                        </button>

                        <button
                          type="button"
                          role="radio"
                          aria-checked={selectedPaymentMethod === 'transfer'}
                          onClick={() => {
                            setSelectedPaymentMethod('transfer');
                            setPaymentConfirmed(false);
                          }}
                          className={`min-h-[52px] px-3 py-2 rounded-xl border text-left transition-all flex flex-col justify-center ${
                            selectedPaymentMethod === 'transfer'
                              ? 'bg-white border-[#141413] ring-1 ring-[#141413]/20 shadow-sm'
                              : 'bg-white/80 border-black/10 hover:border-black/25'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
                            <Landmark className="w-3.5 h-3.5 text-[#A8541D]" />
                            <span>Transferencia</span>
                          </span>
                          <span className="text-[10px] text-[#615D57] mt-0.5">
                            Ingreso bancario
                          </span>
                        </button>
                      </div>

                      {/* Selected Payment Details Box */}
                      {selectedPaymentMethod === 'bizum' && (
                        <div className="rounded-lg bg-white border border-black/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                          <div className="space-y-0.5">
                            <p className="font-semibold text-[#141413]">
                              Pago por Bizum · {formatEurAmount(totalEur)} €
                            </p>
                            <p className="text-[11px] text-[#615D57]">
                              Copia el teléfono Bizum para pegarlo en tu app bancaria. Concepto:{' '}
                              {customerName.trim() || 'Piloto'} · {selectedBike.model}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(
                                'bizum',
                                paymentConfig.bizumPhone.replace(/\s+/g, '')
                              )
                            }
                            className="self-start sm:self-center px-3 py-1.5 rounded-full bg-[#F6F4EF] hover:bg-[#EAE6DD] border border-black/10 text-[11px] font-semibold text-[#141413] inline-flex items-center gap-1.5 shrink-0"
                          >
                            {copiedPaymentField === 'bizum' ? (
                              <>
                                <Check className="w-3 h-3 text-[#15803D]" />
                                <span>Teléfono copiado</span>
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
                        <div className="rounded-lg bg-white border border-black/10 p-3 flex flex-col gap-2.5 text-xs">
                          <div className="space-y-0.5">
                            <p className="font-semibold text-[#141413]">
                              Pago con PayPal · {formatEurAmount(totalEur)} €
                            </p>
                            <p className="text-[11px] text-[#615D57]">
                              Pulsa «Pagar en PayPal» o «Copiar correo» para completar el pago.
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <a
                              href={paypalCheckoutHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3.5 py-1.5 rounded-full bg-[#0070BA] hover:bg-[#005EA6] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                            >
                              <span>Pagar en PayPal</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopyText('paypal', paypalRecipientEmail)}
                              className="px-3 py-1.5 rounded-full bg-[#F6F4EF] hover:bg-[#EAE6DD] border border-black/10 text-[11px] font-semibold text-[#141413] inline-flex items-center gap-1.5 shrink-0"
                            >
                              {copiedPaymentField === 'paypal' ? (
                                <>
                                  <Check className="w-3 h-3 text-[#15803D]" />
                                  <span>Correo copiado</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copiar correo</span>
                                </>
                              )}
                            </button>
                          </div>

                          <div className="pt-2 border-t border-black/8 space-y-1">
                            <label
                              htmlFor="paypal-payment-code"
                              className="block text-[11px] font-medium text-[#57534E]"
                            >
                              Código de pago PayPal (si PayPal te lo ha emitido)
                            </label>
                            <input
                              id="paypal-payment-code"
                              type="text"
                              value={paypalPaymentCode}
                              onChange={(e) => setPaypalPaymentCode(e.target.value)}
                              placeholder="Introduce el código o ID de transacción PayPal"
                              className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-xs font-mono text-[#141413] placeholder:font-sans placeholder:text-[#8E8980] focus:border-[#0070BA] focus:bg-white focus:outline-none"
                            />
                          </div>
                        </div>
                      )}

                      {selectedPaymentMethod === 'transfer' && (
                        <div className="rounded-lg bg-white border border-black/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                          <div className="space-y-0.5 min-w-0">
                            <p className="font-semibold text-[#141413]">
                              Transferencia bancaria · {paymentConfig.bankBeneficiary}
                            </p>
                            <p className="text-[11px] text-[#615D57]">
                              Importe: {formatEurAmount(totalEur)} € · Concepto:{' '}
                              {customerName.trim() || 'Piloto'}
                            </p>
                            <p className="text-[11px] text-[#615D57]">
                              Pulsa «Copiar cuenta» para pegar el número de cuenta en tu banco.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(
                                'iban',
                                paymentConfig.bankIban.replace(/\s+/g, '')
                              )
                            }
                            className="self-start sm:self-center px-3 py-1.5 rounded-full bg-[#F6F4EF] hover:bg-[#EAE6DD] border border-black/10 text-[11px] font-semibold text-[#141413] inline-flex items-center gap-1.5 shrink-0"
                          >
                            {copiedPaymentField === 'iban' ? (
                              <>
                                <Check className="w-3 h-3 text-[#15803D]" />
                                <span>Cuenta copiada</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copiar cuenta</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {/* Mandatory Payment Confirmation Checkbox */}
                      <div
                        className={`rounded-xl border p-3.5 space-y-2 transition-colors ${
                          paymentConfirmed
                            ? 'bg-[#F0FDF4] border-[#15803D]/35'
                            : 'bg-[#FDF7E5] border-[#A8541D]/35'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {paymentConfirmed ? (
                            <Check className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-[#A8541D] shrink-0 mt-0.5" />
                          )}
                          <div className="text-[11px] leading-relaxed">
                            <p className="font-semibold text-[#141413]">
                              Confirmación obligatoria del pago
                            </p>
                            <p className="text-[#57534E] mt-0.5">
                              Marca esta casilla tras completar el pago para habilitar la reserva.
                            </p>
                          </div>
                        </div>

                        <label className="flex items-start gap-2.5 pt-0.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={paymentConfirmed}
                            onChange={(e) => {
                              setPaymentConfirmed(e.target.checked);
                              setFormError('');
                            }}
                            className="mt-0.5 h-4 w-4 rounded border-black/25 accent-[#15803D] cursor-pointer"
                          />
                          <span className="text-xs font-medium text-[#141413] leading-snug">
                            {selectedPaymentMethod === 'bizum' ? (
                              <>
                                Pago Bizum confirmado (<strong>{formatEurAmount(totalEur)} €</strong>
                                {depositEur > 0 ? ` · inc. ${formatEurAmount(depositEur)} € fianza` : ''})
                              </>
                            ) : selectedPaymentMethod === 'paypal' ? (
                              <>
                                Pago PayPal confirmado (<strong>{formatEurAmount(totalEur)} €</strong>
                                {depositEur > 0 ? ` · inc. ${formatEurAmount(depositEur)} € fianza` : ''})
                              </>
                            ) : (
                              <>
                                Pago por transferencia confirmado (
                                <strong>{formatEurAmount(totalEur)} €</strong>
                                {depositEur > 0 ? ` · inc. ${formatEurAmount(depositEur)} € fianza` : ''})
                              </>
                            )}
                          </span>
                        </label>
                      </div>

                      {canFinalizePayment && (
                        <button
                          type="submit"
                          disabled={isSubmittingBooking}
                          className="w-full min-h-[48px] px-5 py-3 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A8541D] cursor-pointer"
                        >
                          <Check className="w-4 h-4 shrink-0" />
                          <span>
                            {isSubmittingBooking
                              ? 'Guardando reserva...'
                              : `Finalizar reserva · ${formatEurAmount(totalEur)} €`}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Bottom Helper & Official Icon-Only WhatsApp Button (no visible phone) */}
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <p className="text-[11px] text-[#615D57] leading-snug">
                        {!areHoursConfirmed
                          ? 'Selecciona hora de recogida y entrega en el apartado 02.'
                          : !hasReadFullContract || !contractAccepted
                            ? 'Lee las condiciones y sube tu documentación para continuar.'
                            : requiresHotelConfirmation && !hotelReservationConfirmed
                              ? `Marca la confirmación de reserva en ${activeHotel?.name}.`
                              : !paymentConfirmed
                                ? 'Marca el check de pago confirmado para finalizar tu reserva.'
                                : isDriverDocsComplete
                                  ? 'Documentación subida y pago confirmado: pulsa «Finalizar reserva».'
                                  : 'Recuerda verificar tu documentación antes de la recogida.'}
                      </p>

                      <a
                        href={getWhatsAppUrl(
                          `Hola Harley Experiences, tengo una duda sobre el alquiler de ${selectedBike.brand} ${selectedBike.model}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="¿Dudas? Contactar por WhatsApp"
                        aria-label="Contactar por WhatsApp"
                        className="rounded-full shadow-md shadow-black/15 transition-transform duration-150 hover:scale-110 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
                      >
                        <WhatsAppOfficialIcon className="w-11 h-11" />
                      </a>
                    </div>

                    {onOpenLegal && (
                      <p className="text-[10px] text-center text-[#78746D]">
                        Tus datos se protegen conforme a la ley:{' '}
                        <button
                          type="button"
                          onClick={() => onOpenLegal('privacidad')}
                          className="underline hover:text-[#141413]"
                        >
                          Protección de Datos (RGPD)
                        </button>{' '}
                        y{' '}
                        <button
                          type="button"
                          onClick={() => onOpenLegal('aviso')}
                          className="underline hover:text-[#141413]"
                        >
                          Aviso Legal
                        </button>
                        .
                      </p>
                    )}
                  </div>
                </div>
              </div>
              )}
            </form>
          )}

          {/* Gentle Leave Confirmation Before Abandoning Reservation */}
          {showLeaveWarning && !confirmedBooking && (
            <div
              className="absolute inset-0 z-30 flex items-center justify-center bg-[#141413]/35 backdrop-blur-[2px] p-4"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="leave-warning-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setShowLeaveWarning(false);
                }
              }}
            >
              <div className="w-full max-w-md rounded-2xl bg-[#FAF9F6] border border-black/10 p-6 shadow-xl space-y-4">
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-full bg-[#EFECE4] border border-black/8 text-[#A8541D] flex items-center justify-center shrink-0">
                    <Compass className="w-4 h-4" />
                  </div>
                  <div className="space-y-1">
                    <h3 id="leave-warning-title" className="text-base font-semibold text-[#141413]">
                      ¿Realmente quieres abandonar la reserva?
                    </h3>
                    <p className="text-xs text-[#57534E] leading-relaxed">
                      {requiresHotelConfirmation && !hotelReservationConfirmed
                        ? `Aún queda confirmar la habitación en ${activeHotel?.name} y completar el último paso. Puedes continuar tranquilamente donde lo dejaste o salir si prefieres volver más tarde.`
                        : 'Todavía no has finalizado tu reserva. Puedes continuar ahora donde lo dejaste o salir sin compromiso cuando quieras.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      sendIncompleteDraft();
                      setShowLeaveWarning(false);
                      onClose();
                    }}
                    className="min-h-[38px] px-4 py-2 rounded-full border border-black/15 bg-white text-xs font-medium text-[#615D57] hover:text-[#141413] hover:bg-[#F3EFE6] transition-colors cursor-pointer"
                  >
                    Sí, abandonar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowLeaveWarning(false);
                      if (requiresHotelConfirmation && !hotelReservationConfirmed) {
                        hotelConfirmSectionRef.current?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'center',
                        });
                      }
                    }}
                    className="min-h-[38px] px-5 py-2 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold transition-colors shadow-sm cursor-pointer"
                  >
                    Seguir con mi reserva
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dedicated Safety Gear Modal */}
      <SafetyGearModal
        isOpen={gearModalOpen}
        isEscapadaMode={isEscapadaMode}
        rentalDays={Math.max(1, rentalDays)}
        initialSelection={selectedGearItems}
        onClose={() => setGearModalOpen(false)}
        onSaveSelection={setSelectedGearItems}
      />

      {/* Dedicated Luggage Shipping Organizer Modal */}
      <LuggageShippingModal
        isOpen={luggageModalOpen}
        mode="rental"
        initialDetails={luggageShipping}
        minReturnDate={endDate || defaultDates.end}
        onClose={() => setLuggageModalOpen(false)}
        onSaveForRental={(savedDetails) => {
          setLuggageShipping(savedDetails);
          setNeedsLuggage(true);
          setFormError('');
        }}
      />

      {/* Dedicated Experience Contract & General Usage Rules Modal */}
      <ExperienceContractModal
        isOpen={contractModalOpen}
        onClose={() => {
          setContractModalOpen(false);
          setContractFocusDocs(false);
        }}
        onAcceptAndClose={() => {
          setHasReadFullContract(true);
          setContractAccepted(true);
          setContractModalOpen(false);
          setContractFocusDocs(false);
          setFormError('');
        }}
        motorcycleName={`${selectedBike.brand} ${selectedBike.model}`}
        startDate={startDate || todayIso}
        endDate={endDate || todayIso}
        pickupTime={pickupTime}
        returnTime={returnTime}
        customerName={customerName}
        licenseNumber={licenseNumber}
        depositEur={depositEur}
        totalEur={totalEur}
        documentation={documentation}
        onChangeDocumentation={setDocumentation}
        initialFocusDocs={contractFocusDocs}
      />
    </>
  );
};
