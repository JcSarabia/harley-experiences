import React, { useEffect } from 'react';
import { Scale, ShieldCheck, X } from 'lucide-react';
import { WHATSAPP_PHONE_DISPLAY } from '../data/catalog';

interface LegalModalProps {
  isOpen: boolean;
  activeTab: 'aviso' | 'privacidad';
  onChangeTab: (tab: 'aviso' | 'privacidad') => void;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  activeTab,
  onChangeTab,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-[#141413]/55 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="relative w-full max-w-3xl bg-[#FAF9F6] border border-black/12 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-white border-b border-black/8 shrink-0">
          <div className="flex items-center gap-2.5">
            {activeTab === 'aviso' ? (
              <Scale className="w-4 h-4 text-[#A8541D]" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-[#A8541D]" />
            )}
            <h2
              id="legal-modal-title"
              className="text-lg sm:text-xl font-serif font-semibold text-[#141413]"
            >
              Información Legal y Protección de Datos
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar información legal"
            className="h-9 w-9 rounded-full bg-[#F1EEE7] hover:bg-[#E5E0D5] flex items-center justify-center text-[#141413] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-3 pb-2 bg-[#F6F4EF] border-b border-black/8 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onChangeTab('aviso')}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
              activeTab === 'aviso'
                ? 'bg-[#141413] text-[#FAF9F6]'
                : 'bg-white text-[#57534E] border border-black/10 hover:text-[#141413]'
            }`}
          >
            Aviso Legal (LSSI-CE)
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('privacidad')}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
              activeTab === 'privacidad'
                ? 'bg-[#141413] text-[#FAF9F6]'
                : 'bg-white text-[#57534E] border border-black/10 hover:text-[#141413]'
            }`}
          >
            Protección de Datos (RGPD / LOPDGDD)
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-xs sm:text-sm text-[#57534E] leading-relaxed flex-1">
          {activeTab === 'aviso' ? (
            <>
              <div>
                <h3 className="text-sm font-semibold text-[#141413]">
                  1. Datos identificativos del titular (Art. 10 LSSI-CE)
                </h3>
                <p className="mt-1">
                  En cumplimiento de la Ley 34/2002, de 11 de julio, de Servicios de la Sociedad
                  de la Información y de Comercio Electrónico (LSSI-CE), se informa que este sitio
                  web opera bajo la denominación comercial <strong>Harley Experiences</strong>,
                  con ámbito operativo en Alicante, Valencia y Murcia, y teléfono de atención al
                  cliente por WhatsApp <strong>{WHATSAPP_PHONE_DISPLAY}</strong>.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141413]">
                  2. Objeto y condiciones de uso
                </h3>
                <p className="mt-1">
                  El presente sitio web tiene por objeto la reserva de experiencias de alquiler de
                  motocicletas, equipamiento técnico de seguridad, coordinación de estancias en
                  alojamientos colaboradores, logística de envío de equipaje y cesión de vehículos
                  para eventos y producciones audiovisuales. El acceso y uso del portal atribuye la
                  condición de usuario e implica la aceptación de estas condiciones.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141413]">
                  3. Propiedad intelectual y marcas colaboradoras
                </h3>
                <p className="mt-1">
                  Los contenidos, fotografías propias, textos y diseño de esta plataforma
                  pertenecen a Harley Experiences o cuentan con autorización de uso. Las marcas y
                  logotipos de terceros colaboradores (establecimientos hoteleros, Degend y
                  EuroBikes Murcia) pertenecen a sus respectivos propietarios y enlazan directamente
                  a sus sitios web oficiales.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141413]">
                  4. Enlaces externos y responsabilidad
                </h3>
                <p className="mt-1">
                  Las reservas hoteleras realizadas a través de los enlaces oficiales externos se
                  rigen por las condiciones propias de cada establecimiento colaborador. El titular
                  no se responsabiliza de interrupciones técnicas ajenas ni del uso indebido de la
                  motocicleta contrario al contrato firmado.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141413]">
                  5. Legislación aplicable y jurisdicción
                </h3>
                <p className="mt-1">
                  Estas condiciones se rigen por la legislación española vigente. Para cualquier
                  controversia derivada de su interpretación o cumplimiento, las partes se someten
                  a los juzgados y tribunales competentes conforme a la normativa española de
                  consumidores y usuarios.
                </p>
              </div>
            </>
          ) : (
            <>
              <div>
                <h3 className="text-sm font-semibold text-[#141413]">
                  1. Responsable del tratamiento
                </h3>
                <p className="mt-1">
                  De conformidad con el Reglamento (UE) 2016/679 (RGPD) y la Ley Orgánica 3/2018
                  (LOPDGDD), los datos personales facilitados durante la solicitud de reserva serán
                  tratados por <strong>Harley Experiences</strong> (contacto de atención al
                  cliente: {WHATSAPP_PHONE_DISPLAY}).
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141413]">
                  2. Finalidad y base jurídica del tratamiento
                </h3>
                <p className="mt-1">
                  Tratamos tus datos (nombre, correo, teléfono, número de permiso de conducción,
                  documentación identificativa de conductor/acompañante y dirección de recogida de
                  equipaje) con la exclusiva finalidad de gestionar tu reserva, verificar la aptitud
                  legal para conducir conforme a contrato, tramitar el seguro obligatorio y enviar el
                  resumen de confirmación. La base jurídica es la ejecución del contrato de alquiler
                  (art. 6.1.b RGPD) y el cumplimiento de obligaciones legales en materia de tráfico y
                  facturación (art. 6.1.c RGPD).
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141413]">
                  3. Conservación y seguridad de la información
                </h3>
                <p className="mt-1">
                  Cada reserva se conserva en un archivo interno restringido y protegido con acceso
                  autenticado únicamente durante el tiempo necesario para prestar el servicio y
                  atender las responsabilidades legales y fiscales aplicables.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141413]">
                  4. Destinatarios y comunicaciones
                </h3>
                <p className="mt-1">
                  No cedemos tus datos a terceros con fines comerciales. Únicamente podrán
                  comunicarse cuando resulte estrictamente necesario a la entidad aseguradora del
                  vehículo, a la empresa de transporte si contratas el envío de maleta y a las
                  administraciones públicas en caso de requerimiento legal o infracción de tráfico.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141413]">
                  5. Derechos de las personas interesadas
                </h3>
                <p className="mt-1">
                  Puedes ejercer en cualquier momento tus derechos de acceso, rectificación,
                  supresión, oposición, limitación del tratamiento y portabilidad escribiéndonos a
                  través de nuestro canal de contacto (WhatsApp {WHATSAPP_PHONE_DISPLAY} o correo
                  electrónico de confirmación), así como presentar una reclamación ante la Agencia
                  Española de Protección de Datos (www.aepd.es) si consideras vulnerados tus
                  derechos.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
