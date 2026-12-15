import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ZoomIn, ZoomOut } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfCanvasViewerProps {
  data: ArrayBuffer;
  title: string;
}

export const PdfCanvasViewer: React.FC<PdfCanvasViewerProps> = ({ data, title }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState<number>(1.25);
  const [numPages, setNumPages] = useState<number>(0);
  const [rendering, setRendering] = useState<boolean>(true);
  const [renderError, setRenderError] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const renderPdf = async () => {
      const host = containerRef.current;
      if (!host) return;
      setRendering(true);
      setRenderError('');
      host.innerHTML = '';

      try {
        const clonedBytes = new Uint8Array(data.slice(0));
        loadingTask = pdfjsLib.getDocument({ data: clonedBytes });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;

        setNumPages(pdfDoc.numPages);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
          if (cancelled) break;
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) break;

          const viewport = page.getViewport({ scale });
          const wrapper = document.createElement('div');
          wrapper.className =
            'bg-white rounded-lg shadow-sm border border-black/10 overflow-hidden mx-auto';
          wrapper.style.width = `${Math.floor(viewport.width)}px`;
          wrapper.style.maxWidth = '100%';

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = '100%';
          canvas.style.height = 'auto';
          canvas.style.display = 'block';
          canvas.setAttribute('aria-label', `${title} - Página ${pageNum}`);

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            await page.render({ canvas, canvasContext: ctx, viewport }).promise;
          }

          const footer = document.createElement('div');
          footer.className =
            'px-3 py-1 bg-[#FAF9F6] border-t border-black/8 text-[11px] font-mono text-[#615D57] flex justify-between';
          footer.textContent = `Página ${pageNum} de ${pdfDoc.numPages}`;

          wrapper.appendChild(canvas);
          wrapper.appendChild(footer);
          host.appendChild(wrapper);
        }
      } catch {
        if (!cancelled) {
          setRenderError(
            'No se pudo previsualizar el PDF en pantalla. Puedes usar el botón «Descargar PDF» para abrirlo en tu dispositivo.'
          );
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    };

    void renderPdf();

    return () => {
      cancelled = true;
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [data, scale, title]);

  return (
    <div className="bg-[#EFECE4]">
      <div className="px-4 py-2 bg-white border-b border-black/8 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono tabular-nums text-[#615D57]">
          {rendering
            ? 'Cargando páginas del contrato...'
            : numPages > 0
              ? `${numPages} ${numPages === 1 ? 'página' : 'páginas'}`
              : ''}
        </span>

        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.75, Math.round((s - 0.2) * 100) / 100))}
            aria-label="Reducir zoom"
            className="h-7 w-7 rounded-md bg-[#FAF9F6] hover:bg-[#EAE6DD] border border-black/12 flex items-center justify-center text-[#141413]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="w-12 text-center font-mono tabular-nums text-[11px] text-[#141413]">
            {Math.round((scale / 1.25) * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2.2, Math.round((s + 0.2) * 100) / 100))}
            aria-label="Aumentar zoom"
            className="h-7 w-7 rounded-md bg-[#FAF9F6] hover:bg-[#EAE6DD] border border-black/12 flex items-center justify-center text-[#141413]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {renderError ? (
        <div className="p-6 text-center text-xs text-[#991B1B] bg-[#FEF2F2]">
          {renderError}
        </div>
      ) : (
        <div
          ref={containerRef}
          className="p-4 max-h-[540px] overflow-y-auto space-y-4"
        />
      )}
    </div>
  );
};
