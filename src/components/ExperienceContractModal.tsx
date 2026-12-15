import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  FileText,
  Lock,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import { formatEurAmount } from '../data/catalog';
import { BookingDocumentation, UploadedDocumentRef } from '../types';
import { formatDateSpanish } from './DateRangeCalendar';

export interface DocumentationWithPreviews extends BookingDocumentation {
  previews?: Partial<
    Record<
      | 'driverDniFront'
      | 'driverDniBack'
      | 'driverLicense'
      | 'companionDniFront'
      | 'companionDniBack',
      string
    >
  >;
}

interface ExperienceContractModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAcceptAndClose: () => void;
  motorcycleName: string;
  startDate: string;
  endDate: string;
  pickupTime?: string;
  returnTime?: string;
  customerName: string;
  licenseNumber: string;
  depositEur?: number;
  totalEur: number;
  documentation: DocumentationWithPreviews;
  onChangeDocumentation: (next: DocumentationWithPreviews) => void;
  initialFocusDocs?: boolean;
}

type DocSlotKey =
  | 'driverDniFront'
  | 'driverDniBack'
  | 'driverLicense'
  | 'companionDniFront'
  | 'companionDniBack';

const CONTRACT_CLAUSES = [
  {
    title: '1. Objeto del Contrato de Experiencia',
    body: 'Harley Experiences cede temporalmente al arrendatario el uso recreativo y turístico de la motocicleta seleccionada junto con los servicios adicionales contratados (equipamiento de seguridad, reserva hotelera o logística de equipaje) durante las fechas especificadas.',
  },
  {
    title: '2. Devolución con Depósito Lleno',
    body: 'La motocicleta se entrega con el depósito de combustible al 100 % de su capacidad y deberá devolverse exactamente con el depósito lleno (gasolina 95/98 según ficha técnica). En caso de devolución con nivel inferior, se facturará el importe del carburante faltante más 25 € en concepto de gestión de repostaje.',
  },
  {
    title: '3. Requisitos del Piloto y Prohibición de Cesión',
    body: 'El conductor titular declara poseer permiso de conducción válido en España (Permiso A o A2 compatible con la cilindrada del vehículo), con al menos 2 años de antigüedad y 25 años cumplidos. Queda estrictamente prohibido ceder, subarrendar o permitir la conducción de la motocicleta a terceras personas no incluidas en el contrato.',
  },
  {
    title: '4. Documentación Obligatoria Antes de la Recogida',
    body: 'La documentación exigida (DNI por ambas caras del conductor —y del acompañante si viaja en la motocicleta— junto con el permiso de conducir en vigor) debe estar subida antes de la recogida de la moto. Sin documentación subida y verificada a la recogida de la moto no se podrá realizar la escapada, por cuestiones de seguridad y tranquilidad de los usuarios.',
  },
  {
    title: '5. Uso Permitido y Límites Geográficos',
    body: 'El vehículo solo podrá circular por carreteras pavimentadas de la red viaria dentro del territorio peninsular español. Queda prohibida la entrada en circuitos de velocidad, pistas de tierra u off-road, la realización de acrobacias o el transporte de mercancías.',
  },
  {
    title: '6. Seguro, Fianza y Responsabilidad',
    body: 'La motocicleta dispone de seguro obligatorio y cobertura a todo riesgo con franquicia de 900 €, que se preautorizará mediante tarjeta bancaria en el momento de la recogida y se liberará íntegramente tras la inspección final sin daños. Adicionalmente, en alquileres superiores a 5 días es obligatoria una fianza de 300 € incluida en el proceso de reserva y reembolsable tras la devolución sin incidencias. No están cubiertos los daños derivados de conducción bajo los efectos del alcohol o sustancias estupefacientes, negligencia manifiesta o extravío de llaves y documentación.',
  },
  {
    title: '7. Multas, Peajes e Infracciones',
    body: 'El arrendatario asume la plena responsabilidad económica y administrativa de cuantas sanciones de tráfico, multas de radar, estacionamiento o peajes se devenguen durante el periodo de posesión del vehículo.',
  },
  {
    title: '8. Material de Seguridad y Envío de Equipaje',
    body: 'Es obligatorio el uso de casco homologado durante todo el trayecto. El pack de cortesía (1 Casco Jet Clásico y 1 par de Guantes Degend) solo se incluye sin coste en la modalidad Escapada (moto + hotel colaborador); en el alquiler solo moto, el casco y los guantes llevan cargo adicional si se solicitan. Los cascos Sena con intercomunicador y las prendas Degend alquiladas deben devolverse sin roturas ni manipulaciones. En el servicio de envío de maleta al hotel existen tres modalidades de paquete (10, 20 y 30 kg) que requieren un plazo mínimo de 2 días laborables completos sin festivos entre medias; no deben incluirse dinero en efectivo, joyas ni documentación personal imprescindible.',
  },
  {
    title: '9. Cómputo de 24 h, Puntualidad y Política de Cancelación',
    body: 'Cada día de alquiler se computa por periodos completos de 24 horas a contar desde la hora de recogida acordada, aplicándose una tarifa diaria íntegra por cada tramo iniciado. Si la devolución se efectúa antes de cumplirse la hora límite del periodo contratado no existe bonificación ni reembolso parcial. La cancelación sin coste está garantizada hasta 72 horas antes del inicio de la experiencia.',
  },
];

export const ExperienceContractModal: React.FC<ExperienceContractModalProps> = ({
  isOpen,
  onClose,
  onAcceptAndClose,
  motorcycleName,
  startDate,
  endDate,
  pickupTime = '10:00',
  returnTime = '10:00',
  customerName,
  licenseNumber,
  depositEur = 0,
  totalEur,
  documentation,
  onChangeDocumentation,
  initialFocusDocs = false,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const docsSectionRef = useRef<HTMLDivElement | null>(null);
  const [hasReachedBottom, setHasReachedBottom] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showDocsUploader, setShowDocsUploader] = useState(false);
  const [activeDocTab, setActiveDocTab] = useState<'conductor' | 'acompanante'>('conductor');

  const checkScrollPosition = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 12) {
      setScrollProgress(100);
      setHasReachedBottom(true);
      return;
    }
    const pct = Math.min(100, Math.round((el.scrollTop / maxScroll) * 100));
    setScrollProgress(pct);
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 16) {
      setHasReachedBottom(true);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setHasReachedBottom(false);
    setScrollProgress(0);
    setShowDocsUploader(initialFocusDocs);
    setActiveDocTab('conductor');
    const raf = requestAnimationFrame(() => {
      if (initialFocusDocs && docsSectionRef.current) {
        docsSectionRef.current.scrollIntoView({ behavior: 'auto', block: 'start' });
        checkScrollPosition();
      } else if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
        checkScrollPosition();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen, initialFocusDocs, checkScrollPosition]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const driverUploadedCount = [
    documentation.driverDniFront,
    documentation.driverDniBack,
    documentation.driverLicense,
  ].filter(Boolean).length;

  const companionUploadedCount = [
    documentation.companionDniFront,
    documentation.companionDniBack,
  ].filter(Boolean).length;

  const hasAllDriverDocs = driverUploadedCount === 3;
  const canAcceptContract = hasReachedBottom;

  const handleOpenDocsPanel = (tab: 'conductor' | 'acompanante' = 'conductor') => {
    setShowDocsUploader(true);
    setActiveDocTab(tab);
    if (tab === 'acompanante' && !documentation.hasCompanion) {
      onChangeDocumentation({ ...documentation, hasCompanion: true });
    }
    requestAnimationFrame(() => {
      docsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const handleFileChange = (slot: DocSlotKey, file: File | undefined) => {
    if (!file) return;
    const ref: UploadedDocumentRef = {
      fileName: file.name,
      fileType: file.type || 'archivo',
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
    };

    const nextPreviews = { ...(documentation.previews || {}) };
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        onChangeDocumentation({
          ...documentation,
          hasCompanion:
            slot === 'companionDniFront' || slot === 'companionDniBack'
              ? true
              : documentation.hasCompanion,
          [slot]: ref,
          previews: {
            ...(documentation.previews || {}),
            [slot]: typeof reader.result === 'string' ? reader.result : undefined,
          },
        });
      };
      reader.readAsDataURL(file);
      return;
    }

    delete nextPreviews[slot];
    onChangeDocumentation({
      ...documentation,
      hasCompanion:
        slot === 'companionDniFront' || slot === 'companionDniBack'
          ? true
          : documentation.hasCompanion,
      [slot]: ref,
      previews: nextPreviews,
    });
  };

  const handleClearFile = (slot: DocSlotKey) => {
    const nextPreviews = { ...(documentation.previews || {}) };
    delete nextPreviews[slot];
    onChangeDocumentation({
      ...documentation,
      [slot]: undefined,
      previews: nextPreviews,
    });
  };

  const renderUploadSlot = (
    slot: DocSlotKey,
    title: string,
    subtitle: string,
    required: boolean
  ) => {
    const fileRef = documentation[slot];
    const previewSrc = documentation.previews?.[slot];

    return (
      <div className="rounded-xl bg-[#FAF9F6] border border-black/10 p-3.5 flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#141413]">
              {title}{' '}
              <span
                className={`text-[10px] font-medium ml-1 ${
                  required ? 'text-[#A8541D]' : 'text-[#615D57]'
                }`}
              >
                ({required ? 'obligatorio' : 'opcional'})
              </span>
            </p>
            <p className="text-[11px] text-[#615D57] mt-0.5">{subtitle}</p>
          </div>
          {fileRef && (
            <span className="h-5 w-5 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
              <Check className="w-3 h-3" />
            </span>
          )}
        </div>

        {fileRef ? (
          <div className="rounded-lg bg-white border border-black/10 p-2 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {previewSrc ? (
                <img
                  src={previewSrc}
                  alt={title}
                  className="w-11 h-8 rounded object-cover border border-black/10 shrink-0"
                />
              ) : (
                <div className="w-11 h-8 rounded bg-[#F1EEE7] flex items-center justify-center text-[#A8541D] shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#141413] truncate">
                  {fileRef.fileName}
                </p>
                <p className="text-[10px] text-[#615D57] font-mono tabular-nums">
                  {fileRef.sizeKb} KB
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <label className="px-2 py-1 rounded-md bg-[#F6F4EF] hover:bg-[#EAE6DD] text-[11px] font-medium text-[#141413] cursor-pointer transition-colors">
                Cambiar
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="sr-only"
                  onChange={(e) => handleFileChange(slot, e.target.files?.[0])}
                />
              </label>
              <button
                type="button"
                onClick={() => handleClearFile(slot)}
                aria-label={`Eliminar ${title}`}
                className="h-7 w-7 rounded-md hover:bg-[#FEF2F2] text-[#615D57] hover:text-[#B91C1C] flex items-center justify-center transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <label className="min-h-[42px] px-3 py-2 rounded-lg border border-dashed border-black/25 bg-white hover:border-[#A8541D] hover:bg-[#FAF9F6] flex items-center justify-center gap-2 text-xs font-medium text-[#141413] cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5 text-[#A8541D] shrink-0" />
            <span>Subir foto o PDF</span>
            <input
              type="file"
              accept="image/*,.pdf"
              className="sr-only"
              onChange={(e) => handleFileChange(slot, e.target.files?.[0])}
            />
          </label>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#141413]/55 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contract-modal-title"
    >
      <div className="relative w-full max-w-2xl bg-[#FAF9F6] border border-black/12 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[88vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-black/8 bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-4 h-4 text-[#A8541D] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-[#A8541D] font-medium">
                Lectura y documentación obligatoria
              </p>
              <h2
                id="contract-modal-title"
                className="text-lg sm:text-xl font-serif font-semibold text-[#141413] truncate"
              >
                Contrato de Experiencia y Normas Generales de Uso
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar contrato"
            className="h-9 w-9 rounded-full bg-[#F1EEE7] hover:bg-[#E5E0D5] flex items-center justify-center text-[#141413] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Reading Progress Bar + Quick "Subir documentación" Action */}
        <div className="px-6 py-2.5 bg-[#F6F4EF] border-b border-black/8 shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 flex-1">
            <div className="flex items-center justify-between text-[11px] font-medium">
              <span className={hasReachedBottom ? 'text-[#141413]' : 'text-[#615D57]'}>
                {hasReachedBottom
                  ? 'Lectura completa verificada'
                  : 'Desliza hasta el final del contrato para habilitar la firma'}
              </span>
              <span className="font-mono tabular-nums text-[#A8541D]">
                {scrollProgress}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#E5E0D5] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#A8541D] transition-all duration-150"
                style={{ width: `${scrollProgress}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleOpenDocsPanel('conductor')}
            className="min-h-[34px] px-3.5 py-1.5 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5 text-[#E5B88B]" />
            <span>Subir documentación ({driverUploadedCount}/3)</span>
          </button>
        </div>

        {/* Scrollable Legal Clauses & Documentation Section */}
        <div
          ref={scrollContainerRef}
          onScroll={checkScrollPosition}
          className="p-6 overflow-y-auto space-y-5 text-sm flex-1"
        >
          {/* Dynamic Summary Header */}
          <div className="rounded-xl bg-white border border-black/10 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[#615D57] block">Vehículo asignado</span>
              <strong className="text-[#141413]">{motorcycleName}</strong>
            </div>
            <div>
              <span className="text-[#615D57] block">Periodo de vigencia (tramos de 24 h)</span>
              <strong className="text-[#141413] font-mono tabular-nums">
                {formatDateSpanish(startDate)} ({pickupTime || 'Por confirmar'}) —{' '}
                {formatDateSpanish(endDate)} ({returnTime || 'Por confirmar'})
              </strong>
            </div>
            <div>
              <span className="text-[#615D57] block">Arrendatario y Permiso</span>
              <strong className="text-[#141413]">
                {customerName.trim() || 'Piloto titular'} ·{' '}
                {licenseNumber.trim().toUpperCase() || 'Pendiente de indicar'}
              </strong>
            </div>
            <div>
              <span className="text-[#615D57] block">Importe total de la experiencia</span>
              <strong className="text-[#A8541D] font-mono tabular-nums">
                {formatEurAmount(totalEur)} €
              </strong>
              {depositEur > 0 && (
                <span className="block text-[10px] text-[#615D57] mt-0.5">
                  Incluye {formatEurAmount(depositEur)} € de fianza reembolsable (&gt; 5 días)
                </span>
              )}
            </div>
          </div>

          {/* Documentation Upload Section inside Contract */}
          <div
            ref={docsSectionRef}
            className="rounded-2xl bg-white border border-[#A8541D]/30 p-4 sm:p-5 space-y-4 shadow-sm"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#141413]">
                  Documentación de los viajeros
                </p>
                <p className="text-[11px] text-[#615D57] mt-0.5">
                  Sube el DNI por ambas caras y el permiso de conducir del conductor (y el DNI
                  del acompañante si lo tiene).
                </p>
              </div>
              {!showDocsUploader && (
                <button
                  type="button"
                  onClick={() => handleOpenDocsPanel('conductor')}
                  className="min-h-[38px] px-4 py-2 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5 text-[#E5B88B]" />
                  <span>Subir documentación</span>
                </button>
              )}
            </div>

            <div className="rounded-xl bg-[#FDF7E5] border border-[#A8541D]/25 px-3.5 py-2.5 text-[11px] text-[#141413] leading-relaxed">
              <strong className="text-[#A8541D]">Requisito indispensable:</strong> la documentación
              debe estar subida antes de la recogida de la moto. Sin documentación subida y
              verificada a la recogida de la moto no se podrá realizar la escapada, por cuestiones
              de seguridad y tranquilidad de los usuarios.
            </div>

            {/* Conductor / Acompañante (opcional) Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenDocsPanel('conductor')}
                className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-2 border transition-colors ${
                  showDocsUploader && activeDocTab === 'conductor'
                    ? 'bg-[#141413] text-[#FAF9F6] border-[#141413]'
                    : 'bg-[#FAF9F6] text-[#141413] border-black/15 hover:border-black/35'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Conductor (Obligatorio · {driverUploadedCount}/3)</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenDocsPanel('acompanante')}
                className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-2 border transition-colors ${
                  showDocsUploader && activeDocTab === 'acompanante'
                    ? 'bg-[#141413] text-[#FAF9F6] border-[#141413]'
                    : 'bg-[#FAF9F6] text-[#141413] border-black/15 hover:border-black/35'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>
                  Acompañante (Opcional
                  {companionUploadedCount > 0 ? ` · ${companionUploadedCount}/2` : ''})
                </span>
              </button>
            </div>

            {showDocsUploader && activeDocTab === 'conductor' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                {renderUploadSlot(
                  'driverDniFront',
                  'DNI Conductor · Anverso',
                  'Cara delantera legible',
                  true
                )}
                {renderUploadSlot(
                  'driverDniBack',
                  'DNI Conductor · Reverso',
                  'Cara trasera legible',
                  true
                )}
                {renderUploadSlot(
                  'driverLicense',
                  'Permiso de conducir',
                  'Carnet A o A2 en vigor',
                  true
                )}
              </div>
            )}

            {showDocsUploader && activeDocTab === 'acompanante' && (
              <div className="space-y-3 pt-1">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#F6F4EF] rounded-xl p-3">
                  <label className="flex items-center gap-2 text-xs font-medium text-[#141413] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={documentation.hasCompanion}
                      onChange={(e) =>
                        onChangeDocumentation({
                          ...documentation,
                          hasCompanion: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-black/25 accent-[#141413]"
                    />
                    <span>Viajo con acompañante en la motocicleta</span>
                  </label>
                  {documentation.hasCompanion && (
                    <input
                      type="text"
                      placeholder="Nombre completo del acompañante (opcional)"
                      value={documentation.companionName || ''}
                      onChange={(e) =>
                        onChangeDocumentation({
                          ...documentation,
                          companionName: e.target.value,
                        })
                      }
                      className="sm:w-64 h-9 px-3 rounded-lg bg-white border border-black/12 text-xs text-[#141413] placeholder:text-[#8E8980] focus:border-[#A8541D] focus:outline-none"
                    />
                  )}
                </div>

                {documentation.hasCompanion && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {renderUploadSlot(
                      'companionDniFront',
                      'DNI Acompañante · Anverso',
                      'Cara delantera si viaja acompañante',
                      false
                    )}
                    {renderUploadSlot(
                      'companionDniBack',
                      'DNI Acompañante · Reverso',
                      'Cara trasera si viaja acompañante',
                      false
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Legal Clauses */}
          <div className="space-y-4">
            {CONTRACT_CLAUSES.map((clause) => (
              <div
                key={clause.title}
                className="rounded-xl bg-white border border-black/8 p-4 space-y-1.5"
              >
                <h3 className="text-xs font-semibold text-[#141413]">{clause.title}</h3>
                <p className="text-xs text-[#57534E] leading-relaxed">{clause.body}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-[#EFECE4] border border-black/8 px-4 py-3 text-xs text-[#141413] text-center">
            Fin del Contrato de Experiencia Harley Experiences · Documento sujeto a firma digital
            mediante aceptación previa al pago.
          </div>
        </div>

        {/* Footer with Gated Accept Button */}
        <div className="px-6 py-4 bg-white border-t border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-[#615D57]">
            {!hasReachedBottom
              ? 'Lee las 9 cláusulas hasta el final para aceptar.'
              : hasAllDriverDocs
                ? 'Lectura completa y documentación adjunta (3/3).'
                : 'Lectura completa · Recuerda subir la documentación antes de la recogida.'}
          </span>
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-full text-sm text-[#615D57] hover:text-[#141413] transition-colors"
            >
              Cerrar
            </button>
            <button
              type="button"
              disabled={!canAcceptContract}
              onClick={onAcceptAndClose}
              className={`min-h-[44px] px-6 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2 transition-all ${
                canAcceptContract
                  ? 'bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] cursor-pointer'
                  : 'bg-[#E5E0D5] text-[#8E8980] cursor-not-allowed'
              }`}
            >
              {canAcceptContract ? (
                <Check className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              <span>Aceptar normas y contrato</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
