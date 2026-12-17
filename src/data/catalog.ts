import {
  CollaboratorPartner,
  EventPackage,
  HotelOption,
  HotelProvince,
  LuggageOption,
  LuggagePackageTier,
  LuggageWeightId,
  Motorcycle,
  MotorcycleReview,
  Province,
  SafetyGearItem,
  SelectedGearEntry,
} from '../types';

export const PROVINCES: Province[] = ['Alicante', 'Valencia', 'Murcia'];
export const HOTEL_PROVINCES: HotelProvince[] = ['Alicante', 'Murcia', 'Valencia', 'Granada', 'Almería', 'Albacete'];

export const MAX_DAYS_WITHOUT_DEPOSIT = 5;
export const LONG_RENTAL_DEPOSIT_EUR = 300;

export const calculateRentalDepositEur = (rentalDays: number): number =>
  rentalDays > MAX_DAYS_WITHOUT_DEPOSIT ? LONG_RENTAL_DEPOSIT_EUR : 0;

export const formatEurAmount = (amount: number): string => {
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace(/\.00$/, '').replace('.', ',');
};

export const getMotorcycleDayPriceEur = (
  bike: Motorcycle,
  isoDate: string,
  isEscapada = false
): number => {
  if (bike.pricingMode !== 'weekday-tiered') {
    return bike.dailyRateEur;
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const dateObj = new Date(y, (m || 1) - 1, d || 1);
  const dow = dateObj.getDay(); // 0=Dom, 1=Lun .. 5=Vie, 6=Sáb
  const isWeekend = dow === 0 || dow === 6;
  const baseEur = isEscapada ? (isWeekend ? 75 : 60) : isWeekend ? 60 : 50;
  const multiplier = bike.rateMultiplier ?? 1;
  return Math.round(baseEur * multiplier * 100) / 100;
};

export const INITIAL_MOTORCYCLES: Motorcycle[] = [
  {
    id: 'hd-iron-883',
    brand: 'Harley-Davidson',
    model: 'Iron 883',
    year: 2019,
    displacementCc: 883,
    seats: 2,
    province: 'Alicante',
    dailyRateEur: 50,
    pricingMode: 'weekday-tiered',
    rateMultiplier: 1,
    image: '/assets/aistudio/IMG_3846_01d7837e.jpg',
    imageClassName: 'object-[50%_84%]',
    fullFrame: false,
    gallery: [
      {
        src: '/assets/aistudio/IMG_3846_01d7837e.jpg',
        alt: 'Harley-Davidson Iron 883 custom blanco marfil frente al mar y el horizonte de Benidorm al atardecer',
        caption: 'Harley-Davidson Iron 883 · Costa de Benidorm al atardecer',
        imageClassName: 'object-[50%_84%]',
        fullFrame: true,
        isSample: false,
      },
      {
        src: '/assets/aistudio/4410A1E0-AD9C-48C2-922B-E26D66F03587_bfaaa295.PNG',
        alt: 'Harley-Davidson Iron 883 frente al mar y el skyline de Benidorm de día',
        caption: 'Harley-Davidson Iron 883 · Paseo marítimo de Benidorm',
        imageClassName: 'object-[50%_70%]',
        fullFrame: true,
        isSample: false,
      },
      {
        src: '/assets/aistudio/C43A36CD-AA5B-4563-B1A8-0A4147598516_7e1bd637.jpg',
        alt: 'Harley-Davidson Iron 883 en carretera de interior entre almendros y sierra de Alicante',
        caption: 'Harley-Davidson Iron 883 · Ruta entre almendros y sierra de Alicante',
        imageClassName: 'object-[50%_84%]',
        fullFrame: true,
        isSample: false,
      },
      {
        src: '/assets/aistudio/48B676E8-1230-431B-95F1-19696C94DD62_36c59ff9.jpg',
        alt: 'Harley-Davidson Iron 883 custom blanco marfil en puerto de montaña de Alicante con neumáticos de banda blanca',
        caption: 'Harley-Davidson Iron 883 · Puerto de montaña en Alicante',
        imageClassName: 'object-[50%_84%]',
        fullFrame: true,
        isSample: false,
      },
    ],
    summary:
      'Arrancar su motor Evolution V-Twin de 883 cc es desconectar del reloj desde el primer golpe de gas. Su pulso grave vibra con nobleza bajo el asiento y empuja con par contundente desde abajo, transmitiendo una conexión directa y auténtica con el asfalto.\n\nBaja, equilibrada y sorpresivamente ágil, invita a trazar sin prisas tanto paseos frente al Mediterráneo como carreteras de interior y puertos de montaña, disfrutando cada kilómetro con una postura natural y relajada.\n\nPreparada a mano con depósito blanco marfil, neumáticos de banda blanca, escapes encintados y asiento doble en cuero camel con respaldo sissy bar, es una pieza única para vivir una escapada inolvidable solo o en pareja.',
    detailedDescription:
      'Subirse a nuestra Harley-Davidson Iron 883 es desconectar del reloj desde el primer golpe de gas. El característico pulso grave de su V-Twin Evolution de 883 cc vibra con nobleza al ralentí y empuja con par contundente desde abajo, transmitiendo una conexión directa y mecánica con el asfalto.\n\nSu postura baja, el centro de gravedad equilibrado y el manillar ancho invitan a trazar con aplomo tanto paseos frente al mar como puertos de montaña por Alicante, Valencia, Murcia, Granada, Almería o Albacete.\n\nPreparada a mano con depósito blanco marfil, neumáticos de banda blanca, escapes encintados, retrovisores invertidos y un cómodo asiento doble en cuero camel con respaldo alto sissy bar, está pensada para disfrutar el camino sin prisas —solo o en pareja— atrayendo todas las miradas en cada mirador, escapada o reportaje.',
    highlights: [
      'Motor Evolution V-Twin 883 cc',
      'Neumáticos banda blanca y llantas negras',
      'Depósito marfil y escapes encintados',
      'Asiento doble cuero camel con respaldo sissy bar',
      'Ideal para escapadas en pareja o en solitario',
      'Disponible también para bodas VIP y sesiones',
    ],
    specs: [
      { label: 'Motor', value: 'Evolution V-Twin 883 cc · Inyección' },
      { label: 'Plazas', value: '2 plazas homologadas con respaldo' },
      { label: 'Acabado', value: 'Custom marfil · Banda blanca · Cuero camel' },
      { label: 'Base operativa', value: 'Alicante (rutas hacia Valencia, Murcia, Granada, Almería y Albacete)' },
      { label: 'Permiso', value: 'Carnet A / A2 vigente (+2 años)' },
      { label: 'Fianza / Franquicia', value: '900 € · Depósito lleno en devolución' },
    ],
    availability: 'available',
  },
];

export const RECOMMENDED_HOTELS: HotelOption[] = [
  {
    id: 'hotel-alicante-capricho',
    province: 'Alicante',
    name: 'Boutique Hotel El Capricho',
    city: 'Benialí, La Vall de Gallinera (Alicante)',
    category: 'Hotel Rural Boutique · Adults Only',
    nightlyRateEur: 130,
    image: '/assets/hotels/capricho/spa3.png',
    images: [
      {
        src: '/assets/hotels/capricho/spa3.png',
        alt: 'Spa privado en cueva abovedada del Boutique Hotel El Capricho',
        caption: 'Spa privado en gruta de piedra iluminado con velas',
      },
      {
        src: '/assets/hotels/capricho/hab1.png',
        alt: 'Fachada y patio nocturno del Boutique Hotel El Capricho en Benialí',
        caption: 'Antigua almazara y patio ajardinado al atardecer',
      },
      {
        src: '/assets/hotels/capricho/spa1.jpg',
        alt: 'Zona termal íntima con velas del spa privado en El Capricho',
        caption: 'Baño termal privado para uso exclusivo tras la ruta',
      },
      {
        src: '/assets/hotels/capricho/gal4.jpg',
        alt: 'Habitación boutique con vigas de madera en El Capricho',
        caption: 'Dormitorio boutique con techos de vigas vistas',
      },
      {
        src: '/assets/hotels/capricho/hab4.png',
        alt: 'Salón de piedra natural y terraza de descanso en El Capricho',
        caption: 'Terraza y rincón de piedra en la Vall de Gallinera',
      },
    ],
    parkingNote: 'Zona tranquila de estacionamiento junto a la antigua almazara',
    description:
      'Antigua almazara histórica restaurada de solo 7 habitaciones entre montañas y cerezos en la Vall de Gallinera. Patio ajardinado de jazmines, terraza panorámica y spa privado subterráneo en gruta.',
    officialUrl: 'https://www.hotelcapricho.com',
    bookingUrl:
      'https://boutique-hotel-spa-el-capricho.w.mytourist.cloud/es/availability',
  },
  {
    id: 'hotel-alicante-vivood',
    province: 'Alicante',
    name: 'VIVOOD Landscape Hotel',
    city: 'Benimantell, Valle de Guadalest (Alicante)',
    category: 'Landscape Hotel · Adults Only',
    nightlyRateEur: 165,
    image: '/assets/hotels/vivood/6_exterior.jpg',
    images: [
      {
        src: '/assets/hotels/vivood/6_exterior.jpg',
        alt: 'Villas de diseño integradas en la montaña en VIVOOD Landscape Hotel',
        caption: 'Villas de arquitectura negra integradas en el Valle de Guadalest',
      },
      {
        src: '/assets/hotels/vivood/2_villa_premium.webp',
        alt: 'Villa privada con piscina infinity mirando a las montañas de Guadalest',
        caption: 'Villa premium con infinity pool climatizada privada',
      },
      {
        src: '/assets/hotels/vivood/1_pool_suite.webp',
        alt: 'Pool Suite con jacuzzi exterior privado y hamacas en VIVOOD',
        caption: 'Terraza privada de Pool Suite con jacuzzi panorámico',
      },
      {
        src: '/assets/hotels/vivood/4_suite.webp',
        alt: 'Suite panorámica acristalada suspendida sobre la ladera',
        caption: 'Suite panorámica suspendida frente al acantilado',
      },
      {
        src: '/assets/hotels/vivood/3_spa_night.webp',
        alt: 'Espacio spa acristalado al anochecer en VIVOOD Guadalest',
        caption: 'Circuito spa acristalado en plena naturaleza',
      },
      {
        src: '/assets/hotels/vivood/5_panoramico.webp',
        alt: 'Restaurante panorámico entre pinos en VIVOOD Landscape Hotel',
        caption: 'Restaurante acristalado entre pinares del Guadalest',
      },
    ],
    parkingNote: 'Aparcamiento privado vigilado con acceso directo en carretera CV-70',
    description:
      'Icono del diseño sostenible Adults Only en el Valle de Guadalest. Villas independientes de madera negra y cristal suspendidas sobre el paisaje, piscina infinity y circuito spa en mitad de la sierra.',
    officialUrl: 'https://vivood.com',
    bookingUrl: 'https://reservas.vivood.com/',
  },
  {
    id: 'hotel-alicante-fontanelles',
    province: 'Alicante',
    name: 'Hotel Rural Mas Fontanelles',
    city: 'Biar, Sierra de Mariola (Alicante)',
    category: 'Masía Histórica s. XVIII · Relax Rural',
    nightlyRateEur: 120,
    image: '/assets/hotels/fontanelles/6_fachada.jpg',
    images: [
      {
        src: '/assets/hotels/fontanelles/6_fachada.jpg',
        alt: 'Vista aérea al atardecer de la masía de piedra Mas Fontanelles en Biar',
        caption: 'Masía histórica de 1760 rodeada de olivos y monte mediterráneo',
      },
      {
        src: '/assets/hotels/fontanelles/5_piscina2.jpg',
        alt: 'Piscina de agua salada iluminada al anochecer entre pinos en Mas Fontanelles',
        caption: 'Piscina de agua salada iluminada al caer la noche',
      },
      {
        src: '/assets/hotels/fontanelles/1_piscina.jpg',
        alt: 'Zona de solárium y piscina rodeada de pinares en Biar',
        caption: 'Solárium entre pinos altos en la Sierra de Biar',
      },
      {
        src: '/assets/hotels/fontanelles/3_jardin.jpg',
        alt: 'Patio ajardinado de piedra y sombra natural en Mas Fontanelles',
        caption: 'Jardín interior de piedra y mesas al aire libre',
      },
      {
        src: '/assets/hotels/fontanelles/2_habitacion.jpg',
        alt: 'Habitación rústica con altillo de madera y vigas vista en Mas Fontanelles',
        caption: 'Dormitorio rústico con altillo y vigas de madera',
      },
      {
        src: '/assets/hotels/fontanelles/4_salon.jpg',
        alt: 'Salón cálido con ventanales al campo en Mas Fontanelles',
        caption: 'Salón común de lectura con ventanal a los olivares',
      },
    ],
    parkingNote: 'Amplio aparcamiento privado dentro de finca cerrada de 40 hectáreas',
    description:
      'Masía alicantina del siglo XVIII restaurada en una finca privada de 40 hectáreas entre Biar y Banyeres de Mariola. Piscina de agua salada entre pinares, silencio absoluto y carreteras de curvas junto a la puerta.',
    officialUrl: 'https://masfontanelles.com',
    bookingUrl: 'https://via.eviivo.com/MasFontanelles',
  },
  {
    id: 'hotel-alicante-abaco',
    province: 'Alicante',
    name: 'Hotel Ábaco Altea',
    city: 'Altea, Casco Antiguo (Alicante)',
    category: 'Hotel Boutique · Antigua Panadería s. XVIII',
    nightlyRateEur: 95,
    image: '/assets/hotels/abaco/2_salon.jpg',
    images: [
      {
        src: '/assets/hotels/abaco/2_salon.jpg',
        alt: 'Fachada blanca tradicional del Hotel Ábaco en el casco antiguo de Altea',
        caption: 'Antigua panadería del siglo XVIII en el casco antiguo de Altea',
      },
      {
        src: '/assets/hotels/abaco/3_terraza.jpg',
        alt: 'Terraza lounge en la azotea del Hotel Ábaco bajo pérgola con vistas a Altea',
        caption: 'Terraza panorámica en la azotea sobre los tejados de Altea',
      },
      {
        src: '/assets/hotels/abaco/5_suite.jpg',
        alt: 'Habitación boutique luminosa con pared de piedra y balcón francés en Hotel Ábaco Altea',
        caption: 'Suite luminosa con cabecero de piedra natural y balcón',
      },
      {
        src: '/assets/hotels/abaco/1_portada.jpg',
        alt: 'Salón principal de muros de piedra y decoración mediterránea en Hotel Ábaco Altea',
        caption: 'Salón principal con paredes de piedra y diseño mediterráneo',
      },
      {
        src: '/assets/hotels/abaco/6_detalle.jpg',
        alt: 'Detalle del dormitorio con piedra vista y apliques dorados en Hotel Ábaco Altea',
        caption: 'Detalles artesanales de piedra vista y lino natural',
      },
      {
        src: '/assets/hotels/abaco/4_habitacion.jpg',
        alt: 'Zona chill-out exterior en la terraza del Hotel Ábaco Altea',
        caption: 'Rincón chill-out en la terraza al atardecer',
      },
    ],
    parkingNote: 'Parking cercano sujeto a reserva previa (acceso Camí de L\'Horta)',
    description:
      'Antigua panadería del siglo XVIII transformada en hotel boutique con carácter en el corazón de Altea. Habitaciones de autor con muros de piedra natural, terraza solárium sobre el casco antiguo y entorno ideal junto a la costa de Marina Baixa y la sierra de Bernia.',
    officialUrl: 'https://www.hotelabaco.es',
    bookingUrl: 'https://www.hotelabaco.es/reservar.html',
  },
  {
    id: 'hotel-murcia-parador-lorca',
    province: 'Murcia',
    name: 'Parador de Lorca — Fortaleza del Sol',
    city: 'Lorca, Castillo de Lorca (Murcia)',
    category: '4 Estrellas Superior · Spa & Castillo',
    nightlyRateEur: 75,
    image: '/assets/hotels/lorca/dusk.jpg',
    images: [
      {
        src: '/assets/hotels/lorca/dusk.jpg',
        alt: 'Parador de Lorca iluminado en la hora azul junto a las ruinas arqueológicas',
        caption: 'Fortaleza del Sol iluminada al atardecer dentro del Castillo de Lorca',
      },
      {
        src: '/assets/hotels/lorca/terrace.jpg',
        alt: 'Terraza exterior iluminada al anochecer frente al horizonte murciano',
        caption: 'Terraza panorámica nocturna sobre la ciudad y la sierra',
      },
      {
        src: '/assets/hotels/lorca/pool.jpg',
        alt: 'Piscina climatizada interior acristalada con vistas a la montaña en Parador de Lorca',
        caption: 'Piscina climatizada interior acristalada con vistas al valle',
      },
      {
        src: '/assets/hotels/lorca/castle.jpg',
        alt: 'Vista general del Parador de Lorca entre murallas y yacimiento histórico',
        caption: 'Entorno histórico y murallas del Castillo de Lorca',
      },
      {
        src: '/assets/hotels/lorca/room.jpg',
        alt: 'Habitación luminosa del Parador de Lorca con ventanal al paisaje',
        caption: 'Habitación superior con gran ventanal al valle',
      },
      {
        src: '/assets/hotels/lorca/restaurant.jpg',
        alt: 'Restaurante Helios con techo geométrico de diseño en Parador de Lorca',
        caption: 'Restaurante gastronómico Helios de diseño arquitectónico',
      },
    ],
    parkingNote: 'Aparcamiento subterráneo cerrado exclusivo para huéspedes',
    description:
      'Enclavado dentro del recinto histórico de la Fortaleza del Sol, destaca por su piscina climatizada acristalada sobre el valle, spa, terraza panorámica al atardecer y acceso directo a Sierra Espuña y la costa de Águilas.',
    officialUrl: 'https://paradores.es/es/parador-de-lorca',
    bookingUrl: 'https://paradores.es/es/parador-de-lorca',
  },
  {
    id: 'hotel-murcia-aledo',
    province: 'Murcia',
    name: 'Hotel El Mirador de Aledo',
    city: 'Aledo, Sierra Espuña (Murcia)',
    category: 'Hotel Boutique Rural · Montaña',
    nightlyRateEur: 90,
    image: '/assets/hotels/aledo/9.png',
    images: [
      {
        src: '/assets/hotels/aledo/9.png',
        alt: 'Fachada y palmeras del Hotel El Mirador de Aledo con Sierra Espuña al fondo',
        caption: 'Casona boutique al atardecer frente a Sierra Espuña',
      },
      {
        src: '/assets/hotels/aledo/10.jpg',
        alt: 'Piscina panorámica al atardecer en El Mirador de Aledo sobre el valle del Guadalentín',
        caption: 'Piscina infinity mirando al valle del Guadalentín',
      },
      {
        src: '/assets/hotels/aledo/8.png',
        alt: 'Terraza con mesa servida y vistas directas a los riscos de Sierra Espuña',
        caption: 'Terraza mirador para cenar frente a las montañas',
      },
      {
        src: '/assets/hotels/aledo/11.png',
        alt: 'Panorámica dorada sobre los picos de Sierra Espuña desde Aledo',
        caption: 'Puesta de sol sobre el Parque Regional de Sierra Espuña',
      },
      {
        src: '/assets/hotels/aledo/4.jpg',
        alt: 'Habitación doble luminosa de estilo actual en El Mirador de Aledo',
        caption: 'Dormitorio exterior luminoso y acogedor',
      },
      {
        src: '/assets/hotels/aledo/7.jpg',
        alt: 'Salón privado de Junior Suite abuhardillada en El Mirador de Aledo',
        caption: 'Salón de Junior Suite abuhardillada para mayor amplitud',
      },
    ],
    parkingNote: 'Parking privado en el propio recinto junto a la subida de Sierra Espuña',
    description:
      'Alojamiento íntimo en lo alto de Aledo con vistas directas al Parque Regional de Sierra Espuña y el valle del Guadalentín. Piscina mirador al atardecer y punto de partida privilegiado para curvas de alta montaña.',
    officialUrl: 'https://www.miradordealedo.com',
    bookingUrl: 'https://direct-book.com/properties/hotelmiradordealedodirect',
  },
  {
    id: 'hotel-valencia-serra-nature',
    province: 'Valencia',
    name: 'Hotel Boutique Serra Nature',
    city: 'Serra, Sierra Calderona (Valencia)',
    category: 'Adults Only · Eco Smart Villas',
    nightlyRateEur: 150,
    image: '/assets/hotels/serra/4.jpg',
    images: [
      {
        src: '/assets/hotels/serra/4.jpg',
        alt: 'Terraza al anochecer con piscina privada en Hotel Boutique Serra Nature',
        caption: 'Terraza lounge con piscina privada frente a la Sierra Calderona',
      },
      {
        src: '/assets/hotels/serra/5.jpg',
        alt: 'Suite acristalada iluminada de noche abriendo a la piscina privada y pinar',
        caption: 'Villa iluminada al anochecer con salida directa al baño',
      },
      {
        src: '/assets/hotels/serra/2.jpg',
        alt: 'Dormitorio de diseño en Serra Nature con ventanal a cama balinesa y piscina',
        caption: 'Suite Eco Villa con ventanal panorámico y cama balinesa',
      },
      {
        src: '/assets/hotels/serra/8.jpg',
        alt: 'Cabecero artesanal verde bosque y ventanal al pinar de Serra Calderona',
        caption: 'Interiorismo natural abierto al Parque Natural',
      },
      {
        src: '/assets/hotels/serra/6.jpg',
        alt: 'Puesta de sol dorada desde la terraza privada sobre la Sierra Calderona',
        caption: 'Atardecer dorado sobre las crestas de la Calderona',
      },
      {
        src: '/assets/hotels/serra/10.jpg',
        alt: 'Piscina plunge privada de hormigón visto y solárium en Serra Nature',
        caption: 'Piscina plunge privada de diseño arquitectónico',
      },
    ],
    parkingNote: 'Estacionamiento privado dentro del complejo junto al puerto del Garbí',
    description:
      'Exclusivas Eco Smart Villas Adults Only inmersas en el Parque Natural de la Sierra Calderona, a los pies del mítico puerto del Garbí. Piscina privada en cada villa, terrazas panorámicas y privacidad total.',
    officialUrl: 'https://serranature.com',
    bookingUrl: 'https://booking.serranature.com/?code=9927960',
  },
  {
    id: 'hotel-valencia-casa-sibarita',
    province: 'Valencia',
    name: 'Hotel Boutique Casa Sibarita',
    city: 'Rafelguaraf, La Ribera Alta (Valencia)',
    category: 'Casa Señorial Boutique · Piscina & Gastronomía',
    nightlyRateEur: 90,
    image: '/assets/hotels/sibarita/1_260398.jpg',
    images: [
      {
        src: '/assets/hotels/sibarita/1_260398.jpg',
        alt: 'Patio ajardinado con piscina exterior y tumbonas en Casa Sibarita Rafelguaraf',
        caption: 'Patio ajardinado con piscina exterior y solárium entre muros de piedra',
      },
      {
        src: '/assets/hotels/sibarita/2_260400.jpg',
        alt: 'Entrada tradicional con puertas valencianas abiertas hacia el patio y piscina de Casa Sibarita',
        caption: 'Acceso tradicional valenciano abierto al jardín y zona de piscina',
      },
      {
        src: '/assets/hotels/sibarita/3_260416.jpg',
        alt: 'Salón comedor de casa señorial con suelos hidráulicos originales y vigas vistas en Casa Sibarita',
        caption: 'Salón comedor señorial con mosaico hidráulico original y vigas vistas',
      },
      {
        src: '/assets/hotels/sibarita/4_260406.jpg',
        alt: 'Habitación doble luminosa con cabecero de ratán y terraza privada frente a la piscina',
        caption: 'Habitación doble luminosa con salida a terraza privada',
      },
      {
        src: '/assets/hotels/sibarita/5_260404.jpg',
        alt: 'Dormitorio acogedor con contraventanas de madera y techos altos en Casa Sibarita',
        caption: 'Dormitorio de estética mediterránea pensado para el descanso',
      },
      {
        src: '/assets/hotels/sibarita/6_260402.jpg',
        alt: 'Desayuno artesanal con fruta fresca y repostería en el patio de Casa Sibarita',
        caption: 'Desayuno artesanal al aire libre junto a los naranjos de Rafelguaraf',
      },
    ],
    parkingNote: 'Aparcamiento gratuito para huéspedes junto al alojamiento',
    description:
      'Casa señorial restaurada convertida en hotel boutique íntimo en el corazón de Rafelguaraf, rodeada de naranjos entre Valencia y Xàtiva. Patio con piscina exterior, habitaciones con terraza privada, cocina artesanal de autor y ambiente sosegado tras las curvas.',
    officialUrl: 'https://www.casasibarita.com/es',
    bookingUrl: 'https://www.casasibarita.com/es/booking',
  },
  {
    id: 'hotel-valencia-dos-olivos',
    province: 'Valencia',
    name: 'Hotel Boutique Estancia Dos Olivos',
    city: 'Quesa, La Canal de Navarrés (Valencia)',
    category: 'Hotel Rural Boutique · Piscina & Naturaleza',
    nightlyRateEur: 95,
    image: '/assets/hotels/olivos/5.jpg',
    images: [
      {
        src: '/assets/hotels/olivos/5.jpg',
        alt: 'Habitación boutique con pared de piedra natural iluminada en Estancia Dos Olivos Quesa',
        caption: 'Dormitorio de autor con muro de piedra natural iluminada',
      },
      {
        src: '/assets/hotels/olivos/3.jpg',
        alt: 'Habitación luminosa con cabecero de ratán y salida a terraza en Estancia Dos Olivos',
        caption: 'Habitación luminosa con cabecero de ratán y terraza exterior',
      },
      {
        src: '/assets/hotels/olivos/4.jpg',
        alt: 'Dormitorio acogedor con vigas de madera vista en Estancia Dos Olivos Quesa',
        caption: 'Dormitorio rural con techos de vigas de madera y baño privado',
      },
      {
        src: '/assets/hotels/olivos/2.jpg',
        alt: 'Entorno natural de pinares y lago de montaña en La Canal de Navarrés junto a Quesa',
        caption: 'Entorno natural de La Canal de Navarrés junto a los Charcos de Quesa',
      },
    ],
    parkingNote: 'Aparcamiento gratuito para huéspedes junto al hotel en Quesa',
    description:
      'Refugio boutique íntimo de solo 8 habitaciones en Quesa, puerta de La Canal de Navarrés y Los Charcos de Quesa. Piscina exterior de temporada, jardín, azotea solárium y carreteras de montaña ideales para disfrutar en moto.',
    officialUrl: 'https://www.estanciadosolivos.com/es',
    bookingUrl: 'https://www.estanciadosolivos.com/es/booking',
  },
  {
    id: 'hotel-granada-balcon-nieves',
    province: 'Granada',
    name: 'Hotel El Balcón de las Nieves',
    city: 'La Zubia, Cumbres Verdes (Granada)',
    category: 'Hotel Rural de Montaña · 1.250 m',
    nightlyRateEur: 75,
    image: '/assets/hotels/balcon/jc188.jpg',
    images: [
      {
        src: '/assets/hotels/balcon/jc188.jpg',
        alt: 'Piscina iluminada de noche con vistas al valle de Granada en El Balcón de las Nieves',
        caption: 'Piscina iluminada al caer la noche sobre Granada',
      },
      {
        src: '/assets/hotels/balcon/hdr.jpg',
        alt: 'Suite con bañera exenta y gran ventanal panorámico hacia Granada',
        caption: 'Suite con bañera frente al ventanal panorámico',
      },
      {
        src: '/assets/hotels/balcon/pano.jpg',
        alt: 'Vista panorámica de Granada y montañas desde la terraza de El Balcón de las Nieves',
        caption: 'Panorámica abierta hacia Granada y Sierra Nevada',
      },
      {
        src: '/assets/hotels/balcon/jc145.jpg',
        alt: 'Jardín con césped y piscina exterior soleada en El Balcón de las Nieves',
        caption: 'Jardín y solárium exterior en Cumbres Verdes',
      },
      {
        src: '/assets/hotels/balcon/jc026.jpg',
        alt: 'Salón restaurante con chimenea de piedra y vigas de madera',
        caption: 'Salón restaurante con chimenea de montaña',
      },
    ],
    parkingNote: 'Aparcamiento privado en el Parque Natural de Sierra Nevada',
    description:
      'Refugio serrano a 1.250 m de altitud en Cumbres Verdes con vistas panorámicas a Granada y Sierra Nevada. Salón con chimenea, piscina exterior con solárium y cocina con productos de su huerta.',
    officialUrl: 'https://elbalcondelasnieves.es',
    bookingUrl: 'https://booking.avirato.com/?code=74814218',
  },
  {
    id: 'hotel-granada-cueva-castillejar',
    province: 'Granada',
    name: 'Cueva Castilléjar (@cuevacastillejar)',
    city: 'Castilléjar, Altiplano y Geoparque de Granada (Granada)',
    category: 'Casa Cueva Tradicional · Altiplano',
    nightlyRateEur: 90,
    image: '/assets/hotels/castillejar/1_fachada.jpg',
    images: [
      {
        src: '/assets/hotels/castillejar/1_fachada.jpg',
        alt: 'Fachada blanca tradicional y zona de acceso con garaje de Cueva Castilléjar (@cuevacastillejar)',
        caption: 'Fachada tradicional encalada con garaje cerrado y explanada privada',
      },
      {
        src: '/assets/hotels/castillejar/2_chimenea.jpg',
        alt: 'Salón de estar excavado en la roca con chimenea de leña en Cueva Castilléjar',
        caption: 'Salón interior en piedra natural con chimenea de leña',
      },
      {
        src: '/assets/hotels/castillejar/3_teteria.jpg',
        alt: 'Zona de relax tetería árabe excavada en cueva blanca en @cuevacastillejar',
        caption: 'Zona chill-out y tetería árabe bajo bóveda encalada',
      },
      {
        src: '/assets/hotels/castillejar/4_dormitorio_principal.jpg',
        alt: 'Dormitorio principal con cama de forja y vigas vista en Cueva Castilléjar',
        caption: 'Dormitorio principal bioclimático con temperatura estable todo el año',
      },
      {
        src: '/assets/hotels/castillejar/5_dormitorio_doble.jpg',
        alt: 'Habitación doble con cabecero de madera y ventanal exterior en Cueva Castilléjar',
        caption: 'Dormitorio doble acogedor tras la ruta por el Altiplano',
      },
      {
        src: '/assets/hotels/castillejar/6_dormitorio_boveda.jpg',
        alt: 'Dormitorio abovedado en roca blanca con armario artesanal de celosía de madera en Cueva Castilléjar',
        caption: 'Dormitorio abovedado con armario artesanal de celosía en madera',
      },
      {
        src: '/assets/hotels/castillejar/7_lago.jpg',
        alt: 'Entorno natural del lago de Castilléjar junto al alojamiento @cuevacastillejar',
        caption: 'Lago artificial y entorno natural junto a la cueva en Castilléjar',
      },
    ],
    parkingNote: 'Garaje privado cerrado (1 vehículo) y aparcamiento exterior propio para motos',
    description:
      'Auténtica casa cueva familiar de 4.ª generación (@cuevacastillejar) en pleno Geoparque de Granada. Temperatura bioclimática constante todo el año, chimenea de leña, tetería árabe, jardín con cenador, barbacoa y garaje cerrado.',
    officialUrl: 'https://www.airbnb.es/rooms/906430416584704935',
    bookingUrl: 'https://www.airbnb.es/rooms/906430416584704935',
  },
  {
    id: 'hotel-almeria-mikasa-suites',
    province: 'Almería',
    name: 'Mikasa Suites & Spa',
    city: 'Agua Amarga, Cabo de Gata-Níjar (Almería)',
    category: 'Hotel Boutique & Spa · Adults (+12)',
    nightlyRateEur: 110,
    image: '/assets/hotels/mikasa/17.jpg',
    images: [
      {
        src: '/assets/hotels/mikasa/17.jpg',
        alt: 'Piscina iluminada de noche y fachada blanca mediterránea de Mikasa Suites & Spa en Agua Amarga',
        caption: 'Piscina exterior iluminada al anochecer entre palmeras y arquitectura blanca',
      },
      {
        src: '/assets/hotels/mikasa/14.jpg',
        alt: 'Jardín soleado y piscina exterior con tumbonas en Mikasa Suites & Spa Agua Amarga',
        caption: 'Solárium ajardinado y piscina exterior rodeada de vegetación',
      },
      {
        src: '/assets/hotels/mikasa/12.jpg',
        alt: 'Patio de entrada con cactus mediterráneos y fachada de Mikasa Suites & Spa',
        caption: 'Patio de bienvenida mediterráneo en la entrada de Agua Amarga',
      },
      {
        src: '/assets/hotels/mikasa/9.jpg',
        alt: 'Piscina dinámica de agua salada e hidromasaje interior en el Spa de Mikasa Suites',
        caption: 'Circuito spa privado con piscina dinámica de agua salada y sauna',
      },
      {
        src: '/assets/hotels/mikasa/15.jpg',
        alt: 'Terraza cubierta de descanso orientada hacia la piscina en Mikasa Suites & Spa',
        caption: 'Porche chill-out cubierto con vistas directas al jardín y piscina',
      },
      {
        src: '/assets/hotels/mikasa/4.jpeg',
        alt: 'Salón cálido con chimenea abierto al patio mediterráneo en Mikasa Suites & Spa',
        caption: 'Salón común con chimenea y arco directo hacia la terraza',
      },
      {
        src: '/assets/hotels/mikasa/3.jpeg',
        alt: 'Recepción contemporánea en madera natural de Mikasa Suites & Spa',
        caption: 'Recepción boutique y atención personalizada al huésped',
      },
    ],
    parkingNote: 'Aparcamiento gratuito y fácil acceso en la entrada de Agua Amarga',
    description:
      'Boutique hotel & spa (+12 años) en el enclave blanco de Agua Amarga, dentro del Parque Natural Cabo de Gata-Níjar. Piscina dinámica de agua salada, baño turco, sauna, piscina exterior ajardinada y 18 habitaciones de estética mediterránea.',
    officialUrl: 'https://www.mikasasuites.com/alojamiento/mikasa-es/',
    bookingUrl:
      'https://Reservar.dinatur.com.es/BuscarReserva.aspx?IdUser=63540520576c5b61ec1efe4310fab6b5',
  },
  {
    id: 'hotel-almeria-villa-singular',
    province: 'Almería',
    name: 'Villa Singular',
    city: 'San José, Cabo de Gata-Níjar (Almería)',
    category: 'Villa Boutique Frente al Mar · Infinity Pool',
    nightlyRateEur: 137,
    image: '/assets/hotels/villasingular/12.webp',
    images: [
      {
        src: '/assets/hotels/villasingular/12.webp',
        alt: 'Piscina infinita con sombrillas de brezo mirando directamente al mar en Villa Singular San José',
        caption: 'Piscina infinity suspendida sobre el mar y los montes de Cabo de Gata',
      },
      {
        src: '/assets/hotels/villasingular/9.webp',
        alt: 'Vista panorámica exterior de Villa Singular asentada sobre las rocas junto a la cala en San José',
        caption: 'Enclave privilegiado sobre las rocas y el agua cristalina de San José',
      },
      {
        src: '/assets/hotels/villasingular/3.webp',
        alt: 'Arco blanco mediterráneo encuadrando la piscina infinita y hamacas frente al Mediterráneo en Villa Singular',
        caption: 'Arco andaluz frente a la terraza solárium y la piscina infinita',
      },
      {
        src: '/assets/hotels/villasingular/5.webp',
        alt: 'Plano aéreo de la piscina infinita volada sobre la costa rocosa en Villa Singular',
        caption: 'Borde infinito directamente sobre las calas volcánicas de San José',
      },
      {
        src: '/assets/hotels/villasingular/10.jpg',
        alt: 'Suite panorámica frente al mar con doble balcón abierto a la bahía de San José en Villa Singular',
        caption: 'Suite frente al mar con doble salida a terraza privada y vistas a la bahía',
      },
      {
        src: '/assets/hotels/villasingular/6.webp',
        alt: 'Ventana abierta mirando al pueblo blanco de San José y su bahía azul desde Villa Singular',
        caption: 'Vistas directas al pueblo blanco de San José y su bahía desde la habitación',
      },
      {
        src: '/assets/hotels/villasingular/8.webp',
        alt: 'Fachada blanca con arcos y terrazas escalonadas sobre el acantilado de Villa Singular',
        caption: 'Arquitectura blanca de arcos y balcones sobre el acantilado costero',
      },
      {
        src: '/assets/hotels/villasingular/1.webp',
        alt: 'Pareja disfrutando del desayuno bajo sombrilla de brezo frente al mar en Villa Singular',
        caption: 'Desayuno incluido frente al mar bajo la pérgola de la terraza',
      },
      {
        src: '/assets/hotels/villasingular/7.webp',
        alt: 'Mesa de desayuno mediterráneo frente al brillo del mar en Villa Singular San José',
        caption: 'Desayuno artesanal recién servido frente al Mediterráneo',
      },
      {
        src: '/assets/hotels/villasingular/4.webp',
        alt: 'Terraza solárium blanca con hamacas mirando hacia la costa de Cabo de Gata en Villa Singular',
        caption: 'Solárium privado entre tumbonas y horizonte volcánico de Cabo de Gata',
      },
      {
        src: '/assets/hotels/villasingular/13.webp',
        alt: 'Salón comedor acristalado mirando hacia la bahía de San José en Villa Singular',
        caption: 'Comedor interior panorámico abierto a las aguas de San José',
      },
    ],
    parkingNote: 'Acceso cómodo en la zona residencial tranquila de San José (calle La Calilla)',
    description:
      'Boutique villa de solo 6 habitaciones colgada directamente sobre el mar en San José (Cabo de Gata). Piscina infinity sobre las rocas, terrazas privadas sobre la bahía, desayuno artesanal incluido y uno de los enclaves más fotogénicos del Mediterráneo.',
    officialUrl: 'https://www.elcabosingular.com/villa-singular/',
    bookingUrl: 'https://www.elcabosingular.com/villa-singular/habitaciones/',
  },
  {
    id: 'hotel-albacete-spa-elia',
    province: 'Albacete',
    name: 'Hotel & Spa Elia',
    city: 'Alcalá del Júcar (Albacete)',
    category: 'Hotel Boutique & Circuito Spa · Hoz del Júcar',
    nightlyRateEur: 80,
    image: '/assets/hotels/elia/1_fachada.jpeg',
    images: [
      {
        src: '/assets/hotels/elia/1_fachada.jpeg',
        alt: 'Fachada de piedra iluminada bajo el acantilado y piscina exterior de Hotel & Spa Elia en Alcalá del Júcar',
        caption: 'Fachada en piedra bajo la hoz de Alcalá del Júcar y piscina iluminada al atardecer',
      },
      {
        src: '/assets/hotels/elia/2_spa.jpg',
        alt: 'Circuito spa interior climatizado con cascada, sauna y tumbonas en Hotel & Spa Elia',
        caption: 'Spa climatizado interior con piscina hidrotermal, cascada y zona relax',
      },
      {
        src: '/assets/hotels/elia/3_piscina.jpg',
        alt: 'Piscina exterior nocturna iluminada con hamacas en Hotel & Spa Elia Alcalá del Júcar',
        caption: 'Piscina exterior iluminada para desconectar al caer la noche',
      },
      {
        src: '/assets/hotels/elia/4_terraza.jpg',
        alt: 'Terraza chill-out nocturna mirando al castillo iluminado de Alcalá del Júcar desde Hotel & Spa Elia',
        caption: 'Terraza panorámica chill-out frente al castillo iluminado de Alcalá del Júcar',
      },
      {
        src: '/assets/hotels/elia/5_suite.jpg',
        alt: 'Suite boutique con bañera hidromasaje redonda en madera y piedra en Hotel & Spa Elia',
        caption: 'Suite con jacuzzi redondo privado e interiorismo en madera cálida',
      },
      {
        src: '/assets/hotels/elia/6_habitacion.jpg',
        alt: 'Habitación doble de diseño con iluminación indirecta en cabecero y albornoces de cortesía en Hotel & Spa Elia',
        caption: 'Habitación doble contemporánea con albornoces y luz cálida indirecta',
      },
      {
        src: '/assets/hotels/elia/7_suite_jacuzzi.jpg',
        alt: 'Suite loft con bañera spa cuadrada junto al ventanal en Hotel & Spa Elia',
        caption: 'Suite loft con bañera hidromasaje y zona de estar independiente',
      },
    ],
    parkingNote: 'Fácil acceso en Alcalá del Júcar con zona de aparcamiento junto al hotel',
    description:
      'Hotel boutique con circuito spa climatizado enclavado bajo el castillo y las hoces de Alcalá del Júcar. Piscina exterior iluminada, terraza chill-out panorámica nocturna, piscina interior con cascada, sauna, baño turco y suites con jacuzzi.',
    officialUrl: 'https://hotelspaelia.com/',
    bookingUrl: 'https://hotelspaelia.com/casas-rurales-disponibles',
  },
  {
    id: 'hotel-albacete-alcala-al-cielo',
    province: 'Albacete',
    name: 'De Alcalá al Cielo',
    city: 'Alcalá del Júcar, Puente Romano (Albacete)',
    category: 'Suites en Roca & Bañera Panorámica',
    nightlyRateEur: 110,
    image: '/assets/hotels/alcalacielo/17.webp',
    images: [
      {
        src: '/assets/hotels/alcalacielo/17.webp',
        alt: 'Suite Coquette en De Alcalá al Cielo con cama bajo vigas de madera, bañera exenta y balcón al río Júcar',
        caption: 'Suite Coquette con vigas de madera, bañera exenta y salida al río Júcar',
      },
      {
        src: '/assets/hotels/alcalacielo/1.webp',
        alt: 'Fachada blanca excavada en la roca e iluminada de noche con terraza volada de De Alcalá al Cielo',
        caption: 'Arquitectura blanca bajo la peña con terraza panorámica iluminada de noche',
      },
      {
        src: '/assets/hotels/alcalacielo/12.webp',
        alt: 'Suite Mon Amour tallada en roca blanca con hidromasaje privado junto a la cama en De Alcalá al Cielo',
        caption: 'Suite Mon Amour excavada en la roca con bañera de hidromasaje en el dormitorio',
      },
      {
        src: '/assets/hotels/alcalacielo/5.webp',
        alt: 'Suite Frida frente al río con dormitorio luminoso y baño acristalado en De Alcalá al Cielo',
        caption: 'Suite Frida frente a la hoz del Júcar con baño acristalado y luz natural',
      },
      {
        src: '/assets/hotels/alcalacielo/19.webp',
        alt: 'Bañera de hidromasaje junto al ventanal abierto al río Júcar y alameda en De Alcalá al Cielo',
        caption: 'Hidromasaje privado abierto a la arboleda y el curso del río Júcar',
      },
      {
        src: '/assets/hotels/alcalacielo/3.webp',
        alt: 'Escalera interior azul índigo tallada sobre muro de cueva encalado en De Alcalá al Cielo',
        caption: 'Escalera escultórica azul tallada entre bóvedas y muros encalados',
      },
      {
        src: '/assets/hotels/alcalacielo/2.webp',
        alt: 'Vista del Puente Romano y caserío blanco de Alcalá del Júcar junto a De Alcalá al Cielo',
        caption: 'Entorno junto al Puente Romano y el casco histórico de Alcalá del Júcar',
      },
    ],
    parkingNote: 'Acceso cómodo junto al Puente Romano de Alcalá del Júcar y aparcamiento próximo',
    description:
      'Tres suites exclusivas excavadas en la roca frente al río y el Puente Romano de Alcalá del Júcar: Coquette, Mon Amour y Frida. Bóvedas encaladas, vigas de madera, bañeras exentas e hidromasaje panorámicos junto a la cama y balcones sobre la hoz.',
    officialUrl: 'https://dealcalaalcielo.com/',
    bookingUrl: 'https://dealcalaalcielo.com/contacto/',
  },
];

export const getHotelsByProvince = (province: HotelProvince): HotelOption[] =>
  RECOMMENDED_HOTELS.filter((hotel) => hotel.province === province);

export const getHotelById = (id: string | null | undefined): HotelOption | undefined =>
  RECOMMENDED_HOTELS.find((hotel) => hotel.id === id);

export const getHotelBookingUrl = (
  hotel: HotelOption,
  checkInIso?: string,
  checkOutIso?: string
): string => {
  const baseUrl = hotel.bookingUrl || hotel.officialUrl;
  if (!checkInIso || !checkOutIso) return baseUrl;

  if (
    baseUrl.includes('booking.serranature.com') ||
    baseUrl.includes('booking.avirato.com')
  ) {
    const sep = baseUrl.includes('?') ? '&' : '?';
    return `${baseUrl}${sep}startDate=${encodeURIComponent(
      checkInIso
    )}&endDate=${encodeURIComponent(checkOutIso)}&adults=2&children=0&rooms=1`;
  }

  if (baseUrl.includes('direct-book.com')) {
    const sep = baseUrl.includes('?') ? '&' : '?';
    return `${baseUrl}${sep}checkInDate=${encodeURIComponent(
      checkInIso
    )}&checkOutDate=${encodeURIComponent(checkOutIso)}`;
  }

  if (baseUrl.includes('airbnb.es')) {
    const sep = baseUrl.includes('?') ? '&' : '?';
    return `${baseUrl}${sep}check_in=${encodeURIComponent(
      checkInIso
    )}&check_out=${encodeURIComponent(checkOutIso)}`;
  }

  if (baseUrl.includes('hotelspaelia.com')) {
    return `https://hotelspaelia.com/?checkIn=${encodeURIComponent(
      checkInIso
    )}&checkOut=${encodeURIComponent(checkOutIso)}`;
  }

  return baseUrl;
};

export const SAFETY_GEAR_CATALOG: SafetyGearItem[] = [
  {
    id: 'casco-sena-intercom',
    category: 'cascos',
    name: 'Casco Integral Sena con Intercomunicador',
    subtitle: 'Sistema Mesh integrado de comunicación piloto-acompañante y audio HD · Talla L',
    dailyRateEur: 12,
    image: '/assets/aistudio/casco_sena_32adc098.jpg',
    sizes: ['L'],
  },
  {
    id: 'casco-jet-vintage',
    category: 'cascos',
    name: 'Casco Jet Clásico Negro & Camel',
    subtitle: 'Calota abierta estilo custom con interior acolchado en ante camel',
    dailyRateEur: 8,
    image: '/assets/aistudio/casco_jet_91fd5987.jpg',
    sizes: [],
  },
  {
    id: 'chaqueta-degend-hombre',
    category: 'equipamiento',
    name: 'Chaqueta de Piel Degend Hombre',
    subtitle: 'Cuero vacuno negro con hombros acolchados y protecciones CE Nivel 2',
    dailyRateEur: 16,
    image: '/assets/aistudio/degend_hombre_106c9a86.webp',
    sizes: ['M', 'L', 'XL', '2XL'],
  },
  {
    id: 'chaqueta-degend-mujer',
    category: 'equipamiento',
    name: 'Chaqueta de Piel Degend Mujer',
    subtitle: 'Corte entallado en piel negra con protecciones homologadas integradas',
    dailyRateEur: 16,
    image: '/assets/aistudio/degend_mujer_49321c5c.webp',
    sizes: ['XS', 'S', 'M', 'L'],
  },
  {
    id: 'vaquero-degend-hombre',
    category: 'equipamiento',
    name: 'Vaquero Técnico Degend Hombre',
    subtitle: 'Denim reforzado antiabrasión con protecciones desmontables en rodilla',
    dailyRateEur: 8,
    image: '/assets/aistudio/vaquero_hombre_del_bbedf015.png',
    backImage: '/assets/aistudio/vaquero_hombre_tras_9f8e66e2.png',
    sizes: ['30', '32', '34', '36'],
  },
  {
    id: 'vaquero-degend-mujer',
    category: 'equipamiento',
    name: 'Vaquero Técnico Degend Mujer',
    subtitle: 'Denim elástico de talle alto con refuerzo interno y protecciones CE',
    dailyRateEur: 8,
    image: '/assets/aistudio/vaquero_mujer_del_03214e88.png',
    backImage: '/assets/aistudio/vaquero_degend_mujer_tras_0d3cc811.png',
    sizes: ['36', '38', '40', '42'],
  },
  {
    id: 'guantes-degend-piel',
    category: 'equipamiento',
    name: 'Guantes de Piel Degend Vintage',
    subtitle: 'Piel marrón envejecida con refuerzo rígido en nudillos y cierre de cremallera',
    dailyRateEur: 3,
    image: '/assets/aistudio/guantes_degend_c3eaf9a9.jpg',
    sizes: [],
  },
];

export const COMPLIMENTARY_GEAR_IDS: ReadonlySet<string> = new Set([
  'casco-jet-vintage',
  'guantes-degend-piel',
]);

export const DEFAULT_COMPLIMENTARY_GEAR: SelectedGearEntry[] = [
  { itemId: 'casco-jet-vintage', quantity: 1, size: '' },
  { itemId: 'guantes-degend-piel', quantity: 1, size: '' },
];

export interface GearLinePricing {
  itemId: string;
  quantity: number;
  size: string;
  item: SafetyGearItem;
  complimentaryUnits: number;
  paidUnits: number;
  netEur: number;
}

export interface GearPricingSummary {
  lines: GearLinePricing[];
  totalUnits: number;
  complimentaryUnitsCount: number;
  hasComplimentaryPack: boolean;
  netTotalEur: number;
}

export const calculateGearPricing = (
  entries: SelectedGearEntry[],
  allowComplimentaryPack = true,
  days = 1
): GearPricingSummary => {
  const billableDays = Math.max(1, Math.round(days || 1));
  const lines: GearLinePricing[] = [];
  let totalUnits = 0;
  let complimentaryUnitsCount = 0;
  let netTotalEur = 0;

  for (const entry of entries) {
    if (entry.quantity <= 0) continue;
    const item = SAFETY_GEAR_CATALOG.find((g) => g.id === entry.itemId);
    if (!item) continue;

    const complimentaryUnits =
      allowComplimentaryPack && COMPLIMENTARY_GEAR_IDS.has(item.id)
        ? Math.min(1, entry.quantity)
        : 0;
    const paidUnits = Math.max(0, entry.quantity - complimentaryUnits);
    const netEur = paidUnits * item.dailyRateEur * billableDays;

    totalUnits += entry.quantity;
    complimentaryUnitsCount += complimentaryUnits;
    netTotalEur += netEur;

    const normalizedSize =
      item.sizes.length === 1
        ? item.sizes[0]
        : item.sizes.length === 0
          ? ''
          : item.sizes.includes(entry.size)
            ? entry.size
            : item.sizes[1] || item.sizes[0] || '';

    lines.push({
      ...entry,
      size: normalizedSize,
      item,
      complimentaryUnits,
      paidUnits,
      netEur,
    });
  }

  return {
    lines,
    totalUnits,
    complimentaryUnitsCount,
    hasComplimentaryPack: allowComplimentaryPack && complimentaryUnitsCount > 0,
    netTotalEur,
  };
};

export const LUGGAGE_PACKAGES: LuggagePackageTier[] = [
  {
    id: '10kg',
    weightKg: 10,
    label: 'Paquete 10 kg',
    subtitle: 'Ideal para escapadas de 2-3 días o equipaje ligero de cabina',
    oneWayPriceEur: 29,
    roundTripPriceEur: 58,
    dimensionsHint: 'Hasta 55 × 40 × 20 cm',
  },
  {
    id: '20kg',
    weightKg: 20,
    label: 'Paquete 20 kg',
    subtitle: 'El doble de peso al mejor precio por kilo (1,85 €/kg ida y vuelta)',
    oneWayPriceEur: 39,
    roundTripPriceEur: 74,
    recommended: true,
    badgeLabel: 'Recomendado · Mejor precio',
    dimensionsHint: 'Hasta 70 × 45 × 28 cm',
  },
  {
    id: '30kg',
    weightKg: 30,
    label: 'Paquete 30 kg',
    subtitle: 'Gran capacidad para dos viajeros o rutas de varios días',
    oneWayPriceEur: 54,
    roundTripPriceEur: 104,
    dimensionsHint: 'Hasta 80 × 52 × 32 cm',
  },
];

export const getLuggagePackageById = (id: LuggageWeightId): LuggagePackageTier =>
  LUGGAGE_PACKAGES.find((pkg) => pkg.id === id) || LUGGAGE_PACKAGES[1];

export const getLuggagePackagePriceEur = (
  weightId: LuggageWeightId,
  tripType: 'one-way' | 'round-trip'
): number => {
  const pkg = getLuggagePackageById(weightId);
  return tripType === 'round-trip' ? pkg.roundTripPriceEur : pkg.oneWayPriceEur;
};

export const LUGGAGE_PICKUP_TIME_SLOTS = [
  '09:00 – 11:00',
  '11:00 – 13:00',
  '13:00 – 15:00',
  '16:00 – 18:00',
  '18:00 – 20:00',
];

export const LUGGAGE_RETURN_TIME_SLOTS = [
  '09:00 – 11:00',
  '11:00 – 13:00',
  '16:00 – 18:00',
];

export const LUGGAGE_OPTIONS: LuggageOption[] = [
  {
    id: 'none',
    label: 'Sin envío de maleta',
    subtitle: 'Viajo ligero con equipaje personal',
    flatRateEur: 0,
  },
  {
    id: 'one-way',
    label: 'Envío de maleta al hotel (Solo ida)',
    subtitle: 'Recogida en domicilio y entrega en recepción · desde 29 € (10 kg)',
    flatRateEur: 29,
  },
  {
    id: 'round-trip',
    label: 'Envío de maleta al hotel (Ida y vuelta)',
    subtitle: 'Equipaje en el hotel a la llegada y vuelta a origen · desde 58 € (10 kg)',
    flatRateEur: 58,
  },
];

const FIXED_SPANISH_HOLIDAYS_MM_DD: Record<string, string> = {
  '01-01': 'Año Nuevo',
  '01-06': 'Epifanía del Señor',
  '03-19': 'San José',
  '05-01': 'Día del Trabajo',
  '08-15': 'Asunción de la Virgen',
  '10-09': 'Día de la Comunitat Valenciana',
  '10-12': 'Fiesta Nacional de España',
  '11-01': 'Todos los Santos',
  '12-06': 'Día de la Constitución',
  '12-08': 'Inmaculada Concepción',
  '12-25': 'Navidad',
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

export const toIsoDateLocal = (date: Date): string =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const parseIsoLocal = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

const getEasterSunday = (year: number): Date => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
};

export const getSpanishHolidayName = (isoDate: string): string | null => {
  if (!isoDate || isoDate.length < 10) return null;
  const mmdd = isoDate.slice(5, 10);
  if (FIXED_SPANISH_HOLIDAYS_MM_DD[mmdd]) {
    return FIXED_SPANISH_HOLIDAYS_MM_DD[mmdd];
  }
  const year = Number(isoDate.slice(0, 4));
  if (!year) return null;
  const easter = getEasterSunday(year);
  const maundyThursday = new Date(easter);
  maundyThursday.setDate(easter.getDate() - 3);
  const goodFriday = new Date(easter);
  goodFriday.setDate(easter.getDate() - 2);
  const easterMonday = new Date(easter);
  easterMonday.setDate(easter.getDate() + 1);

  if (isoDate === toIsoDateLocal(maundyThursday)) return 'Jueves Santo';
  if (isoDate === toIsoDateLocal(goodFriday)) return 'Viernes Santo';
  if (isoDate === toIsoDateLocal(easterMonday)) return 'Lunes de Pascua';
  return null;
};

export const isSpanishBusinessDay = (isoDate: string): boolean => {
  if (!isoDate) return false;
  const date = parseIsoLocal(isoDate);
  const dow = date.getDay();
  if (dow === 0 || dow === 6) return false;
  return getSpanishHolidayName(isoDate) === null;
};

export const addBusinessDaysIso = (isoDate: string, businessDays: number): string => {
  const date = parseIsoLocal(isoDate);
  let remaining = Math.abs(businessDays);
  const step = businessDays >= 0 ? 1 : -1;
  while (remaining > 0) {
    date.setDate(date.getDate() + step);
    const candidate = toIsoDateLocal(date);
    if (isSpanishBusinessDay(candidate)) {
      remaining -= 1;
    }
  }
  return toIsoDateLocal(date);
};

export const validateLuggageTransitWindow = (
  pickupIso: string,
  deliveryIso: string
): {
  isValid: boolean;
  pickupIsBusinessDay: boolean;
  businessDaysCount: number;
  nonBusinessNotes: string[];
  reason?: string;
} => {
  if (!pickupIso || !deliveryIso) {
    return {
      isValid: false,
      pickupIsBusinessDay: false,
      businessDaysCount: 0,
      nonBusinessNotes: [],
      reason: 'Selecciona la fecha de recogida y la fecha de entrega en el hotel.',
    };
  }

  const pickupIsBusinessDay = isSpanishBusinessDay(pickupIso);
  if (!pickupIsBusinessDay) {
    const hol = getSpanishHolidayName(pickupIso);
    return {
      isValid: false,
      pickupIsBusinessDay: false,
      businessDaysCount: 0,
      nonBusinessNotes: hol ? [hol] : ['Fin de semana'],
      reason: hol
        ? `La fecha de recogida (${hol}) es festivo. Debe ser un día laborable.`
        : 'La fecha de recogida cae en fin de semana. Elige un día laborable de lunes a viernes.',
    };
  }

  if (deliveryIso <= pickupIso) {
    return {
      isValid: false,
      pickupIsBusinessDay: true,
      businessDaysCount: 0,
      nonBusinessNotes: [],
      reason: 'La fecha de recogida debe ser anterior a la llegada al hotel.',
    };
  }

  const cursor = parseIsoLocal(pickupIso);
  const end = parseIsoLocal(deliveryIso);
  let businessDaysCount = 0;
  const nonBusinessNotes: string[] = [];

  while (cursor < end) {
    cursor.setDate(cursor.getDate() + 1);
    const iso = toIsoDateLocal(cursor);
    const dow = cursor.getDay();
    const holiday = getSpanishHolidayName(iso);
    if (dow === 0 || dow === 6) {
      if (!nonBusinessNotes.includes('fin de semana')) {
        nonBusinessNotes.push('fin de semana');
      }
    } else if (holiday) {
      nonBusinessNotes.push(`${holiday} (${iso.slice(8, 10)}/${iso.slice(5, 7)})`);
    } else {
      businessDaysCount += 1;
    }
  }

  if (businessDaysCount < 2) {
    return {
      isValid: false,
      pickupIsBusinessDay: true,
      businessDaysCount,
      nonBusinessNotes,
      reason: `Solo hay ${businessDaysCount} ${
        businessDaysCount === 1 ? 'día laborable' : 'días laborables'
      } sin festivos entre medias; se necesitan al menos 2 días laborables completos.`,
    };
  }

  return {
    isValid: true,
    pickupIsBusinessDay: true,
    businessDaysCount,
    nonBusinessNotes,
  };
};

export const EVENT_PACKAGES: EventPackage[] = [
  {
    id: 'half-day',
    label: 'Media Jornada',
    hoursLabel: 'Hasta 4 horas en set o localización',
    basePriceEur: 299,
    riderSupplementEur: 100,
    allowanceDays: 0,
  },
  {
    id: 'full-day',
    label: 'Jornada Completa',
    hoursLabel: 'Hasta 8 horas para rodaje o campaña',
    basePriceEur: 499,
    riderSupplementEur: 100,
    allowanceDays: 0,
  },
  {
    id: 'weekend',
    label: 'Producción Fin de Semana',
    hoursLabel: '48 horas de disponibilidad exclusiva',
    basePriceEur: 990,
    riderSupplementEur: 200,
    allowanceDays: 2,
    allowanceFlatEur: 175,
  },
];

export const EVENT_PILOT_DAILY_ALLOWANCE_EUR = 100;

export const EVENT_PROVINCE_TRAVEL_EUR: Record<Province, number> = {
  Alicante: 30,
  Valencia: 45,
  Murcia: 45,
};

export interface EventShowcaseCategory {
  id: string;
  eventTypeValue: string;
  badge: string;
  title: string;
  subtitle: string;
  description: string;
  ctaLabel: string;
  startingPriceLabel: string;
  photos: Array<{
    src: string;
    alt: string;
    caption: string;
  }>;
}

export const EVENT_SHOWCASE_CATEGORIES: EventShowcaseCategory[] = [
  {
    id: 'bodas-vip',
    eventTypeValue: 'Boda VIP / Reportaje Nupcial',
    badge: 'Bodas & Enlaces',
    title: 'Bodas VIP y Reportajes Nupciales',
    subtitle: 'Llegada triunfal de los novios y sesión fotográfica inolvidable',
    description:
      'Despliegue en finca o ceremonia con o sin conductor especialista, preparación impecable y acompañamiento durante todo el reportaje nupcial en carretera o miradores de costa.',
    ctaLabel: 'Reservar para Boda VIP',
    startingPriceLabel: 'Desde 299 €',
    photos: [
      {
        src: '/assets/aistudio/DAE2929D-F449-447C-81E8-8507851873CC_0cfc8c6f.jpg',
        alt: 'Novios sentados junto a Harley-Davidson Sportster personalizada',
        caption: 'Retrato íntimo junto al depósito marfil y asientos de cuero camel.',
      },
      {
        src: '/assets/aistudio/8c53a423-af19-49df-a7b0-e8850fa32422_f52303e1.jpg',
        alt: 'Novios caminando de la mano hacia la Harley-Davidson en carretera de montaña',
        caption: 'Escena editorial en carretera abierta de montaña tras la ceremonia.',
      },
      {
        src: '/assets/aistudio/206848F4-E2C6-4BFD-BB60-41AF8530D30A_28b7453d.jpg',
        alt: 'Plano cenital de los novios junto a la motocicleta sobre la línea de la carretera',
        caption: 'Composición cenital simétrica para álbumes nupciales de autor.',
      },
      {
        src: '/assets/aistudio/IMG_2087_9e8ab63d.jpeg',
        alt: 'Fotografía divertida de boda frente al mar con placa Recién Casados',
        caption: 'Reportaje desenfadado en acantilados frente al Mediterráneo.',
      },
    ],
  },
  {
    id: 'pareja-preboda',
    eventTypeValue: 'Sesión de Pareja / Preboda',
    badge: 'Preboda & Atardecer',
    title: 'Sesiones de Pareja al Atardecer',
    subtitle: 'Luz dorada, asfalto limpio y estética cinematográfica',
    description:
      'Ideal para sesiones preboda, aniversarios y retratos de pareja en puertos de montaña o miradores costeros al caer la tarde, con posicionamiento asistido del vehículo.',
    ctaLabel: 'Reservar Sesión de Pareja',
    startingPriceLabel: 'Desde 299 €',
    photos: [
      {
        src: '/assets/aistudio/ad1ab2bd-6605-444b-80a7-868eca8607ca_7c443813.jpg',
        alt: 'Pareja al atardecer junto a Harley-Davidson Sportster en carretera',
        caption: 'Contraluz dorado al atardecer con silueta custom y cielo abierto.',
      },
    ],
  },
  {
    id: 'moda-rodajes',
    eventTypeValue: 'Campaña Publicitaria / Editorial Moda',
    badge: 'Moda, Cine & Localizaciones',
    title: 'Editoriales de Moda, Spots y Localizaciones',
    subtitle: 'Vehículo hero para productoras, marcas de ropa y fotografía',
    description:
      'Disponibilidad en entornos históricos, desierto o arquitectura monumental. Opción de incluir chaquetas de piel Degend y cascos vintage como atrezzo coordinado para el rodaje.',
    ctaLabel: 'Reservar para Moda o Rodaje',
    startingPriceLabel: 'Desde 499 € / jornada',
    photos: [
      {
        src: '/assets/aistudio/IMG_1584_acf2d7cd.jpeg',
        alt: 'Modelo con chaqueta de piel Degend junto a Harley-Davidson ante acueducto histórico',
        caption: 'Editorial de moda y cazadora Degend en entorno histórico monumental.',
      },
      {
        src: '/assets/aistudio/IMG_1546_55dbd79d.jpeg',
        alt: 'Harley-Davidson Sportster aparcada frente a arcos de piedra en paisaje árido',
        caption: 'Localización exterior con arcos de piedra lista para rodaje o catálogo.',
      },
    ],
  },
  {
    id: 'corporativo-escaparate',
    eventTypeValue: 'Evento Corporativo / Escaparate de Marca',
    badge: 'Empresas & Showrooms',
    title: 'Eventos Corporativos, Concesionarios y Escaparates',
    subtitle: 'Presencia estática de alto impacto para inauguraciones y stands',
    description:
      'Despliegue directo en locales comerciales, hoteles, ferias y presentaciones de marca como EuroBikes Murcia, sin sumar kilometraje y lista para exposición.',
    ctaLabel: 'Reservar para Evento de Marca',
    startingPriceLabel: 'Desde 299 €',
    photos: [
      {
        src: '/assets/aistudio/IMG_1810_0e70852e.jpeg',
        alt: 'Harley-Davidson expuesta en el interior del concesionario EuroBikes Murcia',
        caption: 'Activación en showroom interior — exposición realizada en EuroBikes Murcia.',
      },
    ],
  },
];

export const BIZUM_PHONE_DISPLAY = '672 004 671';
export const PAYPAL_EMAIL = 'wrc41971@gmail.com';
export const SAMPLE_BANK_IBAN = 'ES91 2100 0418 4502 0005 1332';
export const WHATSAPP_PHONE_DISPLAY = '672 004 671';
export const WHATSAPP_PHONE_E164 = '34672004671';

export const getWhatsAppUrl = (message: string): string =>
  `https://wa.me/${WHATSAPP_PHONE_E164}?text=${encodeURIComponent(message)}`;

export const COLLABORATOR_PARTNERS: CollaboratorPartner[] = [
  {
    id: 'collab-capricho',
    name: 'Boutique Hotel El Capricho',
    categoryLabel: 'Hotel colaborador',
    location: 'Benialí · Alicante',
    logoSrc: '/assets/partners/capricho.png',
    logoClassName: 'max-h-[86px] max-w-[94%]',
    officialUrl: 'https://www.hotelcapricho.com',
  },
  {
    id: 'collab-vivood',
    name: 'VIVOOD Landscape Hotel',
    categoryLabel: 'Hotel colaborador',
    location: 'Benimantell · Alicante',
    logoSrc: '/assets/partners/vivood.png',
    officialUrl: 'https://vivood.com',
  },
  {
    id: 'collab-fontanelles',
    name: 'Hotel Rural Mas Fontanelles',
    categoryLabel: 'Hotel colaborador',
    location: 'Biar · Alicante',
    logoSrc: '/assets/partners/fontanelles_alt.png',
    officialUrl: 'https://masfontanelles.com',
  },
  {
    id: 'collab-abaco',
    name: 'Hotel Ábaco Altea',
    categoryLabel: 'Hotel colaborador',
    location: 'Altea · Alicante',
    logoSrc: '/assets/partners/abaco.png',
    logoClassName: 'max-h-[82px] max-w-[94%]',
    officialUrl: 'https://www.hotelabaco.es',
  },
  {
    id: 'collab-parador-lorca',
    name: 'Parador de Lorca',
    categoryLabel: 'Hotel colaborador',
    location: 'Lorca · Murcia',
    logoSrc: '/assets/partners/paradores.svg',
    officialUrl: 'https://paradores.es/es/parador-de-lorca',
  },
  {
    id: 'collab-aledo',
    name: 'Hotel El Mirador de Aledo',
    categoryLabel: 'Hotel colaborador',
    location: 'Aledo · Murcia',
    logoSrc: '/assets/partners/aledo.png',
    officialUrl: 'https://www.miradordealedo.com',
  },
  {
    id: 'collab-serra-nature',
    name: 'Hotel Boutique Serra Nature',
    categoryLabel: 'Hotel colaborador',
    location: 'Serra · Valencia',
    logoSrc: '/assets/partners/serranature.jpg',
    officialUrl: 'https://serranature.com',
  },
  {
    id: 'collab-casa-sibarita',
    name: 'Hotel Boutique Casa Sibarita',
    categoryLabel: 'Hotel colaborador',
    location: 'Rafelguaraf · Valencia',
    logoSrc: '/assets/partners/sibarita.jpg',
    logoClassName: 'max-h-[82px] max-w-[92%]',
    officialUrl: 'https://www.casasibarita.com/es',
  },
  {
    id: 'collab-dos-olivos',
    name: 'Hotel Boutique Estancia Dos Olivos',
    categoryLabel: 'Hotel colaborador',
    location: 'Quesa · Valencia',
    logoSrc: '/assets/partners/olivos.svg',
    logoClassName: 'max-h-[84px] max-w-[94%]',
    officialUrl: 'https://www.estanciadosolivos.com/es',
  },
  {
    id: 'collab-balcon-nieves',
    name: 'Hotel El Balcón de las Nieves',
    categoryLabel: 'Hotel colaborador',
    location: 'La Zubia · Granada',
    logoSrc: '/assets/partners/balcon.png',
    officialUrl: 'https://elbalcondelasnieves.es',
  },
  {
    id: 'collab-castillejar',
    name: 'Cueva Castilléjar · @cuevacastillejar',
    categoryLabel: 'Casa Cueva colaboradora',
    location: 'Castilléjar · Granada',
    logoSrc: '/assets/aistudio/52B7282B-D7BC-4ECF-B7BE-423B2E611ED2_5f96dcef.PNG',
    officialUrl: 'https://www.instagram.com/cuevacastillejar/',
  },
  {
    id: 'collab-mikasa-suites',
    name: 'Mikasa Suites & Spa',
    categoryLabel: 'Hotel colaborador',
    location: 'Agua Amarga · Almería',
    logoSrc: '/assets/partners/mikasa.png',
    logoClassName: 'max-h-[68px] max-w-[94%]',
    officialUrl: 'https://www.mikasasuites.com/alojamiento/mikasa-es/',
  },
  {
    id: 'collab-villa-singular',
    name: 'Villa Singular',
    categoryLabel: 'Hotel colaborador',
    location: 'San José · Almería',
    logoSrc: '/assets/partners/villasingular.webp',
    logoClassName: 'max-h-[84px] max-w-[94%]',
    officialUrl: 'https://www.elcabosingular.com/villa-singular/',
  },
  {
    id: 'collab-spa-elia',
    name: 'Hotel & Spa Elia',
    categoryLabel: 'Hotel colaborador',
    location: 'Alcalá del Júcar · Albacete',
    logoSrc: '/assets/partners/elia.jpg',
    logoClassName: 'max-h-[82px] max-w-[94%]',
    officialUrl: 'https://hotelspaelia.com/',
  },
  {
    id: 'collab-alcala-cielo',
    name: 'De Alcalá al Cielo',
    categoryLabel: 'Hotel colaborador',
    location: 'Alcalá del Júcar · Albacete',
    logoSrc: '/assets/partners/alcalacielo.webp',
    logoClassName: 'max-h-[82px] max-w-[94%]',
    officialUrl: 'https://dealcalaalcielo.com/',
  },
  {
    id: 'collab-degend',
    name: 'Degend',
    categoryLabel: 'Equipamiento oficial',
    location: 'Prendas técnicas',
    logoSrc: '/assets/partners/degend.png',
    officialUrl: 'https://degend.com',
  },
  {
    id: 'collab-eurobikes',
    name: 'EuroBikes Murcia',
    categoryLabel: 'Boutique & Taller oficial',
    location: 'Murcia',
    logoSrc: '/assets/partners/eurobikes.svg',
    officialUrl: 'https://www.eurobikes.com',
  },
];

export const INITIAL_BIKE_REVIEWS: MotorcycleReview[] = [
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
