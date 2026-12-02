import React, { useEffect, useState } from 'react';
import { NavRoute } from '../types/qc';
import { DOCUMENT_NUMBER, formatRealtimeDate, formatRealtimeTime } from '../utils/qcHelpers';

interface TopBarProps {
  pageTitle: string;
  inspectorName: string;
  onNavigate: (route: NavRoute) => void;
  onOpenMobileMenu: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  pageTitle,
  inspectorName,
  onNavigate,
  onOpenMobileMenu,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <header className="min-h-[56px] bg-surface border-b border-border px-4 lg:px-6 py-2 sm:py-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 gap-y-1.5 sticky top-0 z-20 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka navigasi"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-border bg-surface text-text-secondary hover:bg-surface-subtle hover:text-text-primary transition-colors duration-100"
        >
          <span className="material-symbols-outlined text-[20px]">menu</span>
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-text-secondary min-w-0">
          <span className="hidden min-[1400px]:inline-flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="font-body text-[13px] leading-[18px] hover:text-text-primary transition-colors whitespace-nowrap"
            >
              Quality Control Pasting
            </button>
            <span className="material-symbols-outlined text-[16px]">chevron_right</span>
          </span>
          <span className="font-title text-[14px] leading-[20px] font-semibold text-text-primary truncate">
            {pageTitle}
          </span>
        </nav>

        <span className="font-label text-[12px] leading-[16px] font-medium px-2 py-0.5 rounded-sm bg-warning-tint text-on-warning-tint whitespace-nowrap shrink-0">
          DEMO DATA
        </span>
      </div>

      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-x-3 gap-y-1 lg:gap-4 w-full sm:w-auto sm:shrink-0">
        <span
          aria-label="Nomor dokumen"
          className="font-mono text-[11px] leading-[16px] font-semibold px-2 py-0.5 rounded-sm border border-border bg-surface-subtle text-text-primary whitespace-nowrap shrink-0"
        >
          {DOCUMENT_NUMBER}
        </span>

        <div
          aria-label="Tanggal dan jam aktual"
          className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 sm:gap-3 text-text-secondary md:border-r md:border-border md:pr-4"
        >
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] sm:text-[18px]">calendar_today</span>
            <time
              dateTime={now.toISOString()}
              className="font-mono text-[11px] sm:text-[12px] leading-[16px] font-medium tabular-nums whitespace-nowrap text-text-primary"
            >
              {formatRealtimeDate(now)}
            </time>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] sm:text-[18px]">schedule</span>
            <time
              aria-label="Jam aktual"
              className="font-mono text-[11px] sm:text-[12px] leading-[16px] font-medium tabular-nums whitespace-nowrap text-text-primary"
            >
              {formatRealtimeTime(now)}
            </time>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-2 pl-1">
          <div className="text-right">
            <div className="font-label text-[14px] leading-[20px] font-medium text-text-primary leading-tight whitespace-nowrap">
              {inspectorName}
            </div>
            <div className="font-label text-[12px] leading-[16px] font-medium text-text-secondary leading-tight whitespace-nowrap">
              QC Inspector
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
