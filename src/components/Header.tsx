import React from 'react';
import { FlaskConical } from 'lucide-react';
import logoSvg from '../assets/Logo.svg';

export const Header: React.FC = () => {
  return (
    <header className="sticky top-0 z-30 w-full dc-header-navy text-white">
      <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Original Corporate Logo + Vertical Separator + Department */}
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <img
            src={logoSvg}
            alt="Datacorp · Datasur · ImexDBusiness · Datlas"
            width={432}
            height={45}
            className="h-auto max-h-6 w-auto max-w-[165px] object-contain object-left sm:max-h-7 sm:max-w-[235px] md:max-h-8 md:max-w-[270px]"
          />
          <span
            aria-hidden="true"
            className="h-5 w-px shrink-0 bg-white/20"
          />
          <span className="truncate text-xs font-medium tracking-wide text-[#DDEEFF] sm:text-sm">
            Innovación y Desarrollo
          </span>
        </div>

        {/* Right: Secondary Identifier "Piloto interno" */}
        <div className="flex shrink-0 items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1689F8]/35 bg-[#14294D]/90 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#EAF4FF] shadow-inner">
            <FlaskConical className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
            <span>Piloto interno</span>
          </span>
        </div>
      </div>
    </header>
  );
};
