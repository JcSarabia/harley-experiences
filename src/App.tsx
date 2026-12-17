import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CalendarDays,
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Lock,
  MapPin,
  Maximize2,
  Scale,
  Shield,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { SegmentedControl } from './components/AppleControls';
import { BikeReviewsSection } from './components/BikeReviewsSection';
import { AdminSectionTab, BookingsAdminModal } from './components/BookingsAdminModal';
import { formatDateSpanish } from './components/DateRangeCalendar';
import { EventsModal } from './components/EventsModal';
import {
  HarleyBannerWordmark,
  HarleyBarAndShield,
  PhotoWatermark,
  SafeImage,
  WhatsAppOfficialIcon,
} from './components/HarleyLogo';
import { LegalModal } from './components/LegalModal';
import { LiveHeatmapOverlay } from './components/LiveHeatmapOverlay';
import { LuggageShippingModal } from './components/LuggageShippingModal';
import { MotorcycleDetailModal } from './components/MotorcycleDetailModal';
import { RentalModal } from './components/RentalModal';
import { ThankYouReservationModal } from './components/ThankYouReservationModal';
import {
  addBusinessDaysIso,
  COLLABORATOR_PARTNERS,
  EVENT_PACKAGES,
  EVENT_SHOWCASE_CATEGORIES,
  formatEurAmount,
  getHotelBookingUrl,
  getHotelById,
  getWhatsAppUrl,
  HOTEL_PROVINCES,
  INITIAL_MOTORCYCLES,
  LUGGAGE_PICKUP_TIME_SLOTS,
  LUGGAGE_RETURN_TIME_SLOTS,
  RECOMMENDED_HOTELS,
  toIsoDateLocal,
} from './data/catalog';
import {
  AnalyticsDeviceType,
  EventBooking,
  EventDurationId,
  HeatmapClickPoint,
  HotelProvince,
  LuggageShipmentBooking,
  LuggageShippingDetails,
  Motorcycle,
  Province,
  RentalBooking,
} from './types';
import { useSiteAnalytics } from './utils/analyticsTracker';

type ProvinceFilter = 'Todas' | Province;

export default function App() {
  const allMotorcycles = INITIAL_MOTORCYCLES;

  const [provinceFilter, setProvinceFilter] = useState<ProvinceFilter>('Todas');
  const [hotelProvinceFilter, setHotelProvinceFilter] = useState<'Todas' | HotelProvince>('Todas');
  const [rentalModalOpen, setRentalModalOpen] = useState(false);
  const [selectedBikeForModal, setSelectedBikeForModal] = useState<string | null>(null);
  const [selectedHotelIdForModal, setSelectedHotelIdForModal] = useState<string | null>(null);
  const [initialLuggageForRental, setInitialLuggageForRental] =
    useState<LuggageShippingDetails | null>(null);
  const [luggageModalOpen, setLuggageModalOpen] = useState(false);
  const [eventsModalOpen, setEventsModalOpen] = useState(false);
  const [selectedEventTypeForModal, setSelectedEventTypeForModal] = useState<string | null>(null);
  const [selectedEventDurationForModal, setSelectedEventDurationForModal] =
    useState<EventDurationId | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    src: string;
    alt: string;
    caption: string;
    categoryTitle: string;
    eventTypeValue?: string;
    hotelId?: string;
    ctaLabel?: string;
    photos?: { src: string; alt: string; caption: string; fullFrame?: boolean }[];
    activeIndex?: number;
    hideWatermark?: boolean;
  } | null>(null);
  const [activeHotelPhotoById, setActiveHotelPhotoById] = useState<Record<string, number>>({});
  const [eventFilter, setEventFilter] = useState<'todos' | string>('todos');
  const [detailBikeModal, setDetailBikeModal] = useState<Motorcycle | null>(null);
  const [activeBikePhotoIdx, setActiveBikePhotoIdx] = useState(0);
  const [thankYouBooking, setThankYouBooking] = useState<RentalBooking | null>(null);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<'aviso' | 'privacidad'>('aviso');
  const [adminBookingsOpen, setAdminBookingsOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.pathname.toLowerCase() === '/gestion' ||
      window.location.hash.toLowerCase() === '#gestion'
    );
  });
  const [adminSectionTab, setAdminSectionTab] = useState<AdminSectionTab>('bookings');
  const [liveHeatmap, setLiveHeatmap] = useState<{
    open: boolean;
    deviceFilter: 'all' | AnalyticsDeviceType;
    points: HeatmapClickPoint[];
  }>({
    open: false,
    deviceFilter: 'all',
    points: [],
  });
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  useSiteAnalytics({
    pauseClickCapture: adminBookingsOpen || liveHeatmap.open,
  });

  useEffect(() => {
    const syncPrivateRoute = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      if (path === '/gestion' || hash === '#gestion') {
        setAdminBookingsOpen(true);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setAdminBookingsOpen(true);
      }
    };
    window.addEventListener('popstate', syncPrivateRoute);
    window.addEventListener('hashchange', syncPrivateRoute);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('popstate', syncPrivateRoute);
      window.removeEventListener('hashchange', syncPrivateRoute);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const defaultStandaloneLuggage = useMemo<LuggageShippingDetails>(() => {
    const today = toIsoDateLocal(new Date());
    const pickup = addBusinessDaysIso(today, 1);
    const delivery = addBusinessDaysIso(pickup, 2);
    const returnDate = addBusinessDaysIso(delivery, 2);
    return {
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
      pickupDate: pickup,
      pickupTimeSlot: LUGGAGE_PICKUP_TIME_SLOTS[0],
      hotelDeliveryDate: delivery,
      returnPickupDate: returnDate,
      returnPickupTimeSlot: LUGGAGE_RETURN_TIME_SLOTS[0],
      packageNotes: '',
    };
  }, []);

  const filteredMotorcycles = useMemo(() => {
    if (provinceFilter === 'Todas') return allMotorcycles;
    return allMotorcycles.filter((bike) => bike.province === provinceFilter);
  }, [allMotorcycles, provinceFilter]);

  type HeroSlide =
    | {
        id: string;
        kind: 'motorcycle';
        image: string;
        imageClassName?: string;
        fullFrame?: boolean;
        alt: string;
        kicker: string;
        title: string;
        ctaLabel: string;
        bikeId: string;
      }
    | {
        id: string;
        kind: 'event';
        image: string;
        imageClassName?: string;
        fullFrame?: boolean;
        alt: string;
        kicker: string;
        title: string;
        ctaLabel: string;
        eventTypeValue: string;
      };

  const firstAvailableBike = useMemo(
    () =>
      allMotorcycles.find((bike) => bike.availability !== 'coming-soon') ||
      allMotorcycles[0] ||
      null,
    [allMotorcycles]
  );

  const heroSlides = useMemo<HeroSlide[]>(() => {
    const primaryBike = allMotorcycles[0];
    const coverMotoId = primaryBike?.id || 'hd-iron-883';

    const motoSlides: HeroSlide[] = [
      {
        id: 'hero-iron883-benidorm',
        kind: 'motorcycle',
        image: '/assets/aistudio/4410A1E0-AD9C-48C2-922B-E26D66F03587_bfaaa295.PNG',
        imageClassName: 'object-[50%_70%]',
        fullFrame: false,
        alt: 'Harley-Davidson Iron 883 frente al mar y el skyline de Benidorm',
        kicker: '',
        title: 'Iron 883 · Paseo Marítimo Benidorm',
        ctaLabel: '',
        bikeId: coverMotoId,
      },
      {
        id: 'hero-iron883-sierra',
        kind: 'motorcycle',
        image: '/assets/aistudio/C43A36CD-AA5B-4563-B1A8-0A4147598516_7e1bd637.jpg',
        imageClassName: 'object-[50%_84%]',
        fullFrame: false,
        alt: 'Harley-Davidson Iron 883 entre campos de almendros y sierra de Alicante',
        kicker: '',
        title: 'Iron 883 · Valle y Sierra de Alicante',
        ctaLabel: '',
        bikeId: coverMotoId,
      },
      {
        id: 'hero-iron883-atardecer',
        kind: 'motorcycle',
        image: '/assets/aistudio/IMG_3846_01d7837e.jpg',
        imageClassName: 'object-[50%_84%]',
        fullFrame: false,
        alt: 'Harley-Davidson Iron 883 frente al mar y el horizonte de Benidorm al atardecer',
        kicker: '',
        title: 'Iron 883 · Atardecer en Benidorm',
        ctaLabel: '',
        bikeId: coverMotoId,
      },
      {
        id: 'hero-iron883-montana',
        kind: 'motorcycle',
        image: '/assets/aistudio/48B676E8-1230-431B-95F1-19696C94DD62_36c59ff9.jpg',
        imageClassName: 'object-[50%_84%]',
        fullFrame: false,
        alt: 'Harley-Davidson Iron 883 en puerto de montaña de Alicante',
        kicker: '',
        title: 'Iron 883 · Puerto de Montaña en Alicante',
        ctaLabel: '',
        bikeId: coverMotoId,
      },
    ];

    const eventSlides: HeroSlide[] = [
      {
        id: 'hero-boda-acantilados',
        kind: 'event',
        image: '/assets/aistudio/IMG_2087_9e8ab63d.jpeg',
        alt: 'Fotografía divertida de boda frente al mar con placa Recién Casados junto a Harley-Davidson',
        kicker: 'Bodas VIP · Costa Mediterránea',
        title: 'Reportaje de Boda Frente al Mar',
        ctaLabel: 'Reservar Boda VIP',
        eventTypeValue: 'Boda VIP / Reportaje Nupcial',
      },
      {
        id: 'hero-boda-retrato',
        kind: 'event',
        image: '/assets/aistudio/DAE2929D-F449-447C-81E8-8507851873CC_0cfc8c6f.jpg',
        alt: 'Novios junto a Harley-Davidson Sportster en reportaje nupcial',
        kicker: 'Bodas VIP & Enlaces',
        title: 'Reportaje Nupcial con Harley-Davidson',
        ctaLabel: 'Reservar Boda VIP',
        eventTypeValue: 'Boda VIP / Reportaje Nupcial',
      },
      {
        id: 'hero-boda-cenital',
        kind: 'event',
        image: '/assets/aistudio/206848F4-E2C6-4BFD-BB60-41AF8530D30A_28b7453d.jpg',
        alt: 'Plano cenital artístico de novios junto a Harley-Davidson en carretera',
        kicker: 'Bodas VIP · Dirección Artística',
        title: 'Composición Cenital de Autor',
        ctaLabel: 'Reservar Boda VIP',
        eventTypeValue: 'Boda VIP / Reportaje Nupcial',
      },
      {
        id: 'hero-pareja-atardecer',
        kind: 'event',
        image: '/assets/aistudio/ad1ab2bd-6605-444b-80a7-868eca8607ca_7c443813.jpg',
        alt: 'Sesión fotográfica de pareja al atardecer junto a Harley-Davidson',
        kicker: 'Preboda & Atardecer',
        title: 'Sesión de Pareja al Atardecer',
        ctaLabel: 'Reservar Sesión',
        eventTypeValue: 'Sesión de Pareja / Preboda',
      },
      {
        id: 'hero-moda-degend',
        kind: 'event',
        image: '/assets/aistudio/IMG_1584_acf2d7cd.jpeg',
        alt: 'Editorial de moda con chaqueta de piel Degend y Harley-Davidson',
        kicker: 'Editoriales de Moda & Rodajes',
        title: 'Editorial Moda Degend en Localización',
        ctaLabel: 'Reservar para Moda',
        eventTypeValue: 'Campaña Publicitaria / Editorial Moda',
      },
      {
        id: 'hero-eurobikes-murcia',
        kind: 'event',
        image: '/assets/aistudio/IMG_1810_0e70852e.jpeg',
        alt: 'Harley-Davidson expuesta en concesionario EuroBikes Murcia',
        kicker: 'Corporativo & Showrooms',
        title: 'Escaparate en EuroBikes Murcia',
        ctaLabel: 'Reservar Evento Marca',
        eventTypeValue: 'Evento Corporativo / Escaparate de Marca',
      },
    ];

    return [...motoSlides, ...eventSlides];
  }, [allMotorcycles]);

  useEffect(() => {
    if (
      heroSlides.length <= 1 ||
      heroPaused ||
      rentalModalOpen ||
      eventsModalOpen ||
      luggageModalOpen ||
      heroSlideIndex >= heroSlides.length - 1
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setHeroSlideIndex((prev) =>
        prev >= heroSlides.length - 1 ? heroSlides.length - 1 : prev + 1
      );
    }, 10000);
    return () => window.clearInterval(timer);
  }, [
    heroSlides.length,
    heroSlideIndex,
    heroPaused,
    rentalModalOpen,
    eventsModalOpen,
    luggageModalOpen,
  ]);

  const safeHeroIndex = Math.min(heroSlideIndex, Math.max(0, heroSlides.length - 1));
  const isFirstHeroSlide = safeHeroIndex <= 0;
  const isLastHeroSlide = safeHeroIndex >= heroSlides.length - 1;
  const activeHeroSlide = heroSlides[safeHeroIndex] || heroSlides[0];

  const openRentalForBike = (bikeId: string | null) => {
    setSelectedBikeForModal(bikeId);
    setSelectedHotelIdForModal(null);
    setInitialLuggageForRental(null);
    setRentalModalOpen(true);
  };

  const openRentalWithHotel = (hotelId: string) => {
    setSelectedBikeForModal(firstAvailableBike?.id || null);
    setSelectedHotelIdForModal(hotelId);
    setInitialLuggageForRental(null);
    setRentalModalOpen(true);
  };

  const openRentalWithLuggage = (details: LuggageShippingDetails) => {
    setSelectedBikeForModal(firstAvailableBike?.id || null);
    setSelectedHotelIdForModal(
      details.destinationType === 'partner' ? details.partnerHotelId : null
    );
    setInitialLuggageForRental(details);
    setRentalModalOpen(true);
  };

  const openEventsForType = (
    eventType: string | null = null,
    durationId: EventDurationId | null = null
  ) => {
    setSelectedEventTypeForModal(eventType);
    setSelectedEventDurationForModal(durationId);
    setEventsModalOpen(true);
  };

  const scrollToEscapadas = () => {
    document.getElementById('escapadas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToProvinceHotels = (province: HotelProvince) => {
    setHotelProvinceFilter(province);
    window.setTimeout(() => {
      const target =
        document.getElementById('hoteles-listado') || document.getElementById('escapadas');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 30);
  };

  const renderProvinceLink = (province: HotelProvince, darkSurface = false) => (
    <button
      type="button"
      onClick={() => scrollToProvinceHotels(province)}
      title={`Ver hoteles en ${province}`}
      className={`inline font-semibold underline underline-offset-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 rounded-xs ${
        darkSurface
          ? 'text-[#E5B88B] hover:text-white decoration-[#E5B88B]/45 focus-visible:outline-[#E5B88B]'
          : 'text-[#A8541D] hover:text-[#7C2D12] decoration-[#A8541D]/40 focus-visible:outline-[#A8541D]'
      }`}
    >
      {province}
    </button>
  );

  const scrollToEventos = () => {
    document.getElementById('eventos')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleConfirmRental = (booking: RentalBooking) => {
    setRentalModalOpen(false);
    setThankYouBooking(booking);
  };

  const handleConfirmEvent = (booking: EventBooking, draftId?: string) => {
    fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: booking.id,
        draftId,
        kind: 'event',
        customerName: booking.contactName,
        customerEmail: booking.contactEmail,
        customerPhone: booking.contactPhone,
        title: `${booking.motorcycleName} (${booking.eventType})`,
        dateRangeLabel: formatDateSpanish(booking.eventDate),
        hotelLabel: `${booking.venue} (${booking.province})`,
        paymentMethod: 'Solicitud de evento / sesión',
        totalEur: booking.totalEur,
        summaryText: `Evento: ${booking.eventType}\nMotocicleta: ${booking.motorcycleName}\nFecha: ${formatDateSpanish(booking.eventDate)}\nLugar: ${booking.venue} (${booking.province})\nDesplazamientos: +${booking.travelSurchargeEur ?? 0} €${
          (booking.pilotAllowanceEur ?? 0) > 0
            ? `\nDietas piloto (>24 h): +${booking.pilotAllowanceEur} €`
            : ''
        }${booking.specialRequestNotes ? `\nPetición especial: ${booking.specialRequestNotes}` : ''}\nImporte: ${booking.totalEur} €`,
      }),
    }).catch(() => {
      // Non-blocking fallback
    });
  };

  const handleConfirmLuggageStandalone = (
    booking: LuggageShipmentBooking,
    draftId?: string
  ) => {
    fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: booking.id,
        draftId,
        kind: 'luggage',
        customerName: booking.shipping.pickupContactName,
        customerEmail: 'cliente-equipaje@harley-experiences.local',
        customerPhone: booking.shipping.pickupContactPhone,
        title: `Envío de maleta ${booking.shipping.weightId}`,
        dateRangeLabel: `${formatDateSpanish(booking.shipping.pickupDate)} (${booking.shipping.pickupTimeSlot})`,
        hotelLabel: booking.destinationHotelName,
        paymentMethod:
          booking.shipping.tripType === 'round-trip' ? 'Ida y vuelta' : 'Solo ida',
        totalEur: booking.totalEur,
        summaryText: `Envío de maleta ${booking.shipping.weightId}\nRecogida: ${booking.shipping.pickupAddress}, ${booking.shipping.pickupPostalCode} ${booking.shipping.pickupCity}\nDestino: ${booking.destinationHotelName}\nImporte: ${booking.totalEur} €`,
      }),
    }).catch(() => {
      // Non-blocking fallback
    });
  };

  return (
    <div className="relative min-h-screen bg-[#FDF7E5] text-[#141413]">
      {/* Top Bar: 3-zone contract */}
      <header className="sticky top-0 z-40 bg-[#FDF7E5] border-b border-black/8">
        <div className="max-w-7xl mx-auto px-6 min-h-[68px] py-2 flex items-center justify-between gap-6">
          <a
            href="#inicio"
            aria-label="Harley experiences — Inicio"
            className="flex items-center gap-3 whitespace-nowrap shrink-0"
          >
            <HarleyBarAndShield className="w-16 h-11 sm:w-20 sm:h-14 shrink-0" />
            <HarleyBannerWordmark />
          </a>

          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-6 lg:gap-10 xl:gap-14 text-sm font-bold text-[#141413]"
          >
            <a
              href="#harley-883-iron"
              className="px-2 py-1 hover:text-[#A8541D] transition-colors whitespace-nowrap shrink-0"
            >
              Harley <span className="text-[#FF6400]">883</span> Iron
            </a>
            <span className="h-3.5 w-px bg-black/15" aria-hidden="true" />
            <a
              href="#escapadas"
              className="px-2 py-1 font-logo font-extrabold lowercase tracking-tight text-[15px] sm:text-[17px] leading-[1.05] text-[#FF6400] hover:text-[#A8541D] transition-colors whitespace-nowrap shrink-0"
            >
              exper
              <span className="inline-block leading-[1.2] bg-[linear-gradient(to_bottom,#141413_0%,#141413_30%,#FF6400_30.5%,#FF6400_100%)] bg-clip-text text-transparent">
                i
              </span>
              ences
            </a>
            <span className="h-3.5 w-px bg-black/15" aria-hidden="true" />
            <a
              href="#eventos"
              className="px-2 py-1 hover:text-[#A8541D] transition-colors whitespace-nowrap shrink-0"
            >
              <span className="lowercase text-[#141413]">eventos</span>{' '}
              <span className="lowercase text-[#FF6400]">
                v
                <span className="inline-block leading-none bg-[linear-gradient(to_bottom,#141413_0%,#141413_30%,#FF6400_30.5%,#FF6400_100%)] bg-clip-text text-transparent">
                  i
                </span>
                p
              </span>
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openRentalForBike(firstAvailableBike?.id || null)}
              className="min-h-[40px] px-5 py-2 rounded-full bg-[#141413] hover:bg-[#262422] border border-transparent hover:border-[#FF6400]/50 text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 shadow-[0_2px_10px_rgba(20,20,19,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6400]"
            >
              <CalendarDays className="w-3.5 h-3.5 text-[#FF6400] shrink-0" />
              <span>Disponibilidad</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminBookingsOpen(true)}
              aria-label="Control privado de reservas"
              title="Control privado de reservas"
              className="h-10 w-10 rounded-full bg-white hover:bg-[#EFECE4] border border-black/15 text-[#141413] flex items-center justify-center shadow-[0_1px_4px_rgba(20,20,19,0.08)] transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A8541D]"
            >
              <Lock className="w-4 h-4 text-[#141413]" />
            </button>
          </div>
        </div>
      </header>

      <main id="inicio">
        {/* Hero Section: Luminous Alabaster Editorial Split */}
        <section className="bg-[#FDF7E5] border-b border-black/8">
          <div className="max-w-7xl mx-auto px-6 py-14 lg:py-22">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
                <div className="space-y-6">
                  <div className="flex items-center gap-4 sm:gap-5">
                    <HarleyBarAndShield className="w-36 h-24 sm:w-52 sm:h-34 shrink-0" />
                    <div className="border-l border-black/15 pl-4 sm:pl-5 py-1 min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-bold text-[#141413] leading-snug">
                        Viajes en Moto, Eventos <span className="text-[#FF6400]">&amp;</span>{' '}
                        Colección Privada
                      </p>
                    </div>
                  </div>

                  <h1 className="font-serif font-semibold text-4xl sm:text-5xl lg:text-[3.65rem] leading-[1.04] tracking-tight text-[#141413]">
                    El <span className="italic font-medium text-[#A8541D]">lujo</span> de recorrer
                    las carreteras <span className="italic font-medium text-[#A8541D]">sin</span>{' '}
                    equipaje <span className="italic font-medium text-[#A8541D]">ni</span> prisas
                  </h1>

                  <p className="text-base text-[#57534E] leading-relaxed max-w-xl">
                    Disfruta de nuestra motocicleta Harley-Davidson Iron 883 custom de colección en{' '}
                    {renderProvinceLink('Alicante')}, {renderProvinceLink('Valencia')},{' '}
                    {renderProvinceLink('Murcia')}, {renderProvinceLink('Granada')},{' '}
                    {renderProvinceLink('Almería')} y {renderProvinceLink('Albacete')} para
                    escapadas a tu medida —con opción de equipamiento de seguridad y hotel con envío
                    de equipaje— o resérvala con o sin conductor para bodas VIP, sesiones
                    fotográficas, editoriales de moda y eventos de marca.
                  </p>
                </div>

                {/* Apple-inspired clear primary & secondary action buttons */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={scrollToEscapadas}
                      className="min-h-[48px] px-7 py-3 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-sm font-semibold inline-flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 shadow-[0_2px_10px_rgba(20,20,19,0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A8541D]"
                    >
                      <Compass className="w-4 h-4 text-[#FF6400]" />
                      <span>Escapadas</span>
                    </button>

                    <button
                      type="button"
                      onClick={scrollToEventos}
                      className="min-h-[48px] px-6 py-3 rounded-full bg-white hover:bg-[#EFECE4] border border-black/12 text-[#141413] text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A8541D]"
                    >
                      <Camera className="w-4 h-4 text-[#A8541D]" />
                      <span>Eventos y Sesiones</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 flex flex-col gap-3">
                <div
                  onMouseEnter={() => setHeroPaused(true)}
                  onMouseLeave={() => setHeroPaused(false)}
                  className="relative flex-1 min-h-[380px] lg:min-h-[480px] rounded-2xl overflow-hidden border border-black/10 bg-[#1B1A18] shadow-[0_18px_45px_rgba(20,20,19,0.12)]"
                >
                  {heroSlides.map((slide, idx) => {
                    const isActive = idx === safeHeroIndex;
                    return (
                      <div
                        key={slide.id}
                        aria-hidden={!isActive}
                        className={`absolute inset-0 transition-opacity duration-700 ${
                          isActive ? 'opacity-100 z-0' : 'opacity-0 pointer-events-none z-0'
                        }`}
                      >
                        {slide.fullFrame && (
                          <img
                            src={slide.image}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 brightness-90 pointer-events-none"
                          />
                        )}
                        <SafeImage
                          src={slide.image}
                          alt={slide.alt}
                          className={`relative z-10 w-full h-full ${
                            slide.fullFrame
                              ? 'object-contain object-center'
                              : `object-cover ${slide.imageClassName || ''}`
                          }`}
                        />
                      </div>
                    );
                  })}

                  <div className="absolute inset-x-0 bottom-0 h-32 z-10 bg-gradient-to-t from-[#141413]/75 via-[#141413]/25 to-transparent pointer-events-none" />

                  <PhotoWatermark className="top-9 right-4 sm:top-10 sm:right-5 w-20 sm:w-24" />

                  {/* Subtle slide indicators */}
                  {heroSlides.length > 1 && (
                    <div
                      className="absolute top-4 inset-x-6 z-20 flex items-center gap-1.5"
                      aria-label="Selector de fotografía destacada"
                    >
                      {heroSlides.map((slide, idx) => {
                        const isActive = idx === safeHeroIndex;
                        return (
                          <button
                            key={slide.id}
                            type="button"
                            onClick={() => setHeroSlideIndex(idx)}
                            aria-label={`Ver ${slide.title}`}
                            className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                              isActive
                                ? 'bg-[#FAF9F6]'
                                : 'bg-white/30 hover:bg-white/55'
                            }`}
                          />
                        );
                      })}
                    </div>
                  )}

                  {/* Manual carousel prev / next arrows (bounded: start to end) */}
                  {heroSlides.length > 1 && (
                    <>
                      <button
                        type="button"
                        disabled={isFirstHeroSlide}
                        onClick={() => setHeroSlideIndex((prev) => Math.max(0, prev - 1))}
                        aria-label="Foto anterior"
                        className={`absolute left-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full flex items-center justify-center border border-white/15 backdrop-blur-sm transition-colors ${
                          isFirstHeroSlide
                            ? 'bg-[#141413]/25 text-[#FAF9F6]/35 cursor-not-allowed'
                            : 'bg-[#141413]/60 hover:bg-[#141413]/85 text-[#FAF9F6]'
                        }`}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={isLastHeroSlide}
                        onClick={() =>
                          setHeroSlideIndex((prev) =>
                            Math.min(heroSlides.length - 1, prev + 1)
                          )
                        }
                        aria-label="Foto siguiente"
                        className={`absolute right-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full flex items-center justify-center border border-white/15 backdrop-blur-sm transition-colors ${
                          isLastHeroSlide
                            ? 'bg-[#141413]/25 text-[#FAF9F6]/35 cursor-not-allowed'
                            : 'bg-[#141413]/60 hover:bg-[#141413]/85 text-[#FAF9F6]'
                        }`}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </>
                  )}

                  {activeHeroSlide && (
                    <div className="absolute bottom-0 inset-x-0 z-20 p-5 sm:p-6 flex items-end justify-between gap-4">
                      <div className="min-w-0">
                        {activeHeroSlide.kicker && (
                          <p className="text-xs text-[#E5B88B] font-medium tabular-nums truncate">
                            {activeHeroSlide.kicker}
                          </p>
                        )}
                        <p className="text-lg font-serif font-semibold text-[#FAF9F6] mt-0.5 truncate">
                          {activeHeroSlide.title}
                        </p>
                      </div>
                      {(() => {
                        if (!activeHeroSlide.ctaLabel) return null;
                        const isComingSoonSlide =
                          activeHeroSlide.kind === 'motorcycle' &&
                          allMotorcycles.find((b) => b.id === activeHeroSlide.bikeId)
                            ?.availability === 'coming-soon';

                        return (
                          <button
                            type="button"
                            disabled={isComingSoonSlide}
                            onClick={() => {
                              if (activeHeroSlide.kind === 'motorcycle') {
                                if (!isComingSoonSlide) {
                                  openRentalForBike(activeHeroSlide.bikeId);
                                }
                              } else {
                                openEventsForType(activeHeroSlide.eventTypeValue);
                              }
                            }}
                            className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 backdrop-blur-md ${
                              isComingSoonSlide
                                ? 'bg-[#141413]/45 text-[#FAF9F6]/70 border border-white/20 cursor-not-allowed'
                                : 'bg-[#141413]/55 hover:bg-[#141413]/80 text-[#FF7A1F] hover:text-[#FF8C38] border border-[#FF6400]/45 hover:border-[#FF6400]/80 shadow-[0_4px_14px_rgba(0,0,0,0.28)]'
                            }`}
                          >
                            {activeHeroSlide.ctaLabel}
                          </button>
                        );
                      })()}
                    </div>
                  )}
                </div>

                {/* Complete Hero Thumbnail Grid (no horizontal scroll — clear start to end) */}
                <div
                  className="grid grid-cols-5 sm:grid-cols-10 gap-1.5"
                  aria-label="Galería rápida del carrusel principal"
                >
                  {heroSlides.map((slide, idx) => {
                    const isActive = idx === safeHeroIndex;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => setHeroSlideIndex(idx)}
                        aria-label={`Mostrar ${slide.title}`}
                        className={`relative w-full aspect-[4/3] rounded-xl overflow-hidden border-2 transition-all ${
                          isActive
                            ? 'border-[#A8541D] ring-2 ring-[#A8541D]/25 opacity-100'
                            : 'border-black/10 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <SafeImage
                          src={slide.image}
                          alt={slide.alt}
                          className={`w-full h-full object-cover ${slide.imageClassName || ''}`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 1: Harley 883 Iron (Pure Porcelain Surface) */}
        <section id="harley-883-iron" className="py-24 bg-white border-b border-black/8">
          <div className="max-w-7xl mx-auto px-6 space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <p className="text-xs text-[#A8541D] font-medium">01. Harley 883 Iron</p>
                <h2 className="font-serif font-semibold text-3xl sm:text-4xl text-[#141413]">
                  Harley Davidson <span className="text-[#FF6400]">883</span> Iron
                </h2>
                <p className="text-sm text-[#57534E] leading-relaxed">
                  Descubre nuestra Harley 883 Iron custom, consulta su ficha con galería de fotos,
                  configura tus fechas o lee las reseñas reales de quienes ya la han disfrutado.
                </p>
              </div>

              {allMotorcycles.length > 1 ? (
                <div className="w-full md:w-auto min-w-[320px]">
                  <SegmentedControl
                    ariaLabel="Filtrar motocicletas por provincia"
                    value={provinceFilter}
                    onChange={(v) => setProvinceFilter(v as ProvinceFilter)}
                    options={[
                      { value: 'Todas', label: 'Todas' },
                      { value: 'Alicante', label: 'Alicante' },
                      { value: 'Valencia', label: 'Valencia' },
                      { value: 'Murcia', label: 'Murcia' },
                    ]}
                  />
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FAF9F6] border border-black/10 text-xs font-medium text-[#57534E] shrink-0 self-start md:self-auto">
                  <MapPin className="w-3.5 h-3.5 text-[#A8541D] shrink-0" />
                  <span>
                    Base operativa en {renderProvinceLink('Alicante')} · Rutas por Levante,{' '}
                    {renderProvinceLink('Granada')}, {renderProvinceLink('Almería')} y{' '}
                    {renderProvinceLink('Albacete')}
                  </span>
                </div>
              )}
            </div>

            {filteredMotorcycles.length === 1 ? (
              (() => {
                const bike = filteredMotorcycles[0];
                const isComingSoon = bike.availability === 'coming-soon';
                const cardPhotos =
                  bike.gallery && bike.gallery.length > 0
                    ? bike.gallery
                    : [
                        {
                          src: bike.image,
                          alt: `${bike.brand} ${bike.model}`,
                          caption: `${bike.brand} ${bike.model}`,
                          imageClassName: bike.imageClassName,
                          fullFrame: bike.fullFrame,
                        },
                      ];
                const safeCardIdx = activeBikePhotoIdx % cardPhotos.length;
                const currentCardPhoto = cardPhotos[safeCardIdx];
                const useContainOnCard =
                  currentCardPhoto.imageClassName?.includes('object-contain') ||
                  Boolean(bike.fullFrame);

                return (
                  <div className="space-y-8">
                    <article className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl bg-[#FAF9F6] border border-black/10 overflow-hidden shadow-[0_4px_18px_rgba(20,20,19,0.06)]">
                    <div className="lg:col-span-7 relative h-[340px] sm:h-[430px] lg:h-[500px] bg-[#1B1A18] overflow-hidden group">
                      {useContainOnCard && (
                        <img
                          src={currentCardPhoto.src}
                          alt=""
                          aria-hidden="true"
                          className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 brightness-90 pointer-events-none"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setDetailBikeModal(bike)}
                        aria-label={`Ampliar fotos de ${bike.brand} ${bike.model}`}
                        className="absolute inset-0 z-10 w-full h-full block focus:outline-none"
                      >
                        <SafeImage
                          src={currentCardPhoto.src}
                          alt={currentCardPhoto.alt}
                          className={`w-full h-full ${
                            useContainOnCard
                              ? 'object-contain object-center'
                              : `object-cover ${currentCardPhoto.imageClassName || bike.imageClassName || ''}`
                          } ${isComingSoon ? 'grayscale-[25%]' : ''}`}
                        />
                      </button>

                      <span
                        className={`absolute top-4 left-4 z-20 px-3 py-1 rounded-full text-[11px] font-semibold backdrop-blur-sm pointer-events-none ${
                          isComingSoon
                            ? 'bg-[#141413]/80 text-[#FAF9F6]'
                            : 'bg-[#15803D] text-white'
                        }`}
                      >
                        {isComingSoon ? 'Próximamente' : 'Disponible'}
                      </span>

                      <PhotoWatermark className="bottom-4 left-4 w-20 sm:w-24" />

                      {cardPhotos.length > 1 && (
                        <>
                          <span className="absolute top-4 right-4 z-20 px-2.5 py-1 rounded-full bg-[#141413]/75 backdrop-blur-sm text-[#FAF9F6] text-[11px] font-mono tabular-nums border border-white/15 pointer-events-none">
                            {safeCardIdx + 1} / {cardPhotos.length}
                          </span>
                          <button
                            type="button"
                            disabled={safeCardIdx <= 0}
                            onClick={() => setActiveBikePhotoIdx((prev) => Math.max(0, prev - 1))}
                            aria-label="Foto anterior de la motocicleta"
                            className={`absolute left-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full flex items-center justify-center border border-white/15 backdrop-blur-sm transition-colors ${
                              safeCardIdx <= 0
                                ? 'bg-[#141413]/25 text-[#FAF9F6]/35 cursor-not-allowed'
                                : 'bg-[#141413]/65 hover:bg-[#141413]/90 text-[#FAF9F6]'
                            }`}
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={safeCardIdx >= cardPhotos.length - 1}
                            onClick={() =>
                              setActiveBikePhotoIdx((prev) =>
                                Math.min(cardPhotos.length - 1, prev + 1)
                              )
                            }
                            aria-label="Siguiente foto de la motocicleta"
                            className={`absolute right-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full flex items-center justify-center border border-white/15 backdrop-blur-sm transition-colors ${
                              safeCardIdx >= cardPhotos.length - 1
                                ? 'bg-[#141413]/25 text-[#FAF9F6]/35 cursor-not-allowed'
                                : 'bg-[#141413]/65 hover:bg-[#141413]/90 text-[#FAF9F6]'
                            }`}
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => setDetailBikeModal(bike)}
                        className="absolute bottom-4 right-4 z-20 min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#141413]/80 hover:bg-[#141413] text-[#FAF9F6] text-xs font-medium inline-flex items-center gap-1.5 border border-white/15 backdrop-blur-sm transition-colors"
                      >
                        <Camera className="w-3.5 h-3.5 text-[#E5B88B]" />
                        <span>
                          Ver descripción y fotos ({cardPhotos.length})
                        </span>
                      </button>
                    </div>

                    <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#615D57] tabular-nums">
                          <span>{bike.displacementCc} cc</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {bike.seats} {bike.seats === 1 ? 'plaza' : 'plazas'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#A8541D] font-medium">{bike.province}</span>
                        </div>

                        <h3 className="font-serif font-semibold text-3xl text-[#141413]">
                          {bike.brand} {bike.model}
                        </h3>

                        <p className="text-sm text-[#57534E] leading-relaxed">
                          {bike.summary}
                        </p>

                        {bike.highlights.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {bike.highlights.slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="px-2.5 py-1 rounded-lg bg-white border border-black/8 text-[11px] font-medium text-[#57534E]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="pt-5 border-t border-black/8 space-y-4">
                        <div className="flex items-baseline justify-between gap-4">
                          <div>
                            <span className="block text-[11px] text-[#615D57]">
                              {bike.pricingMode === 'weekday-tiered'
                                ? 'Solo moto desde (L–V)'
                                : 'Tarifa diaria'}
                            </span>
                            <span className="text-2xl font-mono font-semibold tabular-nums text-[#141413]">
                              {formatEurAmount(bike.dailyRateEur)} €
                            </span>
                          </div>
                          {bike.pricingMode === 'weekday-tiered' && (
                            <span className="text-[11px] text-[#78746D] font-mono tabular-nums text-right">
                              S–D {formatEurAmount(60 * (bike.rateMultiplier ?? 1))} €
                              <span className="block">
                                Escapada {formatEurAmount(60 * (bike.rateMultiplier ?? 1))}/
                                {formatEurAmount(75 * (bike.rateMultiplier ?? 1))} €
                              </span>
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setDetailBikeModal(bike)}
                            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-white hover:bg-[#EFECE4] border border-black/15 text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <Camera className="w-3.5 h-3.5 text-[#A8541D]" />
                            <span>Descripción y fotos</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openRentalForBike(bike.id)}
                            className="flex-1 min-h-[44px] px-5 py-2.5 rounded-full bg-[#141413] hover:bg-[#262422] border border-transparent hover:border-[#FF6400]/50 text-[#FAF9F6] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap shadow-[0_2px_10px_rgba(20,20,19,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6400]"
                          >
                            <CalendarDays className="w-3.5 h-3.5 text-[#FF6400] shrink-0" />
                            <span>Disponibilidad</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>

                  {cardPhotos.length > 1 && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-[#615D57] inline-flex items-center gap-1.5">
                          <Camera className="w-3.5 h-3.5 text-[#A8541D]" />
                          <span>Galería real de nuestra Harley-Davidson 883 Iron</span>
                        </p>
                        <span className="text-[11px] text-[#78746D]">
                          Haz clic en cualquier fotografía para ampliarla
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                        {cardPhotos.map((photo, idx) => {
                          const isActive = idx === safeCardIdx;
                          return (
                            <button
                              key={photo.src}
                              type="button"
                              onClick={() => {
                                setActiveBikePhotoIdx(idx);
                                setDetailBikeModal(bike);
                              }}
                              className={`group relative aspect-[3/4] rounded-xl overflow-hidden bg-[#1B1A18] border-2 text-left transition-all ${
                                isActive
                                  ? 'border-[#A8541D] ring-2 ring-[#A8541D]/20'
                                  : 'border-black/10 hover:border-[#A8541D]/60'
                              }`}
                            >
                              <SafeImage
                                src={photo.src}
                                alt={photo.alt}
                                className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-300"
                              />
                              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#141413]/80 via-[#141413]/30 to-transparent pointer-events-none" />
                              <PhotoWatermark className="top-2.5 left-2.5 w-14 sm:w-16" />
                              <span className="absolute top-2.5 right-2.5 h-7 w-7 rounded-full bg-[#141413]/75 text-[#FAF9F6] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <Maximize2 className="w-3.5 h-3.5" />
                              </span>
                              <p className="absolute bottom-2.5 inset-x-3 text-[11px] text-[#FAF9F6] font-medium line-clamp-2 leading-snug">
                                {photo.caption.replace('Harley-Davidson Iron 883 · ', '')}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  </div>
                );
              })()
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {filteredMotorcycles.map((bike) => {
                  const isComingSoon = bike.availability === 'coming-soon';
                  return (
                    <article
                      key={bike.id}
                      className="flex flex-col rounded-2xl bg-[#FAF9F6] border border-black/10 overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 shadow-[0_2px_10px_rgba(20,20,19,0.04)]"
                    >
                      <div className="relative aspect-[16/10] w-full bg-[#1B1A18] overflow-hidden">
                        {bike.fullFrame && (
                          <img
                            src={bike.image}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 brightness-90 pointer-events-none"
                          />
                        )}
                        <SafeImage
                          src={bike.image}
                          alt={`${bike.brand} ${bike.model}`}
                          className={`relative z-10 w-full h-full ${
                            bike.fullFrame
                              ? 'object-contain object-center'
                              : `object-cover ${bike.imageClassName || ''}`
                          } ${isComingSoon ? 'grayscale-[25%]' : ''}`}
                        />
                        <span
                          className={`absolute top-3 left-3 z-20 px-3 py-1 rounded-full text-[11px] font-semibold backdrop-blur-sm ${
                            isComingSoon
                              ? 'bg-[#141413]/80 text-[#FAF9F6]'
                              : 'bg-[#15803D] text-white'
                          }`}
                        >
                          {isComingSoon ? 'Próximamente' : 'Disponible'}
                        </span>
                        <PhotoWatermark className="bottom-3 right-3 w-16 sm:w-20" />
                      </div>

                      <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                        <div className="space-y-2.5">
                          <div className="flex items-center gap-2 text-xs text-[#615D57] tabular-nums">
                            <span>{bike.displacementCc} cc</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {bike.seats} {bike.seats === 1 ? 'plaza' : 'plazas'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#A8541D] font-medium">{bike.province}</span>
                          </div>

                          <h3 className="font-serif font-semibold text-2xl text-[#141413]">
                            {bike.brand} {bike.model}
                          </h3>

                          <p className="text-sm text-[#57534E] leading-relaxed">
                            {bike.summary}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-black/8 flex items-center justify-between gap-3">
                          <div>
                            <span className="block text-[11px] text-[#615D57]">
                              {bike.pricingMode === 'weekday-tiered'
                                ? 'Solo moto desde (L–V)'
                                : 'Tarifa diaria'}
                            </span>
                            <span className="text-lg font-mono font-semibold tabular-nums text-[#141413]">
                              {formatEurAmount(bike.dailyRateEur)} €
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setDetailBikeModal(bike)}
                              className="min-h-[40px] px-3.5 py-2 rounded-full bg-white hover:bg-[#EFECE4] border border-black/15 text-[#141413] text-xs font-semibold transition-colors whitespace-nowrap"
                            >
                              Ver ficha
                            </button>
                            <button
                              type="button"
                              onClick={() => openRentalForBike(bike.id)}
                              className="min-h-[40px] px-4 py-2 rounded-full bg-[#141413] hover:bg-[#262422] border border-transparent hover:border-[#FF6400]/50 text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap"
                            >
                              <CalendarDays className="w-3.5 h-3.5 text-[#FF6400] shrink-0" />
                              <span>Disponibilidad</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <BikeReviewsSection
              onOpenPhoto={(payload) =>
                setLightboxPhoto({
                  ...payload,
                  ctaLabel: 'Reservar Harley 883 Iron',
                  hideWatermark: true,
                })
              }
            />
          </div>
        </section>

        {/* Section 2: Escapadas Integrales — Hoteles arriba + Servicios debajo (Warm Limestone) */}
        <section id="escapadas" className="py-24 bg-[#FDF7E5] border-b border-black/8">
          <div className="max-w-7xl mx-auto px-6 space-y-12">
            <div
              id="hoteles-listado"
              className="scroll-mt-24 flex flex-col lg:flex-row lg:items-end justify-between gap-6"
            >
              <div className="max-w-2xl space-y-2">
                <p className="text-xs text-[#A8541D] font-medium">
                  02. Escapada Llave en Mano
                </p>
                <h2 className="font-serif font-semibold text-3xl sm:text-4xl text-[#141413]">
                  Hoteles con encanto y viaje sin equipaje
                </h2>
                <p className="text-sm text-[#57534E] leading-relaxed">
                  Alojamientos singulares seleccionados en {renderProvinceLink('Alicante')},{' '}
                  {renderProvinceLink('Murcia')}, {renderProvinceLink('Valencia')},{' '}
                  {renderProvinceLink('Granada')}, {renderProvinceLink('Almería')} y{' '}
                  {renderProvinceLink('Albacete')} para descansar tras la ruta, combinables con
                  cascos Sena, chaquetas Degend y envío directo de maleta.
                </p>
              </div>

              <div
                className="flex flex-wrap items-center gap-2"
                role="tablist"
                aria-label="Filtrar hoteles por provincia"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={hotelProvinceFilter === 'Todas'}
                  onClick={() => setHotelProvinceFilter('Todas')}
                  className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                    hotelProvinceFilter === 'Todas'
                      ? 'bg-[#141413] text-[#FAF9F6] font-semibold'
                      : 'bg-white text-[#57534E] border border-black/10 hover:text-[#141413] hover:border-black/25'
                  }`}
                >
                  Todos ({RECOMMENDED_HOTELS.length})
                </button>
                {HOTEL_PROVINCES.map((prov) => {
                  const count = RECOMMENDED_HOTELS.filter((h) => h.province === prov).length;
                  const active = hotelProvinceFilter === prov;
                  return (
                    <button
                      key={prov}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setHotelProvinceFilter(prov)}
                      className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#141413] text-[#FAF9F6] font-semibold'
                          : 'bg-white text-[#57534E] border border-black/10 hover:text-[#141413] hover:border-black/25'
                      }`}
                    >
                      {prov} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recommended Hotels AT TOP of Section 02 with Multi-Photo Real Galleries */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#141413]">
                  Hoteles seleccionados actualmente
                </h3>
                <p className="text-xs text-[#615D57]">
                  Desliza o amplía las fotografías reales de cada alojamiento antes de reservar tu ruta
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {RECOMMENDED_HOTELS.filter(
                  (h) => hotelProvinceFilter === 'Todas' || h.province === hotelProvinceFilter
                ).map((hotel) => {
                  const photos = hotel.images;
                  const activePhotoIdx =
                    (activeHotelPhotoById[hotel.id] || 0) % Math.max(1, photos.length);
                  const activePhoto = photos[activePhotoIdx] || {
                    src: hotel.image,
                    alt: `${hotel.name} en ${hotel.city}`,
                    caption: hotel.name,
                  };

                  const stepHotelPhoto = (delta: number) => {
                    setActiveHotelPhotoById((prev) => ({
                      ...prev,
                      [hotel.id]:
                        ((prev[hotel.id] || 0) + delta + photos.length) %
                        Math.max(1, photos.length),
                    }));
                  };

                  return (
                    <article
                      key={hotel.id}
                      className="rounded-2xl bg-white border border-black/10 overflow-hidden flex flex-col justify-between shadow-[0_2px_10px_rgba(20,20,19,0.05)] transition-transform duration-150 hover:-translate-y-0.5"
                    >
                      <div>
                        <div
                          className={`relative aspect-[16/10] w-full overflow-hidden group ${
                            activePhoto.fullFrame ? 'bg-white' : 'bg-[#1B1A18]'
                          }`}
                        >
                          <SafeImage
                            src={activePhoto.src}
                            alt={activePhoto.alt}
                            className={`w-full h-full transition-transform duration-500 ${
                              activePhoto.fullFrame
                                ? 'object-contain object-center px-6 pt-10 pb-7 group-hover:scale-[1.01]'
                                : 'object-cover group-hover:scale-[1.02]'
                            }`}
                          />
                          <div
                            className={`pointer-events-none ${
                              activePhoto.fullFrame
                                ? 'absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#141413]/75 to-transparent'
                                : 'absolute inset-0 bg-gradient-to-t from-[#141413]/85 via-transparent to-black/15'
                            }`}
                          />

                          <div className="absolute top-3 left-3 max-w-[65%] px-3 py-1 rounded-full bg-[#141413]/75 backdrop-blur-sm text-[#FAF9F6] text-[11px] font-medium flex items-center gap-1.5">
                            <MapPin className="w-3 h-3 text-[#E5B88B] shrink-0" />
                            <span className="truncate">
                              {hotel.city.split(',')[0].trim()}, {hotel.province}
                            </span>
                          </div>

                          <div className="absolute top-3 right-3 flex items-center gap-1.5">
                            <span className="px-2.5 py-1 rounded-full bg-[#141413]/75 backdrop-blur-sm text-[#FAF9F6] text-[11px] font-mono tabular-nums">
                              {activePhotoIdx + 1} / {photos.length}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxPhoto({
                                  src: activePhoto.src,
                                  alt: activePhoto.alt,
                                  caption: activePhoto.caption,
                                  categoryTitle: `${hotel.name} · ${hotel.city}`,
                                  hotelId: hotel.id,
                                  ctaLabel: 'Reservar ruta con este hotel',
                                  photos,
                                  activeIndex: activePhotoIdx,
                                })
                              }
                              aria-label={`Ampliar fotografía de ${hotel.name}`}
                              className="h-7 w-7 rounded-full bg-[#141413]/75 hover:bg-[#141413] text-[#FAF9F6] flex items-center justify-center backdrop-blur-sm transition-colors"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {photos.length > 1 && (
                            <>
                              <button
                                type="button"
                                onClick={() => stepHotelPhoto(-1)}
                                aria-label={`Foto anterior de ${hotel.name}`}
                                className="absolute left-2.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-[#141413]/60 hover:bg-[#141413]/85 text-[#FAF9F6] flex items-center justify-center border border-white/15 backdrop-blur-sm transition-colors"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => stepHotelPhoto(1)}
                                aria-label={`Foto siguiente de ${hotel.name}`}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-[#141413]/60 hover:bg-[#141413]/85 text-[#FAF9F6] flex items-center justify-center border border-white/15 backdrop-blur-sm transition-colors"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          <p className="absolute bottom-2.5 inset-x-3 text-[11px] text-[#FAF9F6]/95 font-medium truncate pointer-events-none">
                            {activePhoto.caption}
                          </p>
                        </div>

                        <div className="p-6 pt-5 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-[#A8541D] font-medium truncate">
                              {hotel.category}
                            </span>
                            <span className="font-mono tabular-nums text-[#141413] font-semibold shrink-0">
                              Desde {hotel.nightlyRateEur} €/noche
                            </span>
                          </div>
                          <h4 className="font-serif font-semibold text-2xl text-[#141413]">
                            <a
                              href={getHotelBookingUrl(hotel)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Reservar fechas en ${hotel.name}`}
                              className="hotel-name-link text-[#141413] hover:text-[#A8541D]"
                            >
                              {hotel.name}
                            </a>
                          </h4>
                          <p className="text-xs text-[#615D57]">{hotel.city}</p>
                          <p className="text-sm text-[#57534E] leading-relaxed pt-1">
                            {hotel.description}
                          </p>
                        </div>
                      </div>

                      <div className="px-6 py-4 border-t border-black/8 flex items-center justify-between gap-3 bg-[#FAF9F6]/60">
                        <span className="text-xs text-[#615D57] truncate">
                          {hotel.parkingNote}
                        </span>
                        <button
                          type="button"
                          onClick={() => openRentalWithHotel(hotel.id)}
                          className="text-xs font-semibold text-[#A8541D] hover:text-[#141413] whitespace-nowrap shrink-0 transition-colors"
                        >
                          Reservar ruta
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>

            {/* 3 Service Pillars BELOW the hotels */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
              <div className="rounded-2xl bg-white border border-black/10 p-7 space-y-3 shadow-[0_1px_3px_rgba(20,20,19,0.04)]">
                <Shield className="w-5 h-5 text-[#A8541D]" />
                <h3 className="text-base font-semibold text-[#141413]">
                  Cascos Sena y equipamiento Degend
                </h3>
                <p className="text-sm text-[#57534E] leading-relaxed">
                  En tu escapada con hotel seleccionado incluimos el pack cortesía (1 Casco Jet
                  Clásico y 1 par de guantes Degend). En alquiler solo moto el casco y los guantes
                  llevan cargo, y puedes añadir cascos Sena Mesh, chaquetas de piel y vaqueros
                  técnicos con tarifa diaria por jornada de ruta.
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-black/10 p-7 space-y-3 shadow-[0_1px_3px_rgba(20,20,19,0.04)]">
                <Building2 className="w-5 h-5 text-[#A8541D]" />
                <h3 className="text-base font-semibold text-[#141413]">
                  Hoteles seleccionados con encanto
                </h3>
                <p className="text-sm text-[#57534E] leading-relaxed">
                  Alojamientos singulares en {renderProvinceLink('Alicante')} (Benialí, Benimantell
                  / Guadalest, Biar y Altea), {renderProvinceLink('Murcia')} (Lorca y Aledo /
                  Sierra Espuña), {renderProvinceLink('Valencia')} (Serra / Sierra Calderona,
                  Rafelguaraf y Quesa), {renderProvinceLink('Granada')} (La Zubia / Sierra Nevada y
                  Castilléjar / Geoparque), {renderProvinceLink('Almería')} (Agua Amarga y San José
                  / Cabo de Gata) y {renderProvinceLink('Albacete')} (Alcalá del Júcar).
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-black/10 p-7 flex flex-col justify-between gap-4 shadow-[0_1px_3px_rgba(20,20,19,0.04)]">
                <div className="space-y-3">
                  <Briefcase className="w-5 h-5 text-[#A8541D]" />
                  <h3 className="text-base font-semibold text-[#141413]">
                    Envío de maleta al hotel
                  </h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    Rueda sin peso extra con paquetes de 10, 20 (recomendado por mejor precio) y 30
                    kg desde <strong>29 € solo ida</strong> y desde{' '}
                    <strong>58 € ida y vuelta</strong> (10 kg). Requiere mínimo 2 días laborables
                    sin festivos entre medias.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLuggageModalOpen(true)}
                  className="self-start min-h-[40px] px-4 py-2 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <span>Organizar envío de maleta</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Eventos Publicitarios, Sesiones Fotográficas y Conductor (Single Signature Dark Gallery Band for Editorial Contrast) */}
        <section id="eventos" className="py-24 bg-[#181716] text-[#FDF7E5]">
          <div className="max-w-7xl mx-auto px-6 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs text-[#E5B88B] font-medium">
                  03. Publicidad, Sesiones y Eventos Privados
                </p>
                <h2 className="font-serif font-semibold text-3xl sm:text-4xl text-[#FDF7E5]">
                  Alquiler para bodas, sesiones, moda y escaparates de marca
                </h2>
                <p className="text-sm text-[#B7B2A8] leading-relaxed">
                  Explora nuestras producciones reales según el tipo de experiencia. Disponibilidad
                  en exterior o showroom interior, con o sin piloto especialista en{' '}
                  {renderProvinceLink('Alicante', true)}, {renderProvinceLink('Valencia', true)} y{' '}
                  {renderProvinceLink('Murcia', true)}.
                </p>
              </div>

              <button
                type="button"
                onClick={() => openEventsForType(null)}
                className="min-h-[48px] px-6 py-3 rounded-full bg-[#141413]/55 hover:bg-[#141413]/85 text-[#FF7A1F] hover:text-[#FF8C38] border border-[#FF6400]/45 hover:border-[#FF6400]/80 backdrop-blur-md shadow-[0_4px_14px_rgba(0,0,0,0.28)] text-sm font-semibold inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 self-start lg:self-auto"
              >
                <UserCheck className="w-4 h-4 text-[#FF7A1F]" />
                <span>Configurar Evento a Medida</span>
              </button>
            </div>

            {/* Category Quick Filter */}
            <div
              className="flex flex-wrap items-center gap-2"
              role="tablist"
              aria-label="Filtrar ejemplos de eventos y sesiones"
            >
              <button
                type="button"
                role="tab"
                aria-selected={eventFilter === 'todos'}
                onClick={() => setEventFilter('todos')}
                className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                  eventFilter === 'todos'
                    ? 'bg-[#FDF7E5] text-[#141413] font-semibold'
                    : 'bg-[#22201E] text-[#B7B2A8] border border-white/10 hover:text-[#FDF7E5] hover:border-white/25'
                }`}
              >
                Todas las categorías ({EVENT_SHOWCASE_CATEGORIES.length})
              </button>
              {EVENT_SHOWCASE_CATEGORIES.map((cat) => {
                const active = eventFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setEventFilter(cat.id)}
                    className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#FDF7E5] text-[#141413] font-semibold'
                        : 'bg-[#22201E] text-[#B7B2A8] border border-white/10 hover:text-[#FDF7E5] hover:border-white/25'
                    }`}
                  >
                    {cat.badge}
                  </button>
                );
              })}
            </div>

            {/* Differentiated Event Categories with ALL 8 Real Photos Visibly Displayed */}
            <div className="space-y-8">
              {EVENT_SHOWCASE_CATEGORIES.filter(
                (cat) => eventFilter === 'todos' || cat.id === eventFilter
              ).map((cat) => {
                const gridColsClass =
                  cat.photos.length >= 4
                    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'
                    : cat.photos.length === 2
                      ? 'grid-cols-1 md:grid-cols-2 gap-5'
                      : 'grid-cols-1 gap-5';

                return (
                  <article
                    key={cat.id}
                    className="rounded-2xl bg-[#22201E] border border-white/10 p-6 sm:p-7 space-y-6 shadow-[0_12px_32px_rgba(0,0,0,0.28)]"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/10 pb-5">
                      <div className="space-y-1.5 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <span className="font-semibold text-[#E5B88B]">{cat.badge}</span>
                          <span aria-hidden="true" className="text-white/25">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-[#FDF7E5]/90">
                            {cat.startingPriceLabel}
                          </span>
                          <span aria-hidden="true" className="text-white/25">
                            ·
                          </span>
                          <span className="text-[#B7B2A8]">
                            {cat.photos.length}{' '}
                            {cat.photos.length === 1 ? 'fotografía real' : 'fotografías reales'}
                          </span>
                        </div>
                        <h3 className="font-serif font-semibold text-2xl sm:text-3xl text-[#FDF7E5]">
                          {cat.title}
                        </h3>
                        <p className="text-sm text-[#B7B2A8] leading-relaxed">{cat.description}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => openEventsForType(cat.eventTypeValue)}
                        className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#141413]/55 hover:bg-[#141413]/85 text-[#FF7A1F] hover:text-[#FF8C38] border border-[#FF6400]/45 hover:border-[#FF6400]/80 backdrop-blur-md shadow-[0_4px_14px_rgba(0,0,0,0.28)] text-xs font-semibold inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 self-start lg:self-auto"
                      >
                        <span>{cat.ctaLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className={`grid ${gridColsClass}`}>
                      {cat.photos.map((photo, idx) => (
                        <button
                          key={photo.src}
                          type="button"
                          onClick={() =>
                            setLightboxPhoto({
                              src: photo.src,
                              alt: photo.alt,
                              caption: photo.caption,
                              categoryTitle: cat.title,
                              eventTypeValue: cat.eventTypeValue,
                              ctaLabel: cat.ctaLabel,
                              photos: cat.photos,
                              activeIndex: idx,
                            })
                          }
                          className="group text-left rounded-xl overflow-hidden bg-[#181716] border border-white/10 hover:border-[#E5B88B]/60 transition-all flex flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5B88B]"
                        >
                          <div
                            className={`relative w-full overflow-hidden bg-[#141413] ${
                              cat.photos.length === 1 ? 'aspect-[16/9] max-h-[440px]' : 'aspect-[4/3]'
                            }`}
                          >
                            <SafeImage
                              src={photo.src}
                              alt={photo.alt}
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                            />
                            <PhotoWatermark className="bottom-3 left-3 w-16 sm:w-20" />
                            <div className="absolute top-3 right-3 h-8 w-8 rounded-full bg-[#141413]/75 text-[#FDF7E5] flex items-center justify-center opacity-80 group-hover:opacity-100 transition-opacity">
                              <Maximize2 className="w-3.5 h-3.5" />
                            </div>
                          </div>
                          <div className="p-3.5 space-y-1 flex-1">
                            <p className="text-[11px] font-mono tabular-nums text-[#E5B88B]">
                              Ejemplo {idx + 1} · {cat.badge}
                            </p>
                            <p className="text-xs text-[#FDF7E5]/90 leading-relaxed">
                              {photo.caption}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Event Transparent Rates */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              {EVENT_PACKAGES.map((pkg) => (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => openEventsForType(null, pkg.id)}
                  className="group text-left rounded-xl bg-[#22201E] hover:bg-[#2A2724] border border-white/10 hover:border-[#E5B88B]/55 p-5 flex items-center justify-between gap-4 transition-all duration-150 hover:-translate-y-0.5 shadow-[0_6px_18px_rgba(0,0,0,0.18)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5B88B]"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#FDF7E5] group-hover:text-white transition-colors">
                      {pkg.label}
                    </p>
                    <p className="text-xs text-[#B7B2A8] mt-0.5">{pkg.hoursLabel}</p>
                    <p className="text-xs text-[#E5B88B] mt-1 font-mono tabular-nums">
                      +{pkg.riderSupplementEur} € con conductor profesional
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block text-[11px] text-[#B7B2A8]">Desde</span>
                    <span className="text-lg font-mono font-semibold tabular-nums text-[#FDF7E5]">
                      {pkg.basePriceEur} €
                    </span>
                    <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#E5B88B] opacity-85 group-hover:opacity-100">
                      <span>Elegir</span>
                      <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

      </main>

      {/* Collaborators Official Banner (Hotels + Degend + EuroBikes Murcia) */}
      <section
        aria-labelledby="colaboradores-heading"
        className="border-t border-black/8 bg-white py-14"
      >
        <div className="max-w-7xl mx-auto px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs text-[#A8541D] font-medium">
                Red de Colaboradores Oficiales
              </p>
              <h2
                id="colaboradores-heading"
                className="font-serif font-semibold text-2xl sm:text-3xl text-[#141413]"
              >
                Hoteles con encanto, equipamiento Degend y EuroBikes Murcia
              </h2>
            </div>
            <p className="text-xs text-[#615D57] max-w-md">
              Haz clic en cualquiera de nuestros alojamientos y marcas colaboradoras para acceder
              directamente a su web oficial.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {COLLABORATOR_PARTNERS.map((partner) => (
              <a
                key={partner.id}
                href={partner.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={`Visitar web oficial de ${partner.name}`}
                className="group rounded-2xl bg-white border border-black/10 hover:border-[#A8541D]/60 px-4 pt-5 pb-4 flex flex-col items-center justify-between gap-3.5 text-center transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(20,20,19,0.07)]"
              >
                <div className="h-24 w-full flex items-center justify-center overflow-hidden">
                  <img
                    src={partner.logoSrc}
                    alt={`Logotipo oficial de ${partner.name}`}
                    loading="lazy"
                    className={`${
                      partner.logoClassName?.includes('max-h-')
                        ? ''
                        : 'max-h-[72px] max-w-[90%]'
                    } w-auto object-contain transition-transform duration-200 group-hover:scale-[1.03] ${
                      partner.logoClassName || ''
                    }`}
                  />
                </div>
                <div className="space-y-0.5 w-full pt-2 border-t border-black/6">
                  <p className="text-xs font-semibold text-[#141413] group-hover:text-[#A8541D] transition-colors truncate flex items-center justify-center gap-1">
                    <span className="truncate">{partner.name}</span>
                    <ExternalLink className="w-3 h-3 shrink-0 opacity-60 group-hover:opacity-100" />
                  </p>
                  <p className="text-[10px] text-[#615D57] truncate">
                    {partner.categoryLabel} · {partner.location}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-black/8 bg-[#FDF7E5]">
        <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <HarleyBarAndShield className="w-24 h-16 shrink-0" />
              <div>
                <HarleyBannerWordmark compact />
                <p className="text-xs text-[#615D57] mt-1">
                  {renderProvinceLink('Alicante')} · {renderProvinceLink('Valencia')} ·{' '}
                  {renderProvinceLink('Murcia')} — Alquiler de motocicletas, rutas y producción
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs text-[#615D57]">
              <button
                type="button"
                onClick={() => openRentalForBike(firstAvailableBike?.id || null)}
                className="hover:text-[#141413] transition-colors"
              >
                Disponibilidad
              </button>
              <button
                type="button"
                onClick={() => openEventsForType(null)}
                className="hover:text-[#141413] transition-colors"
              >
                Eventos y Sesiones
              </button>
            </div>
          </div>

          <div className="pt-5 border-t border-black/8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] text-[#615D57]">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  setLegalTab('aviso');
                  setLegalModalOpen(true);
                }}
                className="inline-flex items-center gap-1 hover:text-[#141413] transition-colors"
              >
                <Scale className="w-3 h-3" />
                <span>Aviso Legal</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLegalTab('privacidad');
                  setLegalModalOpen(true);
                }}
                className="inline-flex items-center gap-1 hover:text-[#141413] transition-colors"
              >
                <ShieldCheck className="w-3 h-3" />
                <span>Protección de Datos (RGPD)</span>
              </button>
            </div>
            <p>© {new Date().getFullYear()} Harley Experiences · Todos los derechos reservados.</p>
          </div>
        </div>
      </footer>

      {/* Floating Official WhatsApp Logo Button (Compact Icon Only) */}
      <a
        href={getWhatsAppUrl(
          'Hola Harley Experiences, tengo una duda y me gustaría recibir atención.'
        )}
        target="_blank"
        rel="noopener noreferrer"
        title="Contactar por WhatsApp"
        aria-label="Contactar por WhatsApp"
        className="fixed bottom-5 right-5 z-40 rounded-full shadow-lg shadow-black/25 transition-transform duration-150 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
      >
        <WhatsAppOfficialIcon className="w-12 h-12" />
      </a>

      {/* Interactive Modals */}
      <RentalModal
        isOpen={rentalModalOpen}
        onClose={() => setRentalModalOpen(false)}
        motorcycles={allMotorcycles}
        initialMotorcycleId={selectedBikeForModal}
        initialHotelId={selectedHotelIdForModal}
        initialLuggageDetails={initialLuggageForRental}
        onConfirmBooking={handleConfirmRental}
        onOpenLegal={(tab) => {
          setLegalTab(tab);
          setLegalModalOpen(true);
        }}
      />

      <ThankYouReservationModal
        booking={thankYouBooking}
        onClose={() => setThankYouBooking(null)}
      />

      <LegalModal
        isOpen={legalModalOpen}
        activeTab={legalTab}
        onChangeTab={setLegalTab}
        onClose={() => setLegalModalOpen(false)}
      />

      <BookingsAdminModal
        isOpen={adminBookingsOpen}
        activeSection={adminSectionTab}
        onChangeSection={setAdminSectionTab}
        onLaunchLiveHeatmap={(deviceFilter, points) => {
          setAdminBookingsOpen(false);
          setLiveHeatmap({ open: true, deviceFilter, points });
        }}
        onClose={() => {
          setAdminBookingsOpen(false);
          if (
            typeof window !== 'undefined' &&
            (window.location.pathname.toLowerCase() === '/gestion' ||
              window.location.hash.toLowerCase() === '#gestion')
          ) {
            window.history.replaceState(null, '', '/');
          }
        }}
      />

      <LiveHeatmapOverlay
        isOpen={liveHeatmap.open}
        points={liveHeatmap.points}
        initialDeviceFilter={liveHeatmap.deviceFilter}
        onBackToPanel={() => {
          setLiveHeatmap((prev) => ({ ...prev, open: false }));
          setAdminSectionTab('heatmap');
          setAdminBookingsOpen(true);
        }}
        onCloseAll={() => {
          setLiveHeatmap((prev) => ({ ...prev, open: false }));
        }}
      />

      <LuggageShippingModal
        isOpen={luggageModalOpen}
        mode="standalone"
        initialDetails={defaultStandaloneLuggage}
        onClose={() => setLuggageModalOpen(false)}
        onConfirmStandalone={handleConfirmLuggageStandalone}
        onOpenRentalWithLuggage={openRentalWithLuggage}
      />

      <EventsModal
        isOpen={eventsModalOpen}
        onClose={() => setEventsModalOpen(false)}
        motorcycles={allMotorcycles}
        initialEventType={selectedEventTypeForModal}
        initialDurationId={selectedEventDurationForModal}
        onConfirmEvent={handleConfirmEvent}
      />

      <MotorcycleDetailModal
        motorcycle={detailBikeModal}
        initialPhotoIndex={activeBikePhotoIdx}
        onClose={() => setDetailBikeModal(null)}
        onReserve={(bikeId) => openRentalForBike(bikeId)}
      />

      {/* Photo Lightbox (Events & Hotels) with modal thumbnails */}
      {lightboxPhoto && (() => {
        const modalPhotos = lightboxPhoto.photos && lightboxPhoto.photos.length > 0
          ? lightboxPhoto.photos
          : [{ src: lightboxPhoto.src, alt: lightboxPhoto.alt, caption: lightboxPhoto.caption }];
        const currentModalIdx = (lightboxPhoto.activeIndex ?? 0) % modalPhotos.length;
        const currentModalPhoto = modalPhotos[currentModalIdx];

        const selectModalPhoto = (nextIdx: number) => {
          const normalized = (nextIdx + modalPhotos.length) % modalPhotos.length;
          const next = modalPhotos[normalized];
          setLightboxPhoto((prev) =>
            prev
              ? {
                  ...prev,
                  src: next.src,
                  alt: next.alt,
                  caption: next.caption,
                  activeIndex: normalized,
                }
              : null
          );
          if (lightboxPhoto.hotelId) {
            setActiveHotelPhotoById((prev) => ({
              ...prev,
              [lightboxPhoto.hotelId as string]: normalized,
            }));
          }
        };

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/85 backdrop-blur-md p-4 sm:p-8"
            role="dialog"
            aria-modal="true"
            aria-label={lightboxPhoto.categoryTitle}
            onClick={() => setLightboxPhoto(null)}
          >
            <div
              className="relative w-full max-w-4xl rounded-2xl bg-[#181716] border border-white/15 overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                aria-label="Cerrar vista ampliada"
                className="absolute top-4 right-4 z-10 h-10 w-10 rounded-full bg-[#141413]/80 hover:bg-[#141413] text-[#FDF7E5] flex items-center justify-center border border-white/15 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              {modalPhotos.length > 1 && (
                <span className="absolute top-4 left-4 z-10 px-3 py-1 rounded-full bg-[#141413]/80 text-[#FDF7E5] text-xs font-mono tabular-nums border border-white/15">
                  {currentModalIdx + 1} / {modalPhotos.length}
                </span>
              )}

              <div
                className={`relative max-h-[64vh] flex items-center justify-center overflow-hidden ${
                  currentModalPhoto.fullFrame ? 'bg-white p-6 sm:p-10' : 'bg-[#141413]'
                }`}
              >
                <SafeImage
                  src={currentModalPhoto.src}
                  alt={currentModalPhoto.alt}
                  className="w-full max-h-[64vh] object-contain"
                />

                {!lightboxPhoto.hideWatermark && !lightboxPhoto.hotelId && (
                  <PhotoWatermark className="bottom-3 right-3 sm:bottom-4 sm:right-4 w-20 sm:w-24" />
                )}

                {modalPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => selectModalPhoto(currentModalIdx - 1)}
                      aria-label="Foto anterior"
                      className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-[#141413]/75 hover:bg-[#141413] text-[#FDF7E5] flex items-center justify-center border border-white/15 backdrop-blur-sm transition-colors"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => selectModalPhoto(currentModalIdx + 1)}
                      aria-label="Foto siguiente"
                      className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-[#141413]/75 hover:bg-[#141413] text-[#FDF7E5] flex items-center justify-center border border-white/15 backdrop-blur-sm transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              {modalPhotos.length > 1 && (
                <div className="px-5 pt-3.5 pb-1 flex items-center gap-2 overflow-x-auto bg-[#181716] border-t border-white/10">
                  {modalPhotos.map((photo, idx) => {
                    const isActive = idx === currentModalIdx;
                    return (
                      <button
                        key={`${photo.src.slice(0, 48)}-${idx}`}
                        type="button"
                        onClick={() => selectModalPhoto(idx)}
                        aria-label={`Ver ${photo.caption}`}
                        title={photo.caption}
                        className={`relative w-16 h-11 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                          isActive
                            ? 'border-[#E5B88B] opacity-100'
                            : 'border-white/10 opacity-55 hover:opacity-95'
                        }`}
                      >
                        <SafeImage
                          src={photo.src}
                          alt={photo.alt}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/10">
                <div>
                  {(() => {
                    const lightboxHotel = lightboxPhoto.hotelId
                      ? getHotelById(lightboxPhoto.hotelId)
                      : undefined;
                    if (!lightboxHotel) {
                      return (
                        <p className="text-xs font-medium text-[#E5B88B]">
                          {lightboxPhoto.categoryTitle}
                        </p>
                      );
                    }
                    return (
                      <a
                        href={getHotelBookingUrl(lightboxHotel)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Reservar fechas en ${lightboxHotel.name}`}
                        className="hotel-name-link text-sm font-semibold text-[#E5B88B] hover:text-white"
                      >
                        {lightboxHotel.name}
                      </a>
                    );
                  })()}
                  <p className="text-sm text-[#FDF7E5] mt-1">{currentModalPhoto.caption}</p>
                </div>
                {lightboxPhoto.ctaLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      const typeToBook = lightboxPhoto.eventTypeValue;
                      const hotelId = lightboxPhoto.hotelId;
                      setLightboxPhoto(null);
                      if (hotelId) {
                        openRentalWithHotel(hotelId);
                      } else if (typeToBook) {
                        openEventsForType(typeToBook);
                      } else {
                        openRentalForBike(firstAvailableBike?.id || null);
                      }
                    }}
                    className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#141413]/55 hover:bg-[#141413]/85 text-[#FF7A1F] hover:text-[#FF8C38] border border-[#FF6400]/45 hover:border-[#FF6400]/80 backdrop-blur-md shadow-[0_4px_14px_rgba(0,0,0,0.28)] text-xs font-semibold inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0"
                  >
                    <span>{lightboxPhoto.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
