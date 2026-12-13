import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Loader2,
  Maximize2,
  MessageSquarePlus,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { INITIAL_BIKE_REVIEWS } from '../data/catalog';
import { MotorcycleReview, ReviewPhoto, ReviewRatings } from '../types';

interface BikeReviewsSectionProps {
  onOpenPhoto: (payload: {
    src: string;
    alt: string;
    caption: string;
    categoryTitle: string;
    photos: { src: string; alt: string; caption: string }[];
    activeIndex: number;
  }) => void;
}

const RATING_CATEGORIES: Array<{
  key: keyof ReviewRatings;
  label: string;
  hint: string;
}> = [
  { key: 'experiencia', label: 'Experiencia', hint: 'Conducción, ruta y sensaciones' },
  { key: 'entrega', label: 'Entrega', hint: 'Puntualidad y explicación de la moto' },
  { key: 'limpieza', label: 'Limpieza', hint: 'Cuidado y presentación de la 883' },
  { key: 'comunicacion', label: 'Comunicación', hint: 'Trato y rapidez antes y durante la ruta' },
];

const ROUTE_PRESETS = [
  'Escapada con hotel boutique',
  'Alquiler solo moto',
  'Boda VIP / Sesión fotográfica',
  'Ruta por Costa Blanca / Alicante',
];

const DEFAULT_RATINGS: ReviewRatings = {
  experiencia: 5,
  entrega: 5,
  limpieza: 5,
  comunicacion: 5,
};

const compressReviewImage = (file: File): Promise<ReviewPhoto> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la fotografía.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Archivo de imagen vacío.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no compatible.'));
      img.onload = () => {
        const maxSide = 1400;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ name: file.name, dataUrl: result });
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        resolve({ name: file.name, dataUrl: compressed });
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });

const formatReviewDate = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const BikeReviewsSection: React.FC<BikeReviewsSectionProps> = ({ onOpenPhoto }) => {
  const [reviews, setReviews] = useState<MotorcycleReview[]>(INITIAL_BIKE_REVIEWS);
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);

  const [authorName, setAuthorName] = useState('');
  const [routeLabel, setRouteLabel] = useState('');
  const [comment, setComment] = useState('');
  const [ratings, setRatings] = useState<ReviewRatings>(DEFAULT_RATINGS);
  const [photos, setPhotos] = useState<ReviewPhoto[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    const loadReviews = async () => {
      try {
        const res = await fetch('/api/reviews');
        if (!res.ok) return;
        const data = (await res.json()) as { reviews?: MotorcycleReview[] };
        if (active && Array.isArray(data.reviews) && data.reviews.length > 0) {
          setReviews(data.reviews);
        }
      } catch {
        // Silent fallback when offline
      } finally {
        if (active) setLoading(false);
      }
    };
    loadReviews();
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    if (reviews.length === 0) {
      return {
        overall: 0,
        experiencia: 0,
        entrega: 0,
        limpieza: 0,
        comunicacion: 0,
      };
    }
    const sum = reviews.reduce(
      (acc, r) => ({
        overall: acc.overall + r.overallRating,
        experiencia: acc.experiencia + r.ratings.experiencia,
        entrega: acc.entrega + r.ratings.entrega,
        limpieza: acc.limpieza + r.ratings.limpieza,
        comunicacion: acc.comunicacion + r.ratings.comunicacion,
      }),
      { overall: 0, experiencia: 0, entrega: 0, limpieza: 0, comunicacion: 0 }
    );
    const n = reviews.length;
    return {
      overall: Math.round((sum.overall / n) * 10) / 10,
      experiencia: Math.round((sum.experiencia / n) * 10) / 10,
      entrega: Math.round((sum.entrega / n) * 10) / 10,
      limpieza: Math.round((sum.limpieza / n) * 10) / 10,
      comunicacion: Math.round((sum.comunicacion / n) * 10) / 10,
    };
  }, [reviews]);

  const handlePhotoFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError('');
    const remainingSlots = Math.max(0, 4 - photos.length);
    if (remainingSlots === 0) {
      setError('Puedes subir hasta un máximo de 4 fotografías por reseña.');
      return;
    }

    const picked = Array.from(fileList)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, remainingSlots);

    if (picked.length === 0) {
      setError('Selecciona únicamente archivos de imagen (JPG, PNG o WebP).');
      return;
    }

    setUploadingPhotos(true);
    try {
      const processed = await Promise.all(picked.map(compressReviewImage));
      setPhotos((prev) => [...prev, ...processed].slice(0, 4));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No pudimos procesar alguna de las fotografías.'
      );
    } finally {
      setUploadingPhotos(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmittedNotice(false);

    if (!authorName.trim()) {
      setError('Indica tu nombre o iniciales para publicar la reseña.');
      return;
    }
    if (!comment.trim()) {
      setError('Cuéntanos brevemente cómo fue tu experiencia con la Harley 883 Iron.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName: authorName.trim(),
          routeLabel: routeLabel.trim() || undefined,
          ratings,
          comment: comment.trim(),
          photos,
        }),
      });
      const data = (await res.json()) as { review?: MotorcycleReview; error?: string };
      if (!res.ok || !data.review) {
        setError(data.error || 'No se pudo publicar la reseña en este momento.');
        return;
      }

      setReviews((prev) => [data.review!, ...prev]);
      setAuthorName('');
      setRouteLabel('');
      setComment('');
      setRatings(DEFAULT_RATINGS);
      setPhotos([]);
      setSubmittedNotice(true);
      setComposerOpen(false);
    } catch {
      setError('Error de conexión al guardar la reseña. Inténtalo de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  const showForm = composerOpen || (!loading && reviews.length === 0);

  return (
    <div id="resenas" className="pt-8 border-t border-black/10 space-y-8">
      {/* Header + Global Scoreboard */}
      <div className="rounded-2xl bg-[#FAF9F6] border border-black/10 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs text-[#A8541D] font-medium inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Reseñas · Harley 883 Iron</span>
            </p>
            <h3 className="font-serif font-semibold text-2xl sm:text-3xl text-[#141413]">
              Valoraciones reales y fotos de nuestros viajeros
            </h3>
            <p className="text-sm text-[#57534E] leading-relaxed">
              Valora tu ruta puntuando del 1 al 5 la experiencia, la entrega, la limpieza y la
              comunicación, y comparte fotografías de tu jornada en la Harley 883 Iron.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div className="rounded-xl bg-white border border-black/10 px-4 py-3 flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-[#FDF7E5] border border-[#A8541D]/25 flex items-center justify-center">
                <Star className="w-5 h-5 text-[#A8541D] fill-[#A8541D]" />
              </div>
              <div>
                <p className="text-xl font-mono font-semibold tabular-nums text-[#141413] leading-none">
                  {reviews.length > 0 ? `${stats.overall.toFixed(1)} / 5` : '— / 5'}
                </p>
                <p className="text-[11px] text-[#615D57] mt-1">
                  {reviews.length === 0
                    ? 'Aún sin reseñas'
                    : reviews.length === 1
                      ? '1 reseña publicada'
                      : `${reviews.length} reseñas publicadas`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSubmittedNotice(false);
                setComposerOpen((prev) => !prev);
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <MessageSquarePlus className="w-4 h-4 text-[#E5B88B]" />
              <span>{showForm && reviews.length > 0 ? 'Ocultar formulario' : 'Escribir reseña y subir fotos'}</span>
            </button>
          </div>
        </div>

        {/* 4 Category Score Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {RATING_CATEGORIES.map((cat) => {
            const avg = stats[cat.key];
            const pct = reviews.length > 0 ? (avg / 5) * 100 : 0;
            return (
              <div
                key={cat.key}
                className="rounded-xl bg-white border border-black/8 p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#141413]">{cat.label}</span>
                  <span className="text-xs font-mono font-semibold tabular-nums text-[#A8541D] inline-flex items-center gap-1">
                    <Star className="w-3 h-3 fill-[#A8541D] text-[#A8541D]" />
                    {reviews.length > 0 ? avg.toFixed(1) : '—'}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#EFECE4] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#A8541D] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#615D57] leading-snug">{cat.hint}</p>
              </div>
            );
          })}
        </div>

        {submittedNotice && (
          <div
            role="status"
            className="rounded-xl bg-[#F0FDF4] border border-[#15803D]/25 px-4 py-3 flex items-center gap-2.5 text-xs text-[#15803D] font-medium"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              ¡Gracias por tu valoración! Tu reseña y tus fotografías ya se muestran en el apartado
              de la Harley 883 Iron.
            </span>
          </div>
        )}
      </div>

      {/* Interactive Review & Photo Upload Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-[#FDF7E5] border border-[#A8541D]/25 p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-black/8 pb-4">
            <div>
              <h4 className="font-serif font-semibold text-xl text-[#141413]">
                Comparte tu reseña de la Harley 883 Iron
              </h4>
              <p className="text-xs text-[#615D57] mt-0.5">
                Puntúa los cuatro apartados y adjunta hasta 4 fotos reales de tu escapada o evento.
              </p>
            </div>
            {reviews.length > 0 && (
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="text-xs font-medium text-[#615D57] hover:text-[#141413] self-start sm:self-auto"
              >
                Cerrar
              </button>
            )}
          </div>

          {/* 4 Interactive Star Rating Pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {RATING_CATEGORIES.map((cat) => {
              const currentScore = ratings[cat.key];
              return (
                <div
                  key={cat.key}
                  className="rounded-xl bg-white border border-black/10 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#141413]">{cat.label}</span>
                    <span className="text-xs font-mono font-semibold text-[#A8541D] tabular-nums">
                      {currentScore}/5
                    </span>
                  </div>
                  <div
                    className="flex items-center gap-1"
                    role="radiogroup"
                    aria-label={`Puntuación de ${cat.label}`}
                  >
                    {[1, 2, 3, 4, 5].map((value) => {
                      const filled = value <= currentScore;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() =>
                            setRatings((prev) => ({
                              ...prev,
                              [cat.key]: value,
                            }))
                          }
                          aria-label={`${value} estrellas para ${cat.label}`}
                          className="p-1 rounded-md hover:scale-110 transition-transform focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#A8541D]"
                        >
                          <Star
                            className={`w-5 h-5 ${
                              filled
                                ? 'text-[#A8541D] fill-[#A8541D]'
                                : 'text-[#D6D0C4] hover:text-[#A8541D]/60'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[#615D57]">{cat.hint}</p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#141413]">Tu nombre *</span>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Ej. Carlos M."
                maxLength={80}
                required
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-black/15 text-sm text-[#141413] focus:border-[#A8541D] focus:outline-none"
              />
            </label>

            <div className="space-y-1.5">
              <label htmlFor="review-route-input" className="block text-xs font-semibold text-[#141413]">
                Experiencia o ruta realizada (opcional)
              </label>
              <input
                id="review-route-input"
                type="text"
                value={routeLabel}
                onChange={(e) => setRouteLabel(e.target.value)}
                placeholder="Ej. Escapada en La Vall de Gallinera"
                maxLength={100}
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-black/15 text-sm text-[#141413] focus:border-[#A8541D] focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {ROUTE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRouteLabel(preset)}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] border transition-colors ${
                      routeLabel === preset
                        ? 'bg-[#141413] text-[#FAF9F6] border-[#141413]'
                        : 'bg-white text-[#57534E] border-black/10 hover:border-black/25'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#141413]">Tu opinión *</span>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              maxLength={1500}
              required
              placeholder="Cuéntanos qué te pareció la Harley 883 Iron, la puntualidad en la entrega, el estado de limpieza y nuestra atención..."
              className="w-full p-3.5 rounded-xl bg-white border border-black/15 text-sm text-[#141413] focus:border-[#A8541D] focus:outline-none resize-y"
            />
          </label>

          {/* Photo Uploader */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#141413] inline-flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-[#A8541D]" />
                  <span>Subir fotografías (opcional, hasta 4 fotos)</span>
                </p>
                <p className="text-[11px] text-[#615D57] mt-0.5">
                  Comparte fotos de la moto en tu ruta, parada en el hotel o sesión.
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => handlePhotoFiles(e.target.files)}
                className="hidden"
                id="review-photo-upload"
              />
              <button
                type="button"
                disabled={uploadingPhotos || photos.length >= 4}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-white hover:bg-[#EFECE4] disabled:opacity-50 border border-black/15 text-xs font-semibold text-[#141413] inline-flex items-center gap-1.5 transition-colors"
              >
                {uploadingPhotos ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A8541D]" />
                ) : (
                  <Upload className="w-3.5 h-3.5 text-[#A8541D]" />
                )}
                <span>
                  {uploadingPhotos
                    ? 'Procesando fotos...'
                    : `Añadir fotos (${photos.length}/4)`}
                </span>
              </button>
            </div>

            {photos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {photos.map((photo, idx) => (
                  <div
                    key={`${photo.name}-${idx}`}
                    className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#1B1A18] border border-black/15 group"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={photo.name}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPhotos((prev) => prev.filter((_, photoIdx) => photoIdx !== idx))
                      }
                      aria-label={`Eliminar fotografía ${idx + 1}`}
                      className="absolute top-2 right-2 h-7 w-7 rounded-full bg-[#141413]/80 hover:bg-[#B91C1C] text-white flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-2.5"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting || uploadingPhotos}
              className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#141413] hover:bg-[#2B2927] disabled:opacity-60 text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-2 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Publicando reseña...</span>
                </>
              ) : (
                <>
                  <Star className="w-4 h-4 text-[#E5B88B] fill-[#E5B88B]" />
                  <span>Publicar reseña</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Published Reviews Grid */}
      {loading ? (
        <div className="py-6 text-center text-xs text-[#615D57]">
          Cargando valoraciones...
        </div>
      ) : reviews.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {reviews.map((review) => {
            const galleryPhotos = (review.photos || []).map((p, idx) => ({
              src: p.dataUrl,
              alt: `Foto compartida por ${review.authorName} (${idx + 1})`,
              caption: `${review.authorName}${review.routeLabel ? ` · ${review.routeLabel}` : ''} — ${review.overallRating.toFixed(1)}/5`,
              imageClassName: p.imageClassName,
            }));

            return (
              <article
                key={review.id}
                className="rounded-2xl bg-[#FAF9F6] border border-black/10 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_2px_10px_rgba(20,20,19,0.03)]"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#141413]">
                        {review.authorName}
                      </p>
                      <p className="text-[11px] text-[#615D57] mt-0.5">
                        {formatReviewDate(review.createdAt)}
                        {review.routeLabel ? ` · ${review.routeLabel}` : ''}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white border border-black/10 text-xs font-mono font-semibold tabular-nums text-[#141413] inline-flex items-center gap-1 shrink-0">
                      <Star className="w-3.5 h-3.5 text-[#A8541D] fill-[#A8541D]" />
                      {review.overallRating.toFixed(1)}
                    </span>
                  </div>

                  {/* 4 Category Mini Badges */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {RATING_CATEGORIES.map((cat) => (
                      <div
                        key={cat.key}
                        className="rounded-lg bg-white border border-black/8 px-2.5 py-1.5 flex items-center justify-between gap-1"
                      >
                        <span className="text-[10px] font-medium text-[#615D57] truncate">
                          {cat.label}
                        </span>
                        <span className="text-[11px] font-mono font-semibold text-[#A8541D] tabular-nums shrink-0">
                          {review.ratings[cat.key]}★
                        </span>
                      </div>
                    ))}
                  </div>

                  <p className="text-sm text-[#3F3C38] leading-relaxed whitespace-pre-line">
                    {review.comment}
                  </p>
                </div>

                {galleryPhotos.length > 0 && (
                  <div
                    className={`grid gap-2.5 pt-2 border-t border-black/8 ${
                      galleryPhotos.length === 1
                        ? 'grid-cols-1 max-w-xs'
                        : galleryPhotos.length === 2
                          ? 'grid-cols-2'
                          : 'grid-cols-2 sm:grid-cols-4'
                    }`}
                  >
                    {galleryPhotos.map((photo, idx) => (
                      <button
                        key={`${review.id}-photo-${idx}`}
                        type="button"
                        onClick={() =>
                          onOpenPhoto({
                            src: photo.src,
                            alt: photo.alt,
                            caption: photo.caption,
                            categoryTitle: `Reseña de ${review.authorName} · Harley 883 Iron`,
                            photos: galleryPhotos,
                            activeIndex: idx,
                          })
                        }
                        className={`group relative rounded-xl overflow-hidden bg-[#1B1A18] border border-black/10 hover:border-[#A8541D]/60 transition-colors ${
                          galleryPhotos.length <= 2 ? 'aspect-[4/5]' : 'aspect-square'
                        }`}
                      >
                        <img
                          src={photo.src}
                          alt={photo.alt}
                          className={`w-full h-full object-cover ${
                            photo.imageClassName || 'object-center'
                          } group-hover:scale-105 transition-transform duration-300`}
                        />
                        <span className="absolute top-2 right-2 h-7 w-7 rounded-full bg-[#141413]/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Maximize2 className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};
