import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatEurAmount } from '../data/catalog';
import { Motorcycle } from '../types';
import { PhotoWatermark, SafeImage } from './HarleyLogo';

interface MotorcycleDetailModalProps {
  motorcycle: Motorcycle | null;
  initialPhotoIndex?: number;
  onClose: () => void;
  onReserve: (bikeId: string) => void;
}

export const MotorcycleDetailModal: React.FC<MotorcycleDetailModalProps> = ({
  motorcycle,
  initialPhotoIndex = 0,
  onClose,
  onReserve,
}) => {
  const [photoIdx, setPhotoIdx] = useState(initialPhotoIndex);

  useEffect(() => {
    setPhotoIdx(initialPhotoIndex);
  }, [motorcycle?.id, initialPhotoIndex]);

  useEffect(() => {
    if (!motorcycle) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [motorcycle, onClose]);

  if (!motorcycle) return null;

  const photos =
    motorcycle.gallery && motorcycle.gallery.length > 0
      ? motorcycle.gallery
      : [
          {
            src: motorcycle.image,
            alt: `${motorcycle.brand} ${motorcycle.model}`,
            caption: `${motorcycle.brand} ${motorcycle.model} · Preparación custom`,
            isSample: false,
          },
        ];

  const safeIdx = photoIdx % Math.max(1, photos.length);
  const currentPhoto = photos[safeIdx];
  const hasSamplePhotos = photos.some((p) => p.isSample);

  const stepPhoto = (delta: number) => {
    setPhotoIdx((prev) => (prev + delta + photos.length) % Math.max(1, photos.length));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/55 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="moto-detail-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl rounded-2xl bg-[#FAF9F6] border border-black/10 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-white border-b border-black/8 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A8541D] font-medium">
              <span>{motorcycle.brand}</span>
              <span aria-hidden="true">·</span>
              <span>{motorcycle.displacementCc} cc</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                <span>Base {motorcycle.province}</span>
              </span>
            </div>
            <h2
              id="moto-detail-title"
              className="text-xl sm:text-2xl font-serif font-semibold text-[#141413] truncate mt-0.5"
            >
              {motorcycle.brand} {motorcycle.model}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha de la motocicleta"
            className="h-10 w-10 rounded-full bg-[#F1EEE7] hover:bg-[#E5E0D5] flex items-center justify-center text-[#141413] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto flex-1 p-6 space-y-6">
          {/* Interactive Photo Gallery */}
          <div className="rounded-2xl bg-[#181716] border border-black/15 overflow-hidden">
            <div className="relative h-[360px] sm:h-[470px] w-full bg-[#1B1A18] overflow-hidden">
              {(currentPhoto.fullFrame ?? (safeIdx === 0 && motorcycle.fullFrame)) && (
                <img
                  src={currentPhoto.src}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 brightness-90 pointer-events-none"
                />
              )}
              <SafeImage
                src={currentPhoto.src}
                alt={currentPhoto.alt}
                className={`relative z-10 w-full h-full ${
                  (currentPhoto.fullFrame ?? (safeIdx === 0 && motorcycle.fullFrame))
                    ? 'object-contain object-center'
                    : `object-cover ${currentPhoto.imageClassName || ''}`
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141413]/80 via-transparent to-black/20 pointer-events-none z-10" />

              <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-[#15803D] text-white text-[11px] font-semibold">
                  Disponible
                </span>
                {currentPhoto.isSample && (
                  <span className="px-3 py-1 rounded-full bg-[#141413]/75 backdrop-blur-sm text-[#E5B88B] text-[11px] font-medium border border-white/15 inline-flex items-center gap-1.5">
                    <Camera className="w-3 h-3" />
                    <span>Foto de muestra</span>
                  </span>
                )}
              </div>

              <span className="absolute top-3 right-3 z-20 px-2.5 py-1 rounded-full bg-[#141413]/75 backdrop-blur-sm text-[#FAF9F6] text-[11px] font-mono tabular-nums border border-white/15">
                {safeIdx + 1} / {photos.length}
              </span>

              <PhotoWatermark className="top-12 right-3 sm:right-4 w-20 sm:w-24" />

              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepPhoto(-1)}
                    aria-label="Fotografía anterior"
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full bg-[#141413]/65 hover:bg-[#141413]/90 text-[#FAF9F6] flex items-center justify-center border border-white/15 backdrop-blur-sm transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepPhoto(1)}
                    aria-label="Fotografía siguiente"
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full bg-[#141413]/65 hover:bg-[#141413]/90 text-[#FAF9F6] flex items-center justify-center border border-white/15 backdrop-blur-sm transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}

              <p className="absolute bottom-3 inset-x-4 z-20 text-xs text-[#FAF9F6]/95 font-medium truncate pointer-events-none">
                {currentPhoto.caption}
              </p>
            </div>

            {photos.length > 1 && (
              <div className="px-4 py-3 flex items-center gap-2 overflow-x-auto bg-[#181716] border-t border-white/10">
                {photos.map((photo, idx) => {
                  const isActive = idx === safeIdx;
                  return (
                    <button
                      key={photo.src}
                      type="button"
                      onClick={() => setPhotoIdx(idx)}
                      aria-label={`Ver ${photo.caption}`}
                      title={photo.caption}
                      className={`relative w-14 h-[72px] rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                        isActive
                          ? 'border-[#E5B88B] opacity-100'
                          : 'border-white/10 opacity-55 hover:opacity-95'
                      }`}
                    >
                      <SafeImage
                        src={photo.src}
                        alt={photo.alt}
                        className="w-full h-full object-cover object-center"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {hasSamplePhotos && (
            <div className="rounded-xl bg-[#FDF7E5] border border-[#A8541D]/25 px-4 py-2.5 flex items-center gap-2.5 text-xs text-[#57534E]">
              <Camera className="w-4 h-4 text-[#A8541D] shrink-0" />
              <span>
                Galería provisional con fotos de muestra de nuestra unidad — próximamente reportaje
                fotográfico definitivo.
              </span>
            </div>
          )}

          {/* Description + Highlights */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-xl bg-white border border-black/8 p-5 space-y-2.5">
                <h3 className="text-sm font-semibold text-[#141413]">
                  Descripción y carácter de la moto
                </h3>
                <div className="space-y-3">
                  {(motorcycle.detailedDescription || motorcycle.summary)
                    .split('\n\n')
                    .filter(Boolean)
                    .map((paragraph, pIdx) => (
                      <p key={pIdx} className="text-sm text-[#57534E] leading-relaxed">
                        {paragraph}
                      </p>
                    ))}
                </div>
              </div>

              {motorcycle.highlights.length > 0 && (
                <div className="rounded-xl bg-white border border-black/8 p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-[#141413]">Detalles clave</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {motorcycle.highlights.map((item) => (
                      <div
                        key={item}
                        className="flex items-center gap-2 text-xs text-[#141413] bg-[#FAF9F6] border border-black/6 rounded-lg px-3 py-2"
                      >
                        <Check className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-4">
              {motorcycle.specs && motorcycle.specs.length > 0 && (
                <div className="rounded-xl bg-white border border-black/8 overflow-hidden">
                  <div className="px-4 py-3 bg-[#F6F4EF] border-b border-black/8">
                    <h3 className="text-xs font-semibold text-[#141413]">Ficha técnica rápida</h3>
                  </div>
                  <dl className="divide-y divide-black/6 text-xs">
                    {motorcycle.specs.map((spec) => (
                      <div
                        key={spec.label}
                        className="px-4 py-2.5 flex items-baseline justify-between gap-3"
                      >
                        <dt className="text-[#615D57] shrink-0">{spec.label}</dt>
                        <dd className="text-[#141413] font-medium text-right">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              <div className="rounded-xl bg-white border border-black/8 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#141413]">
                  <ShieldCheck className="w-4 h-4 text-[#A8541D]" />
                  <span>Tarifas transparentes</span>
                </div>
                <div className="text-xs text-[#57534E] space-y-1 font-mono tabular-nums">
                  <p>
                    Solo moto: <strong className="text-[#141413]">{formatEurAmount(motorcycle.dailyRateEur)} €/día</strong> (L–V) ·{' '}
                    <strong className="text-[#141413]">{formatEurAmount(60 * (motorcycle.rateMultiplier ?? 1))} €/día</strong> (S–D)
                  </p>
                  <p>
                    Escapada con hotel: <strong className="text-[#141413]">{formatEurAmount(60 * (motorcycle.rateMultiplier ?? 1))} €/día</strong> (L–V) ·{' '}
                    <strong className="text-[#141413]">{formatEurAmount(75 * (motorcycle.rateMultiplier ?? 1))} €/día</strong> (S–D)
                  </p>
                </div>
                <p className="text-[11px] text-[#615D57] leading-relaxed pt-1">
                  En escapada con hotel seleccionado se incluye 1× Casco Jet Clásico y 1× Guantes
                  Degend de cortesía.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-6 py-4 bg-white border-t border-black/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div>
            <span className="block text-[11px] text-[#615D57]">Solo moto desde (L–V)</span>
            <span className="text-lg font-mono font-semibold tabular-nums text-[#141413]">
              {formatEurAmount(motorcycle.dailyRateEur)} € / día
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#F1EEE7] hover:bg-[#E5E0D5] text-[#141413] text-xs font-semibold transition-colors"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onReserve(motorcycle.id);
              }}
              className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <span>Ver disponibilidad y reservar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
