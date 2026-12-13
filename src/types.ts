export type Province = 'Alicante' | 'Valencia' | 'Murcia';
export type HotelProvince = 'Alicante' | 'Murcia' | 'Valencia' | 'Granada' | 'Almería' | 'Albacete';

export interface MotorcyclePhoto {
  src: string;
  alt: string;
  caption: string;
  imageClassName?: string;
  fullFrame?: boolean;
  isSample?: boolean;
}

export interface Motorcycle {
  id: string;
  brand: string;
  model: string;
  year: number;
  displacementCc: number;
  seats: 1 | 2;
  province: Province;
  dailyRateEur: number;
  image: string;
  imageClassName?: string;
  fullFrame?: boolean;
  gallery?: MotorcyclePhoto[];
  summary: string;
  detailedDescription?: string;
  highlights: string[];
  specs?: { label: string; value: string }[];
  ownerName?: string;
  isCommunityBike?: boolean;
  availability?: 'available' | 'coming-soon';
  pricingMode?: 'weekday-tiered' | 'flat';
  rateMultiplier?: number;
}

export interface HotelPhoto {
  src: string;
  alt: string;
  caption: string;
}

export interface HotelOption {
  id: string;
  province: HotelProvince;
  name: string;
  city: string;
  category: string;
  nightlyRateEur: number;
  image: string;
  images: HotelPhoto[];
  parkingNote: string;
  description: string;
  officialUrl: string;
  bookingUrl?: string;
}

export type SafetyGearCategory = 'cascos' | 'equipamiento';

export interface SafetyGearItem {
  id: string;
  category: SafetyGearCategory;
  name: string;
  subtitle: string;
  experiencePriceEur: number;
  image: string;
  backImage?: string;
  sizes: string[];
}

export interface SelectedGearEntry {
  itemId: string;
  quantity: number;
  size: string;
}

export type LuggageOptionId = 'none' | 'one-way' | 'round-trip';
export type LuggageWeightId = '10kg' | '20kg' | '30kg';
export type LuggageDestinationType = 'partner' | 'external';
export type HotelSelectionMode = 'partner' | 'own' | 'none';

export interface LuggageOption {
  id: LuggageOptionId;
  label: string;
  subtitle: string;
  flatRateEur: number;
}

export interface LuggagePackageTier {
  id: LuggageWeightId;
  weightKg: 10 | 20 | 30;
  label: string;
  subtitle: string;
  oneWayPriceEur: number;
  roundTripPriceEur: number;
  recommended?: boolean;
  badgeLabel?: string;
  dimensionsHint: string;
}

export interface LuggageShippingDetails {
  weightId: LuggageWeightId;
  tripType: 'one-way' | 'round-trip';
  destinationType: LuggageDestinationType;
  partnerProvince: HotelProvince;
  partnerHotelId: string;
  externalHotelName: string;
  externalHotelAddress: string;
  pickupContactName: string;
  pickupContactPhone: string;
  pickupAddress: string;
  pickupPostalCode: string;
  pickupCity: string;
  pickupDate: string;
  pickupTimeSlot: string;
  hotelDeliveryDate: string;
  returnPickupDate?: string;
  returnPickupTimeSlot?: string;
  packageNotes: string;
}

export interface UploadedDocumentRef {
  fileName: string;
  fileType: string;
  sizeKb: number;
}

export interface BookingDocumentation {
  driverDniFront?: UploadedDocumentRef;
  driverDniBack?: UploadedDocumentRef;
  driverLicense?: UploadedDocumentRef;
  hasCompanion: boolean;
  companionName?: string;
  companionDniFront?: UploadedDocumentRef;
  companionDniBack?: UploadedDocumentRef;
}

export type PaymentMethod = 'bizum' | 'paypal' | 'transfer';
export type BookingManagementStatus =
  | 'pendiente-verificacion'
  | 'pago-verificado'
  | 'documentacion-verificada'
  | 'completada'
  | 'cancelada';
export type EmailDeliveryStatus = 'sent' | 'pending_smtp_config' | 'failed';

export interface RentalBooking {
  id: string;
  createdAt: string;
  motorcycleId: string;
  motorcycleName: string;
  startDate: string;
  endDate: string;
  pickupTime?: string;
  returnTime?: string;
  days: number;
  selectedGearItems: SelectedGearEntry[];
  complimentaryPackIncluded?: boolean;
  gearTotalEur: number;
  hotelMode?: HotelSelectionMode;
  includeHotel: boolean;
  hotelProvince?: HotelProvince;
  hotelId?: string;
  hotelName?: string;
  hotelReservationConfirmed?: boolean;
  ownHotelName?: string;
  ownHotelAddress?: string;
  nights: number;
  luggageOptionId: LuggageOptionId;
  luggageWeightId?: LuggageWeightId;
  luggagePriceEur?: number;
  luggageDestinationType?: LuggageDestinationType;
  luggageHotelName?: string;
  luggageAddress?: string;
  luggageShipping?: LuggageShippingDetails;
  documentation?: BookingDocumentation;
  contractAccepted: boolean;
  paymentMethod?: PaymentMethod;
  paymentReference?: string;
  managementStatus?: BookingManagementStatus;
  emailStatus?: EmailDeliveryStatus;
  emailStatusNote?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  licenseNumber: string;
  totalEur: number;
}

export interface LuggageShipmentBooking {
  id: string;
  createdAt: string;
  shipping: LuggageShippingDetails;
  destinationHotelName: string;
  destinationAddress: string;
  totalEur: number;
}

export type EventServiceMode = 'static' | 'with-rider';
export type EventDurationId = 'half-day' | 'full-day' | 'weekend';

export interface EventPackage {
  id: EventDurationId;
  label: string;
  hoursLabel: string;
  basePriceEur: number;
  riderSupplementEur: number;
  allowanceDays: number;
}

export interface EventBooking {
  id: string;
  createdAt: string;
  motorcycleId: string;
  motorcycleName: string;
  mode: EventServiceMode;
  durationId: EventDurationId;
  includeTransportVan?: boolean;
  pilotAllowanceEur?: number;
  travelSurchargeEur?: number;
  specialRequestNotes?: string;
  eventDate: string;
  province: Province;
  venue: string;
  eventType: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  totalEur: number;
}

export type BookingCompletionStage = 'completada' | 'no-completada';

export interface StoredReservationRecord {
  id: string;
  kind: 'rental' | 'event' | 'luggage' | 'owner';
  completionStage?: BookingCompletionStage;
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
  managementStatus: BookingManagementStatus;
  emailStatus: EmailDeliveryStatus;
  summaryText: string;
  notes?: string;
  photos?: Array<{ name: string; dataUrl: string }>;
}

export interface CollaboratorPartner {
  id: string;
  name: string;
  categoryLabel: string;
  location: string;
  logoSrc: string;
  logoClassName?: string;
  officialUrl: string;
}

export interface ReviewRatings {
  experiencia: number;
  entrega: number;
  limpieza: number;
  comunicacion: number;
}

export interface ReviewPhoto {
  name: string;
  dataUrl: string;
  imageClassName?: string;
}

export interface MotorcycleReview {
  id: string;
  createdAt: string;
  authorName: string;
  routeLabel?: string;
  ratings: ReviewRatings;
  overallRating: number;
  comment: string;
  photos?: ReviewPhoto[];
}
