import React from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../context/StoreContext';

export function SignatureBars({
  className = '',
  height = 22,
  color = 'currentColor',
}: {
  className?: string;
  height?: number;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 38 24"
      style={{ height: `${height}px`, width: 'auto' }}
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {/* 4 wide equal vertical bars + 1 thin vertical bar */}
      <rect x="0" y="0" width="5" height="24" fill={color} />
      <rect x="8" y="0" width="5" height="24" fill={color} />
      <rect x="16" y="0" width="5" height="24" fill={color} />
      <rect x="24" y="0" width="5" height="24" fill={color} />
      <rect x="33" y="0" width="1.5" height="24" fill="#7C4728" />
    </svg>
  );
}

export function SignatureDivider({ className = '' }: { className?: string }) {
  const { settings } = useStore();
  if (settings.show_signature_bars === 'false') return null;

  return (
    <div className={`flex items-center justify-center gap-4 my-8 ${className}`}>
      <div className="h-[1px] flex-1 bg-[#E6E1D8] dark:bg-[#2E261F]" />
      <SignatureBars height={16} className="text-[#111111] dark:text-[#F2ECE4]" />
      <div className="h-[1px] flex-1 bg-[#E6E1D8] dark:bg-[#2E261F]" />
    </div>
  );
}

export function EquestrianPattern({ id = 'eq-pattern' }: { id?: string }) {
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.035] dark:opacity-[0.045]"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <pattern id={id} width="72" height="72" patternUnits="userSpaceOnUse">
          {/* Signature vertical bars motif */}
          <rect x="8" y="10" width="3" height="18" fill="currentColor" />
          <rect x="14" y="10" width="3" height="18" fill="currentColor" />
          <rect x="20" y="10" width="3" height="18" fill="currentColor" />
          <rect x="26" y="10" width="3" height="18" fill="currentColor" />
          <rect x="32" y="10" width="1" height="18" fill="#7C4728" />
          {/* Saddle stitching dashes */}
          <line
            x1="44"
            y1="8"
            x2="66"
            y2="30"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <line
            x1="8"
            y1="46"
            x2="62"
            y2="46"
            stroke="#7C4728"
            strokeWidth="0.9"
            strokeDasharray="4 4"
          />
          <rect x="44" y="54" width="2" height="10" fill="currentColor" />
          <rect x="49" y="54" width="2" height="10" fill="currentColor" />
          <rect x="54" y="54" width="2" height="10" fill="currentColor" />
          <rect x="59" y="54" width="2" height="10" fill="currentColor" />
          <rect x="63" y="54" width="0.8" height="10" fill="#7C4728" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  const { settings } = useStore();
  const showBars = settings.show_signature_bars !== 'false';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="bg-white p-[2px] border border-[#E6E1D8] dark:border-[#3A3028] shrink-0">
        <img
          src={settings.logo_url || '/logo.webp'}
          alt="Sovereign Saddle"
          className={`${compact ? 'h-8 w-8' : 'h-9 w-9 md:h-11 md:w-11'} object-contain`}
        />
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={`font-editorial tracking-[0.14em] uppercase font-semibold text-[#111111] dark:text-[#F2ECE4] ${
            compact ? 'text-[13px]' : 'text-[14px] md:text-[17px]'
          }`}
        >
          Sovereign Saddle
        </span>
        {!compact && (
          <span className="text-[9px] tracking-[0.26em] uppercase text-[#7C4728] dark:text-[#C59B6D] mt-1">
            Equestrian Center
          </span>
        )}
      </div>
      {showBars && <SignatureBars height={compact ? 14 : 18} className="text-[#111111] dark:text-[#F2ECE4] hidden sm:block" />}
    </div>
  );
}

export function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white dark:bg-[#12100E]">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col items-center gap-5"
      >
        <div className="bg-white p-1.5 border border-[#E6E1D8]">
          <img src="/logo.webp" alt="Sovereign Saddle" className="h-16 w-16 object-contain" />
        </div>
        <div className="flex items-center gap-3">
          <SignatureBars height={20} className="text-[#111111] dark:text-[#F2ECE4]" />
          <span className="font-editorial text-xl tracking-[0.22em] uppercase text-[#111111] dark:text-[#F2ECE4]">
            Sovereign Saddle
          </span>
        </div>
        <div className="w-36 h-[1px] bg-[#E6E1D8] dark:bg-[#2E261F] overflow-hidden">
          <motion.div
            className="h-full bg-[#7C4728] dark:bg-[#C59B6D]"
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
          />
        </div>
      </motion.div>
    </div>
  );
}
