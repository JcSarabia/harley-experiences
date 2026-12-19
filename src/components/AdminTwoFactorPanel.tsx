import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  QrCode,
  ShieldCheck,
  ShieldOff,
  Smartphone,
} from 'lucide-react';

interface AdminTwoFactorPanelProps {
  authToken: string;
  sessionAuthMethod: 'pin' | 'totp' | 'totp-trusted-device';
  onStatusChanged: () => void;
}

interface TwoFactorStatus {
  totpConfigured: boolean;
  totpEnvManaged: boolean;
  totpEnabledAt: string | null;
  allowPinOnly: boolean;
  deviceTrusted?: boolean;
}

interface SetupPayload {
  qrDataUrl: string;
  manualSecret: string;
  manualSecretFormatted: string;
}

export const AdminTwoFactorPanel: React.FC<AdminTwoFactorPanelProps> = ({
  authToken,
  sessionAuthMethod,
  onStatusChanged,
}) => {
  const [status, setStatus] = useState<TwoFactorStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [info, setInfo] = useState<string>('');

  const [setupData, setSetupData] = useState<SetupPayload | null>(null);
  const [generatingQr, setGeneratingQr] = useState<boolean>(false);
  const [verifyCode, setVerifyCode] = useState<string>('');
  const [verifying, setVerifying] = useState<boolean>(false);

  const [justEnabledEnvSecret, setJustEnabledEnvSecret] = useState<string>('');
  const [copiedField, setCopiedField] = useState<string>('');

  const [showDisableForm, setShowDisableForm] = useState<boolean>(false);
  const [disablePin, setDisablePin] = useState<string>('');
  const [disabling, setDisabling] = useState<boolean>(false);
  const [forgettingDevice, setForgettingDevice] = useState<boolean>(false);

  const loadStatus = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/2fa/status', {
        credentials: 'same-origin',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        setError('No se pudo consultar el estado de seguridad.');
        return;
      }
      const data = (await res.json()) as TwoFactorStatus;
      setStatus(data);
    } catch {
      setError('Error de conexión al comprobar el estado del doble factor.');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleCopy = async (value: string, fieldId: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(fieldId);
      window.setTimeout(() => setCopiedField(''), 2000);
    } catch {
      // Clipboard may be blocked in some previews
    }
  };

  const handleGenerateQr = async () => {
    setGeneratingQr(true);
    setError('');
    setInfo('');
    setVerifyCode('');
    setJustEnabledEnvSecret('');
    try {
      const res = await fetch('/api/admin/2fa/setup', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as SetupPayload & { error?: string };
      if (!res.ok || !data.qrDataUrl) {
        setError(data.error || 'No se pudo generar el código QR.');
        return;
      }
      setSetupData(data);
    } catch {
      setError('Error de conexión al generar el código QR.');
    } finally {
      setGeneratingQr(false);
    }
  };

  const handleEnableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(verifyCode)) {
      setError('Introduce el código de 6 dígitos que muestra tu app autenticadora.');
      return;
    }
    setVerifying(true);
    setError('');
    setInfo('');
    try {
      const res = await fetch('/api/admin/2fa/enable', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ totpCode: verifyCode, rememberDevice: true }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        envSecretValue?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'No se pudo activar el doble factor.');
        return;
      }
      setSetupData(null);
      setVerifyCode('');
      setJustEnabledEnvSecret(data.envSecretValue || '');
      setInfo(
        'Doble factor (QR móvil) activado correctamente. Ya puedes probarlo cerrando sesión y eligiendo la pestaña «Doble factor (QR móvil)».'
      );
      await loadStatus();
      onStatusChanged();
    } catch {
      setError('Error de conexión al confirmar el código.');
    } finally {
      setVerifying(false);
    }
  };

  const handleDisableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(disablePin)) {
      setError('Introduce tu código actual de 6 dígitos (PIN) para confirmar.');
      return;
    }
    setDisabling(true);
    setError('');
    setInfo('');
    try {
      const res = await fetch('/api/admin/2fa/disable', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ password: disablePin }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || 'No se pudo desactivar el doble factor.');
        return;
      }
      setShowDisableForm(false);
      setDisablePin('');
      setJustEnabledEnvSecret('');
      setInfo('Se ha desactivado el doble factor en este servidor.');
      await loadStatus();
      onStatusChanged();
    } catch {
      setError('Error de conexión al desactivar el doble factor.');
    } finally {
      setDisabling(false);
    }
  };

  const handleForgetDevice = async () => {
    setForgettingDevice(true);
    setError('');
    setInfo('');
    try {
      const res = await fetch('/api/admin/2fa/forget-device', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${authToken}`,
        },
      });
      if (!res.ok) {
        setError('No se pudo olvidar este dispositivo.');
        return;
      }
      setInfo(
        'Este navegador ha dejado de ser dispositivo de confianza. En tu próximo acceso por 2FA te pedirá el código temporal del móvil.'
      );
      await loadStatus();
      onStatusChanged();
    } catch {
      setError('Error de conexión al olvidar este dispositivo.');
    } finally {
      setForgettingDevice(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Status overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white border border-black/10 p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#141413]">
              <Smartphone className="w-4 h-4 text-[#A8541D]" />
              Doble factor (QR en el móvil)
            </span>
            {loading ? (
              <span className="text-[11px] text-[#615D57]">Comprobando...</span>
            ) : status?.totpConfigured ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F0FDF4] text-[#15803D] border border-[#15803D]/25">
                <CheckCircle2 className="w-3 h-3" />
                Activo
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FDF7E5] text-[#A8541D] border border-[#A8541D]/25">
                <AlertCircle className="w-3 h-3" />
                Sin configurar
              </span>
            )}
          </div>
          <p className="text-xs text-[#57534E] leading-relaxed">
            Compatible con <strong>Google Authenticator</strong>, <strong>Authy</strong>,{' '}
            <strong>1Password</strong> y <strong>Contraseñas de Apple</strong>. Genera un código
            temporal de 6 dígitos cada 30 segundos sin depender de SMS ni correo.
          </p>
          {status?.totpEnvManaged && (
            <p className="text-[11px] text-[#15803D] bg-[#F0FDF4] border border-[#15803D]/20 rounded-lg px-3 py-2">
              Fijado mediante la variable <strong>ADMIN_TOTP_SECRET</strong> en tu servidor
              (Render): no se pierde tras reinicios ni despliegues.
            </p>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-black/10 p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#141413]">
              <KeyRound className="w-4 h-4 text-[#A8541D]" />
              Estado de las dos opciones
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#EFECE4] text-[#141413]">
              {status?.allowPinOnly === false ? 'Solo 2FA obligatorio' : 'Ambas activas'}
            </span>
          </div>
          <p className="text-xs text-[#57534E] leading-relaxed">
            Sesión actual iniciada con:{' '}
            <strong className="text-[#141413]">
              {sessionAuthMethod === 'totp'
                ? 'Doble factor (PIN + código móvil)'
                : sessionAuthMethod === 'totp-trusted-device'
                  ? 'Doble factor (dispositivo de confianza verificado)'
                  : 'Acceso clásico (solo PIN de 6 dígitos)'}
            </strong>
            .
          </p>
          {status?.totpConfigured && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/6">
              <span className="text-[11px] text-[#57534E]">
                Este navegador:{' '}
                <strong className={status.deviceTrusted ? 'text-[#15803D]' : 'text-[#615D57]'}>
                  {status.deviceTrusted
                    ? 'Dispositivo de confianza (30 días sin pedir móvil)'
                    : 'No recordado (pedirá código del móvil)'}
                </strong>
              </span>
              {status.deviceTrusted && (
                <button
                  type="button"
                  disabled={forgettingDevice}
                  onClick={handleForgetDevice}
                  className="text-[11px] font-semibold text-[#B91C1C] hover:underline disabled:opacity-50"
                >
                  {forgettingDevice ? 'Olvidando...' : 'Olvidar este dispositivo'}
                </button>
              )}
            </div>
          )}
          <p className="text-[11px] text-[#615D57] leading-relaxed">
            {status?.allowPinOnly === false
              ? 'El acceso solo con PIN está desactivado: en cualquier dispositivo nuevo se pide tu código temporal del móvil.'
              : 'Ahora mismo puedes entrar tanto con tu PIN habitual como con PIN + QR móvil para comparar. Cuando decidas dejar solo el 2FA, pon ADMIN_ALLOW_PIN_ONLY=false en Render.'}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs text-[#B91C1C] flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {info && (
        <div className="rounded-xl bg-[#F0FDF4] border border-[#15803D]/25 px-4 py-3 text-xs text-[#15803D] flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{info}</span>
        </div>
      )}

      {/* One-time Render env secret card after activation */}
      {justEnabledEnvSecret && (
        <div className="rounded-2xl bg-[#FDF7E5] border border-[#A8541D]/30 p-5 space-y-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#A8541D] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#141413]">
                Importante para Render (plan gratuito)
              </h3>
              <p className="text-xs text-[#57534E] leading-relaxed">
                Copia esta clave secreta ahora y añádela en <strong>Render → Environment</strong>{' '}
                para que tu móvil siga vinculado aunque Render reinicie o duerma el servidor. Por
                seguridad no volverá a mostrarse.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-2 items-center bg-white border border-black/10 rounded-xl p-3">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-[#615D57]">
                Key (nombre)
              </span>
              <code className="text-xs font-mono font-semibold text-[#141413]">
                ADMIN_TOTP_SECRET
              </code>
            </div>
            <div className="min-w-0">
              <span className="block text-[10px] uppercase tracking-wider text-[#615D57]">
                Value (valor secreto)
              </span>
              <code className="text-xs font-mono text-[#A8541D] break-all select-all">
                {justEnabledEnvSecret}
              </code>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(justEnabledEnvSecret, 'env-secret')}
              className="h-9 px-3.5 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              {copiedField === 'env-secret' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar valor</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Setup / QR Generator */}
      {!status?.totpEnvManaged && (
        <div className="rounded-2xl bg-white border border-black/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#141413]">
                {status?.totpConfigured
                  ? 'Volver a vincular otro móvil (nuevo QR)'
                  : 'Configurar doble factor con código QR'}
              </h3>
              <p className="text-xs text-[#615D57]">
                El código QR se genera en tu propio servidor y nunca se comparte con servicios
                externos.
              </p>
            </div>
            <button
              type="button"
              disabled={generatingQr}
              onClick={handleGenerateQr}
              className="min-h-[40px] px-4 py-2 rounded-full bg-[#141413] hover:bg-[#2B2927] disabled:opacity-50 text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <QrCode className="w-3.5 h-3.5 text-[#E5B88B]" />
              <span>
                {generatingQr
                  ? 'Generando QR...'
                  : setupData
                    ? 'Generar otro QR'
                    : status?.totpConfigured
                      ? 'Generar nuevo QR'
                      : 'Activar 2FA con QR'}
              </span>
            </button>
          </div>

          {setupData && (
            <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6 pt-4 border-t border-black/8 items-start">
              <div className="flex flex-col items-center gap-2 bg-[#FAF9F6] border border-black/10 rounded-xl p-3">
                <img
                  src={setupData.qrDataUrl}
                  alt="Código QR para app autenticadora"
                  className="w-48 h-48 rounded-lg bg-white"
                />
                <span className="text-[11px] text-[#615D57] text-center">
                  Caduca en 15 minutos
                </span>
              </div>

              <form onSubmit={handleEnableTotp} className="space-y-4">
                <ol className="space-y-2 text-xs text-[#57534E] list-decimal list-inside leading-relaxed">
                  <li>
                    Abre <strong>Google Authenticator</strong>, <strong>Authy</strong> o{' '}
                    <strong>Contraseñas</strong> en tu móvil y pulsa «Escanear código QR».
                  </li>
                  <li>
                    Si no puedes usar la cámara, introduce esta clave manualmente:
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <code className="px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-black/10 font-mono text-xs text-[#141413] tracking-wider">
                        {setupData.manualSecretFormatted}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy(setupData.manualSecret, 'manual')}
                        className="px-2.5 py-1 rounded-full bg-white hover:bg-[#EFECE4] border border-black/12 text-[11px] font-medium text-[#141413] inline-flex items-center gap-1"
                      >
                        {copiedField === 'manual' ? (
                          <>
                            <Check className="w-3 h-3 text-[#15803D]" />
                            <span>Copiada</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 text-[#615D57]" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>
                  </li>
                  <li>
                    Escribe abajo el código de 6 dígitos que aparece ahora en tu móvil para
                    confirmar y activar el 2FA:
                  </li>
                </ol>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={verifyCode}
                    onChange={(e) =>
                      setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="000000"
                    aria-label="Código temporal de 6 dígitos de la app autenticadora"
                    className="w-40 h-11 px-4 rounded-xl bg-[#FAF9F6] border border-black/15 text-center font-mono text-lg tracking-[0.3em] text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={verifying || verifyCode.length !== 6}
                    className="min-h-[44px] px-5 py-2 rounded-full bg-[#15803D] hover:bg-[#166534] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors"
                  >
                    {verifying ? 'Comprobando...' : 'Confirmar y activar 2FA'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {status?.totpConfigured && !setupData && (
            <div className="pt-4 border-t border-black/8">
              {!showDisableForm ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowDisableForm(true);
                    setError('');
                  }}
                  className="text-xs font-medium text-[#B91C1C] hover:underline inline-flex items-center gap-1.5"
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  <span>Desactivar doble factor en este servidor</span>
                </button>
              ) : (
                <form
                  onSubmit={handleDisableTotp}
                  className="flex flex-wrap items-center gap-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3.5"
                >
                  <Lock className="w-4 h-4 text-[#B91C1C] shrink-0" />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={disablePin}
                    onChange={(e) =>
                      setDisablePin(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="PIN actual"
                    aria-label="PIN de 6 dígitos para desactivar 2FA"
                    className="w-32 h-9 px-3 rounded-lg bg-white border border-[#FECACA] text-center font-mono text-sm tracking-[0.25em] text-[#141413] focus:outline-none focus:border-[#B91C1C]"
                  />
                  <button
                    type="submit"
                    disabled={disabling || disablePin.length !== 6}
                    className="h-9 px-3.5 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-45 text-white text-xs font-semibold"
                  >
                    {disabling ? 'Quitando...' : 'Confirmar desactivación'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDisableForm(false);
                      setDisablePin('');
                    }}
                    className="h-9 px-3 rounded-full bg-white border border-black/10 text-xs font-medium text-[#57534E]"
                  >
                    Cancelar
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
