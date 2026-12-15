import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  formatEurAmount,
  getHotelById,
  getLuggagePackageById,
  getWhatsAppUrl,
} from '../data/catalog';
import { RentalBooking } from '../types';
import { formatDateSpanish } from './DateRangeCalendar';
import { WhatsAppOfficialIcon } from './HarleyLogo';

interface ThankYouReservationModalProps {
  booking: RentalBooking | null;
  onClose: () => void;
}

const PAYMENT_LABELS: Record<string, string> = {
  bizum: 'Bizum (pago confirmado)',
  paypal: 'PayPal (pago confirmado)',
  transfer: 'Transferencia bancaria (confirmada)',
};

export const hasCompleteRentalDocumentation = (booking: RentalBooking): boolean =>
  Boolean(
    booking.documentation?.driverDniFront &&
      booking.documentation?.driverDniBack &&
      booking.documentation?.driverLicense
  );

export const buildRentalSummaryText = (booking: RentalBooking): string => {
  const pkg = booking.luggageWeightId
    ? getLuggagePackageById(booking.luggageWeightId)
    : null;
  const hotelLine =
    booking.hotelMode === 'partner' && booking.hotelName
      ? `${booking.hotelName} (${booking.nights} ${booking.nights === 1 ? 'noche' : 'noches'})`
      : booking.hotelMode === 'own' && booking.ownHotelName
        ? `Hotel propio: ${booking.ownHotelName} (${booking.ownHotelAddress || ''})`
        : 'Sin alojamiento';

  const luggageLine =
    booking.luggageOptionId !== 'none'
      ? `Envío de maleta ${pkg ? `${pkg.weightKg} kg` : ''} (${
          booking.luggageOptionId === 'round-trip' ? 'Ida y vuelta' : 'Solo ida'
        }) — ${booking.luggageHotelName || ''}`
      : 'Sin envío de maleta';

  const paymentLabel =
    (booking.paymentMethod && PAYMENT_LABELS[booking.paymentMethod]) ||
    'Pendiente de verificación';

  const hasDocs = hasCompleteRentalDocumentation(booking);
  const selectedDayText =
    booking.startDate === booking.endDate
      ? formatDateSpanish(booking.startDate)
      : `${formatDateSpanish(booking.startDate)} al ${formatDateSpanish(booking.endDate)}`;
  const docsReminderLine = hasDocs
    ? `Documentación: Subida previamente. El día seleccionado (${selectedDayText}) deberás mostrar la documentación original para verificar tu identidad.`
    : `NOTA IMPORTANTE — DOCUMENTACIÓN PENDIENTE: Has reservado sin subir todavía tu documentación (DNI por ambas caras y permiso de conducir vigente). Hasta que no subas tu documentación, no podrás disfrutar de la reserva en el día seleccionado (${selectedDayText}), donde además deberás mostrar la documentación original para verificar tu identidad.`;

  return [
    `HARLEY EXPERIENCES — RESUMEN DE RESERVA`,
    `Referencia: ${booking.id}`,
    `Piloto titular: ${booking.customerName}`,
    `Email: ${booking.customerEmail} · Teléfono: ${booking.customerPhone}`,
    `Permiso de conducción: ${booking.licenseNumber}`,
    `Motocicleta: ${booking.motorcycleName}`,
    `Fechas: ${formatDateSpanish(booking.startDate)} (${booking.pickupTime || '—'} h) al ${formatDateSpanish(booking.endDate)} (${booking.returnTime || '—'} h) — ${booking.days} ${booking.days === 1 ? 'día' : 'días'}`,
    `Pack cortesía: ${booking.complimentaryPackIncluded ? 'Incluido en escapada (1 Casco Jet + 1 Guantes Degend)' : 'No incluido (solo moto: casco y guantes con cargo si se solicitan)'}`,
    `${booking.complimentaryPackIncluded ? 'Equipamiento adicional' : 'Cascos y equipamiento'}: ${booking.gearTotalEur} €`,
    `Alojamiento: ${hotelLine}`,
    `Equipaje: ${luggageLine}`,
    `Método de pago seleccionado: ${paymentLabel}${
      booking.paymentReference && booking.paymentReference !== booking.id
        ? ` · Código de pago: ${booking.paymentReference}`
        : ''
    }`,
    `${
      (booking.depositEur ?? 0) > 0
        ? `Fianza reembolsable (> 5 días): ${formatEurAmount(booking.depositEur ?? 0)} €\n`
        : ''
    }Importe total: ${formatEurAmount(booking.totalEur)} €`,
    ``,
    docsReminderLine,
  ].join('\n');
};

export const ThankYouReservationModal: React.FC<ThankYouReservationModalProps> = ({
  booking,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!booking) return null;

  const summaryText = buildRentalSummaryText(booking);
  const hasDocs = hasCompleteRentalDocumentation(booking);
  const partnerHotel = booking.hotelId ? getHotelById(booking.hotelId) : undefined;
  const paymentLabel =
    (booking.paymentMethod && PAYMENT_LABELS[booking.paymentMethod]) || 'Confirmado';

  const mailtoHref = `mailto:${encodeURIComponent(
    booking.customerEmail
  )}?subject=${encodeURIComponent(
    `Resumen de tu reserva ${booking.id} — Harley Experiences`
  )}&body=${encodeURIComponent(
    `¡Gracias por tu reserva, ${booking.customerName}!\n\n${summaryText}`
  )}`;

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#141413]/65 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="thank-you-modal-title"
    >
      <div className="relative w-full max-w-2xl bg-[#FAF9F6] border border-black/12 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 bg-[#141413] text-[#FAF9F6] shrink-0">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <p className="text-xs font-mono tabular-nums text-[#E5B88B]">
                Referencia {booking.id} · {paymentLabel}
              </p>
              <h2
                id="thank-you-modal-title"
                className="text-xl sm:text-2xl font-serif font-semibold text-[#FDF7E5] mt-0.5"
              >
                ¡Gracias por tu reserva, {booking.customerName}!
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar confirmación"
            className="h-9 w-9 rounded-full bg-white/10 hover:bg-white/20 text-[#FDF7E5] flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Storage & Email Dispatch Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#F0FDF4] border border-[#15803D]/30 p-3.5 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-semibold text-[#141413]">
                  Reserva guardada de forma segura
                </p>
                <p className="text-[#57534E] mt-0.5">
                  Registrada en nuestro archivo interno privado para su gestión, verificación y
                  control.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-black/10 p-3.5 flex items-start gap-2.5">
              <Mail className="w-4 h-4 text-[#A8541D] shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-semibold text-[#141413]">
                  {booking.emailStatus === 'sent'
                    ? 'Resumen enviado por correo'
                    : 'Resumen listo para tu correo'}
                </p>
                <p className="text-[#57534E] mt-0.5">
                  {booking.emailStatusNote ||
                    `Destinatario: ${booking.customerEmail}. Puedes enviarlo o copiarlo justo abajo.`}
                </p>
              </div>
            </div>
          </div>

          {!hasDocs && (
            <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-4 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed text-[#7F1D1D]">
                <p className="font-semibold">
                  Nota importante: falta subir tu documentación
                </p>
                <p className="mt-0.5">
                  Has completado la reserva sin subir todavía tu DNI (ambas caras) y permiso de
                  conducir. <strong>Hasta que no subas tu documentación no podrás disfrutar de la
                  reserva en el día seleccionado ({formatDateSpanish(booking.startDate)})</strong>,
                  donde además deberás mostrar la <strong>documentación original</strong> para
                  verificar tu identidad.
                </p>
              </div>
            </div>
          )}

          {/* Complete Summary Table */}
          <div className="rounded-xl bg-white border border-black/10 divide-y divide-black/8 text-sm">
            <div className="flex items-center justify-between px-4 py-3 gap-3">
              <span className="text-[#615D57]">Motocicleta</span>
              <span className="font-semibold text-[#141413] text-right">
                {booking.motorcycleName}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3 gap-3">
              <span className="text-[#615D57]">Periodo (cómputo 24 h)</span>
              <span className="font-mono text-xs text-[#141413] text-right">
                {formatDateSpanish(booking.startDate)} ({booking.pickupTime || '—'} h) →{' '}
                {formatDateSpanish(booking.endDate)} ({booking.returnTime || '—'} h)
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3 gap-3">
              <span className="text-[#615D57]">Alojamiento</span>
              <span className="text-[#141413] text-right">
                {booking.hotelMode === 'partner' && booking.hotelName
                  ? `${booking.hotelName} (${booking.nights} ${
                      booking.nights === 1 ? 'noche' : 'noches'
                    })`
                  : booking.hotelMode === 'own' && booking.ownHotelName
                    ? `Tu hotel: ${booking.ownHotelName}`
                    : 'Sin hotel'}
              </span>
            </div>
            {booking.luggageOptionId !== 'none' && (
              <div className="flex items-center justify-between px-4 py-3 gap-3">
                <span className="text-[#615D57]">Envío de maleta</span>
                <span className="text-[#141413] text-right">
                  {booking.luggageWeightId || '10 kg'} ·{' '}
                  {booking.luggageOptionId === 'round-trip' ? 'Ida y vuelta' : 'Solo ida'} (
                  {booking.luggagePriceEur ?? 0} €)
                </span>
              </div>
            )}
            <div className="flex items-center justify-between px-4 py-3 gap-3">
              <span className="text-[#615D57]">Método de pago</span>
              <span className="font-medium text-[#141413] text-right">{paymentLabel}</span>
            </div>
            {(booking.depositEur ?? 0) > 0 && (
              <div className="flex items-center justify-between px-4 py-3 gap-3 bg-[#FDF7E5]">
                <span className="text-[#141413]">Fianza reembolsable (&gt; 5 días)</span>
                <span className="font-mono font-semibold text-[#A8541D] text-right">
                  {formatEurAmount(booking.depositEur ?? 0)} €
                </span>
              </div>
            )}
            <div className="flex items-center justify-between px-4 py-3.5 bg-[#F6F4EF]">
              <span className="font-semibold text-[#141413]">Importe total</span>
              <span className="text-lg font-mono font-semibold tabular-nums text-[#A8541D]">
                {formatEurAmount(booking.totalEur)} €
              </span>
            </div>
          </div>

          {partnerHotel && (
            <div className="rounded-xl bg-[#FDF7E5] border border-[#A8541D]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-[#57534E]">
                <p className="font-semibold text-[#141413]">
                  Alojamiento en {partnerHotel.name}
                </p>
                <p className="mt-0.5">
                  Si necesitas revisar fechas o condiciones en su web oficial, accede directamente:
                </p>
              </div>
              <a
                href={partnerHotel.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-4 py-2 rounded-full bg-white hover:bg-[#FAF9F6] border border-black/15 text-xs font-semibold text-[#141413] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <span>Web oficial del hotel</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#A8541D]" />
              </a>
            </div>
          )}

          {/* Action Buttons: Email Summary, Copy, WhatsApp, Close */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={mailtoHref}
                className="min-h-[42px] px-4 py-2 rounded-full bg-[#A8541D] hover:bg-[#8E4416] text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Enviar resumen por correo</span>
              </a>

              <button
                type="button"
                onClick={handleCopySummary}
                className="min-h-[42px] px-4 py-2 rounded-full bg-white hover:bg-[#F1EEE7] border border-black/15 text-[#141413] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>Resumen copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar resumen</span>
                  </>
                )}
              </button>

              <a
                href={getWhatsAppUrl(
                  `Hola Harley Experiences, acabo de realizar la reserva ${booking.id} (${booking.motorcycleName}) por ${paymentLabel}. Tengo una consulta.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                title="Consultar por WhatsApp"
                aria-label="Contactar por WhatsApp"
                className="rounded-full shadow-md shadow-black/15 transition-transform duration-150 hover:scale-110 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
              >
                <WhatsAppOfficialIcon className="w-10 h-10" />
              </a>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-5 py-2 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold transition-colors ml-auto"
            >
              Volver a la web
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
