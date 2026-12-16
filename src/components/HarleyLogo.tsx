import React, { useEffect, useState } from 'react';
import { Bike } from 'lucide-react';

interface BarAndShieldProps {
  className?: string;
}

export const OFFICIAL_LOGO_SRC =
  '/assets/aistudio/5AA552DD-714F-4AAE-9001-7D4C5F9223D0_f31baa5e.PNG';

export const HarleyBarAndShield: React.FC<BarAndShieldProps> = ({
  className = 'w-44 h-32',
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl bg-[#EFECE4] text-[#141413] font-logo font-bold text-sm ${className}`}
      >
        Harley experiences
      </div>
    );
  }

  return (
    <img
      src={OFFICIAL_LOGO_SRC}
      alt="Logotipo oficial Harley experiences"
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`object-contain select-none ${className}`}
    />
  );
};

export const HarleyBannerWordmark: React.FC<{ compact?: boolean }> = ({
  compact = false,
}) => {
  if (compact) {
    return (
      <span className="inline-flex items-baseline gap-1.5 leading-none select-none">
        <span className="font-logo font-extrabold tracking-tight text-[#141413] text-[15px]">
          Harley
        </span>
        <span className="font-logo font-extrabold lowercase tracking-tight text-[#FF6400] text-[15px]">
          exper
          <span className="inline-block leading-[1.25] bg-[linear-gradient(to_bottom,#141413_0%,#141413_30%,#FF6400_30.5%,#FF6400_100%)] bg-clip-text text-transparent">
            i
          </span>
          ences
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex flex-col items-center justify-center text-center leading-none select-none">
      <span className="font-logo font-extrabold tracking-tight text-[#141413] text-[20px] sm:text-[23px] leading-[0.95]">
        Harley
      </span>
      <span className="font-logo font-extrabold lowercase tracking-tight text-[#FF6400] text-[15px] sm:text-[17px] leading-[1.05] -mt-0.5">
        exper
        <span className="inline-block leading-[1.2] bg-[linear-gradient(to_bottom,#141413_0%,#141413_30%,#FF6400_30.5%,#FF6400_100%)] bg-clip-text text-transparent">
          i
        </span>
        ences
      </span>
    </span>
  );
};

/**
 * Official WhatsApp circular icon emblem (compact logo-only button).
 */
export const WhatsAppOfficialIcon: React.FC<{ className?: string }> = ({
  className = 'w-12 h-12',
}) => (
  <svg
    viewBox="0 0 48 48"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    <circle cx="24" cy="24" r="24" fill="#25D366" />
    <path
      fill="#FFFFFF"
      d="M24.004 10.5c-7.445 0-13.5 6.053-13.5 13.495 0 2.38.622 4.703 1.802 6.751L10.35 37.5l6.942-1.82a13.46 13.46 0 0 0 6.712 1.797h.005c7.443 0 13.495-6.053 13.495-13.495 0-3.606-1.404-6.996-3.954-9.546A13.412 13.412 0 0 0 24.004 10.5Zm0 2.28c2.996 0 5.812 1.168 7.93 3.287a11.14 11.14 0 0 1 3.283 7.928c0 6.183-5.032 11.215-11.216 11.215h-.004a11.18 11.18 0 0 1-5.694-1.56l-.409-.242-4.12 1.08 1.1-4.017-.267-.424a11.158 11.158 0 0 1-1.71-5.952c0-6.184 5.03-11.215 11.211-11.215Zm-4.96 5.957c-.276 0-.722.104-1.1.518-.378.414-1.444 1.411-1.444 3.442 0 2.03 1.478 3.992 1.684 4.267.206.276 2.852 4.568 7.043 6.224 3.485 1.377 4.194 1.103 4.95 1.034.757-.069 2.441-.997 2.785-1.961.344-.963.344-1.789.241-1.961-.103-.172-.378-.275-.791-.482-.413-.206-2.442-1.205-2.82-1.342-.378-.138-.654-.207-.929.206-.275.414-1.066 1.343-1.307 1.618-.24.276-.481.31-.894.104-.413-.207-1.742-.642-3.319-2.048-1.227-1.095-2.055-2.446-2.295-2.859-.241-.413-.026-.636.181-.842.186-.185.413-.482.619-.723.206-.241.275-.413.413-.688.137-.276.068-.517-.035-.723-.103-.207-.905-2.248-1.273-3.063-.331-.735-.67-.646-.929-.658-.24-.012-.516-.014-.791-.014Z"
    />
  </svg>
);

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({ src, alt, className = '' }) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (hasError || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EFECE4] via-[#E5E0D5] to-[#DCD6C8] text-[#57534E] p-6 text-center ${className}`}
      >
        <Bike className="w-8 h-8 mb-2 text-[#A8541D]" />
        <span className="text-xs font-medium text-[#141413]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
};

export const PhotoWatermark: React.FC<{ className?: string }> = ({
  className = 'top-4 right-4 w-20 sm:w-24',
}) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none select-none absolute z-20 ${className}`}
  >
    <img
      src={OFFICIAL_LOGO_SRC}
      alt=""
      referrerPolicy="no-referrer"
      className="w-full h-auto object-contain opacity-65 [filter:drop-shadow(0_0_4px_rgba(255,255,255,0.88))_drop-shadow(0_1px_3px_rgba(255,255,255,0.75))]"
    />
  </div>
);
