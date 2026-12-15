import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Eye,
  FileCheck2,
  FileText,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ClientContractRecord } from '../types';
import { PdfCanvasViewer } from './PdfCanvasViewer';

export interface NewClientContractPayload {
  clientName: string;
  idDocument: string;
  driverLicense: string;
  birthDate?: string;
  address?: string;
  phone: string;
  email?: string;
  vehicleName: string;
  licensePlate: string;
  insuranceCompany?: string;
  insurancePolicy?: string;
  pickupLocation?: string;
  rentalDatesLabel?: string;
  notes?: string;
  pdfFileName?: string;
  pdfBase64?: string;
}

interface ClientsContractsPanelProps {
  contracts: ClientContractRecord[];
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onCreateContract: (payload: NewClientContractPayload) => Promise<{ ok: boolean; error?: string }>;
  onDeleteContract: (id: string) => Promise<void>;
  onFetchPdfBlob: (id: string, download: boolean) => Promise<Blob | null>;
}

const formatFileSize = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const ClientsContractsPanel: React.FC<ClientsContractsPanelProps> = ({
  contracts,
  loading,
  error,
  onRefresh,
  onCreateContract,
  onDeleteContract,
  onFetchPdfBlob,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [pendingDeleteContract, setPendingDeleteContract] =
    useState<ClientContractRecord | null>(null);
  const [deletingContract, setDeletingContract] = useState(false);
  const [busyPdfId, setBusyPdfId] = useState<string | null>(null);
  const [previewPdf, setPreviewPdf] = useState<{
    id: string;
    title: string;
    data: ArrayBuffer;
    downloadUrl: string;
    fileName: string;
  } | null>(null);

  // Create form fields
  const [clientName, setClientName] = useState('');
  const [idDocument, setIdDocument] = useState('');
  const [driverLicense, setDriverLicense] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [vehicleName, setVehicleName] = useState('Harley-Davidson Sportster 883 Iron');
  const [licensePlate, setLicensePlate] = useState('7357 GRV');
  const [insuranceCompany, setInsuranceCompany] = useState('Allianz');
  const [insurancePolicy, setInsurancePolicy] = useState('55116793');
  const [pickupLocation, setPickupLocation] = useState('Ibi (Alicante)');
  const [rentalDatesLabel, setRentalDatesLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [pdfFileName, setPdfFileName] = useState('');
  const [pdfBase64, setPdfBase64] = useState('');

  useEffect(() => {
    return () => {
      if (previewPdf?.downloadUrl) {
        URL.revokeObjectURL(previewPdf.downloadUrl);
      }
    };
  }, [previewPdf]);

  const filteredContracts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return contracts;
    return contracts.filter(
      (c) =>
        c.clientName.toLowerCase().includes(q) ||
        c.idDocument.toLowerCase().includes(q) ||
        c.driverLicense.toLowerCase().includes(q) ||
        c.licensePlate.toLowerCase().includes(q) ||
        c.vehicleName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [contracts, searchQuery]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError('');
    const file = e.target.files?.[0];
    if (!file) {
      setPdfFileName('');
      setPdfBase64('');
      return;
    }
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setFormError('Selecciona un archivo en formato PDF (.pdf).');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFormError('El archivo PDF no puede superar los 10 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPdfFileName(file.name);
        setPdfBase64(reader.result);
      }
    };
    reader.onerror = () => {
      setFormError('No se pudo leer el archivo PDF seleccionado.');
    };
    reader.readAsDataURL(file);
  };

  const resetCreateForm = () => {
    setClientName('');
    setIdDocument('');
    setDriverLicense('');
    setBirthDate('');
    setPhone('');
    setEmail('');
    setAddress('');
    setVehicleName('Harley-Davidson Sportster 883 Iron');
    setLicensePlate('7357 GRV');
    setInsuranceCompany('Allianz');
    setInsurancePolicy('55116793');
    setPickupLocation('Ibi (Alicante)');
    setRentalDatesLabel('');
    setNotes('');
    setPdfFileName('');
    setPdfBase64('');
    setFormError('');
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!clientName.trim()) {
      setFormError('Introduce el nombre completo del cliente.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await onCreateContract({
        clientName: clientName.trim(),
        idDocument: idDocument.trim(),
        driverLicense: driverLicense.trim(),
        birthDate: birthDate.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        vehicleName: vehicleName.trim(),
        licensePlate: licensePlate.trim(),
        insuranceCompany: insuranceCompany.trim(),
        insurancePolicy: insurancePolicy.trim(),
        pickupLocation: pickupLocation.trim(),
        rentalDatesLabel: rentalDatesLabel.trim(),
        notes: notes.trim(),
        pdfFileName: pdfFileName || undefined,
        pdfBase64: pdfBase64 || undefined,
      });
      if (!result.ok) {
        setFormError(result.error || 'No se pudo guardar el contrato.');
        return;
      }
      resetCreateForm();
      setShowCreateForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePreviewPdf = async (contract: ClientContractRecord) => {
    setBusyPdfId(contract.id);
    try {
      const blob = await onFetchPdfBlob(contract.id, false);
      if (!blob) return;
      const buffer = await blob.arrayBuffer();
      if (previewPdf?.downloadUrl) {
        URL.revokeObjectURL(previewPdf.downloadUrl);
      }
      const downloadUrl = URL.createObjectURL(blob);
      setPreviewPdf({
        id: contract.id,
        title: `${contract.clientName} · ${contract.licensePlate}`,
        data: buffer,
        downloadUrl,
        fileName: contract.pdfFileName,
      });
    } finally {
      setBusyPdfId(null);
    }
  };

  const handleDownloadPdf = async (contract: ClientContractRecord) => {
    setBusyPdfId(contract.id);
    try {
      const blob = await onFetchPdfBlob(contract.id, true);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = contract.pdfFileName || `${contract.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 15000);
    } finally {
      setBusyPdfId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#141413]">
            Clientes y Contratos Guardados
          </h3>
          <p className="text-xs text-[#615D57]">
            Archivo privado bajo llave · Documentación, permisos de conducir y contratos firmados en PDF
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowCreateForm((v) => !v);
              setFormError('');
            }}
            className="h-9 px-4 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showCreateForm ? 'Cerrar formulario' : 'Añadir contrato / cliente'}</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            className="h-9 px-3.5 rounded-full bg-white hover:bg-[#F1EEE7] border border-black/12 text-xs font-medium text-[#141413] inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {/* Inline Canvas PDF Viewer (Chrome & iFrame safe, never blocked) */}
      {previewPdf && (
        <div className="rounded-xl bg-white border border-[#A8541D]/35 overflow-hidden shadow-sm">
          <div className="px-4 py-2.5 bg-[#FDF7E5] border-b border-[#A8541D]/20 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-[#A8541D] shrink-0" />
              <span className="text-xs font-semibold text-[#141413] truncate">
                {previewPdf.title} — {previewPdf.fileName}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={previewPdf.downloadUrl}
                download={previewPdf.fileName || 'contrato.pdf'}
                className="h-7 px-3 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>Descargar PDF</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(previewPdf.downloadUrl);
                  setPreviewPdf(null);
                }}
                className="h-7 px-2.5 rounded-full bg-white border border-black/12 text-xs font-medium text-[#141413] inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cerrar visor</span>
              </button>
            </div>
          </div>
          <PdfCanvasViewer data={previewPdf.data} title={previewPdf.title} />
        </div>
      )}

      {/* New Client Contract Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="rounded-xl bg-white border border-black/12 p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#141413]">
              Nuevo cliente y contrato en archivo privado
            </h4>
            <span className="text-[11px] text-[#615D57]">Solo accesible tras tu código</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[#615D57] font-medium">Nombre y apellidos *</span>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Nombre completo del conductor"
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#615D57] font-medium">DNI / NIE / Pasaporte</span>
              <input
                type="text"
                value={idDocument}
                onChange={(e) => setIdDocument(e.target.value)}
                placeholder="Ej. 546802VE"
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#615D57] font-medium">Permiso de conducir</span>
              <input
                type="text"
                value={driverLicense}
                onChange={(e) => setDriverLicense(e.target.value)}
                placeholder="Ej. M00642933S"
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#615D57] font-medium">Teléfono</span>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+34 600 000 000"
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#615D57] font-medium">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="cliente@correo.com"
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#615D57] font-medium">Fecha nacimiento</span>
              <input
                type="text"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                placeholder="DD/MM/AAAA"
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[#615D57] font-medium">Domicilio</span>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Dirección completa"
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#615D57] font-medium">Fechas / Periodo</span>
              <input
                type="text"
                value={rentalDatesLabel}
                onChange={(e) => setRentalDatesLabel(e.target.value)}
                placeholder="Ej. 14/12/2026 - 16/12/2026"
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#615D57] font-medium">Motocicleta</span>
              <input
                type="text"
                value={vehicleName}
                onChange={(e) => setVehicleName(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#615D57] font-medium">Matrícula</span>
              <input
                type="text"
                value={licensePlate}
                onChange={(e) => setLicensePlate(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#615D57] font-medium">Seguro y Póliza</span>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={insuranceCompany}
                  onChange={(e) => setInsuranceCompany(e.target.value)}
                  placeholder="Aseguradora"
                  className="w-full h-9 px-2.5 rounded-lg bg-[#FAF9F6] border border-black/12 text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={insurancePolicy}
                  onChange={(e) => setInsurancePolicy(e.target.value)}
                  placeholder="N.º Póliza"
                  className="w-full h-9 px-2.5 rounded-lg bg-[#FAF9F6] border border-black/12 text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                />
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[#615D57] font-medium">Observaciones / Notas</span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notas de entrega, kilometraje, casco, etc."
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[#615D57] font-medium">Archivo del contrato (PDF, máx. 10 MB)</span>
              <div className="flex items-center gap-2">
                <label className="h-9 px-3.5 rounded-lg bg-[#FAF9F6] hover:bg-[#F1EEE7] border border-black/12 text-xs font-medium text-[#141413] inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#A8541D]" />
                  <span>{pdfFileName ? pdfFileName : 'Adjuntar PDF'}</span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {pdfFileName && (
                  <button
                    type="button"
                    onClick={() => {
                      setPdfFileName('');
                      setPdfBase64('');
                    }}
                    className="text-[11px] text-[#B91C1C] underline"
                  >
                    Quitar
                  </button>
                )}
              </div>
            </label>
          </div>

          {formError && (
            <p role="alert" className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                resetCreateForm();
                setShowCreateForm(false);
              }}
              className="h-9 px-4 rounded-full bg-white border border-black/12 text-xs text-[#615D57]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 px-5 rounded-full bg-[#A8541D] hover:bg-[#8E4516] disabled:opacity-50 text-white text-xs font-semibold"
            >
              {submitting ? 'Guardando...' : 'Guardar en archivo privado'}
            </button>
          </div>
        </form>
      )}

      {/* Search Bar */}
      <div className="relative max-w-sm">
        <Search className="w-3.5 h-3.5 text-[#615D57] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Buscar cliente, DNI, permiso o matrícula..."
          className="w-full h-9 pl-8 pr-3 rounded-full bg-white border border-black/12 text-xs text-[#141413] focus:border-[#A8541D] focus:outline-none"
        />
      </div>

      {error && (
        <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-4 text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      {loading && contracts.length === 0 ? (
        <p className="text-sm text-[#615D57] py-8 text-center">
          Cargando archivo de clientes y contratos...
        </p>
      ) : filteredContracts.length === 0 ? (
        <div className="rounded-xl bg-white border border-black/10 p-8 text-center text-sm text-[#615D57]">
          No hay contratos registrados que coincidan con la búsqueda.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredContracts.map((c) => {
            const cleanDigits = c.phone.replace(/\D/g, '');
            const waDigits = cleanDigits.length === 9 ? `34${cleanDigits}` : cleanDigits;
            const isBusy = busyPdfId === c.id;

            return (
              <div
                key={c.id}
                className="rounded-xl bg-white border border-black/10 p-4 space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#A8541D]">{c.id}</span>
                      <span className="text-[#615D57]">·</span>
                      <span className="inline-flex items-center gap-1 text-[#15803D] font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Archivo privado
                      </span>
                      <span className="text-[#615D57]">·</span>
                      <span className="font-mono tabular-nums text-[11px] text-[#615D57]">
                        {new Date(c.createdAt).toLocaleDateString('es-ES')}
                      </span>
                    </div>

                    <h4 className="text-sm font-normal text-[#3F3D39] flex items-center gap-2">
                      <FileCheck2 className="w-4 h-4 text-[#A8541D] shrink-0" />
                      <span>
                        <strong className="font-bold text-[#141413]">Cliente:</strong>{' '}
                        {c.clientName}
                      </span>
                    </h4>

                    <p className="text-xs font-normal text-[#3F3D39]">
                      <strong className="font-bold text-[#141413]">Motocicleta:</strong>{' '}
                      {c.vehicleName} ·{' '}
                      <strong className="font-bold text-[#141413]">Matrícula:</strong>{' '}
                      <span className="font-mono font-normal">{c.licensePlate}</span>
                      {c.insuranceCompany && (
                        <>
                          {' '}
                          · <strong className="font-bold text-[#141413]">Seguro:</strong>{' '}
                          {c.insuranceCompany}
                          {c.insurancePolicy ? ` (Póliza ${c.insurancePolicy})` : ''}
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {waDigits.length >= 6 && (
                      <a
                        href={`https://wa.me/${waDigits}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-3 rounded-lg bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#15803D]/25 text-[#15803D] text-xs font-medium inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{c.phone}</span>
                      </a>
                    )}

                    {c.hasPdf && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handlePreviewPdf(c)}
                          className="h-8 px-3 rounded-lg bg-[#141413] hover:bg-[#2B2927] disabled:opacity-50 text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isBusy ? 'Abriendo...' : 'Ver contrato PDF'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDownloadPdf(c)}
                          className="h-8 px-3 rounded-lg bg-[#FAF9F6] hover:bg-[#F1EEE7] border border-black/12 text-xs font-medium text-[#141413] inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5 text-[#A8541D]" />
                          <span>Descargar</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setPendingDeleteContract(c)}
                      title="Eliminar contrato"
                      aria-label={`Eliminar contrato ${c.id}`}
                      className="h-8 w-8 rounded-lg bg-[#FAF9F6] hover:bg-[#FEF2F2] border border-black/12 text-[#615D57] hover:text-[#B91C1C] flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Detailed Client Metadata Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2.5 border-t border-black/8 text-xs">
                  <div>
                    <span className="block text-[11px] font-bold text-[#141413]">
                      Documento ID
                    </span>
                    <span className="font-mono font-normal text-[#3F3D39]">{c.idDocument}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-bold text-[#141413]">
                      Permiso de conducir
                    </span>
                    <span className="font-mono font-normal text-[#3F3D39]">
                      {c.driverLicense}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-bold text-[#141413]">
                      Fecha nacimiento / Entrega
                    </span>
                    <span className="font-normal text-[#3F3D39]">
                      {c.birthDate ? `${c.birthDate} · ` : ''}
                      {c.pickupLocation || 'Ibi (Alicante)'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-bold text-[#141413]">
                      Archivo PDF
                    </span>
                    <span className="font-mono font-normal text-[#3F3D39] text-[11px]">
                      {c.hasPdf ? `${c.pdfFileName} (${formatFileSize(c.pdfSizeBytes)})` : 'Sin PDF adjunto'}
                    </span>
                  </div>
                </div>

                {(c.address || c.rentalDatesLabel || c.notes) && (
                  <div className="text-[11px] font-normal text-[#3F3D39] space-y-0.5">
                    {c.address && (
                      <p>
                        <strong className="font-bold text-[#141413]">Domicilio:</strong>{' '}
                        {c.address}
                      </p>
                    )}
                    {c.rentalDatesLabel && (
                      <p>
                        <strong className="font-bold text-[#141413]">
                          Periodo / Referencia:
                        </strong>{' '}
                        {c.rentalDatesLabel}
                      </p>
                    )}
                    {c.notes && (
                      <p>
                        <strong className="font-bold text-[#141413]">Notas:</strong> {c.notes}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {pendingDeleteContract && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-[#141413]/55 backdrop-blur-[2px] p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-contract-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-black/12 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div className="space-y-1 min-w-0">
                <h3
                  id="confirm-delete-contract-title"
                  className="text-sm font-semibold text-[#141413]"
                >
                  ¿Seguro que quieres eliminar este contrato?
                </h3>
                <p className="text-xs text-[#615D57]">
                  <strong className="font-mono text-[#A8541D]">
                    {pendingDeleteContract.id}
                  </strong>{' '}
                  · {pendingDeleteContract.clientName} ({pendingDeleteContract.licensePlate})
                </p>
                <p className="text-xs text-[#615D57] leading-relaxed">
                  Se borrarán la ficha del cliente y el archivo PDF adjunto de forma permanente y no se puede deshacer.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingContract}
                onClick={() => setPendingDeleteContract(null)}
                className="h-9 px-4 rounded-full bg-[#FAF9F6] hover:bg-[#F1EEE7] border border-black/12 text-xs font-medium text-[#141413] disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingContract}
                onClick={async () => {
                  setDeletingContract(true);
                  try {
                    await onDeleteContract(pendingDeleteContract.id);
                    setPendingDeleteContract(null);
                  } finally {
                    setDeletingContract(false);
                  }
                }}
                className="h-9 px-4 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold disabled:opacity-50"
              >
                {deletingContract ? 'Eliminando...' : 'Sí, eliminar contrato'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
