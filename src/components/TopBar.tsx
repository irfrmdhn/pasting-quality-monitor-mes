import React, { useEffect, useState } from 'react';
import { NavRoute } from '../types/qc';

interface TopBarProps {
  pageTitle: string;
  activeDate: string;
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
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    const intervalId = window.setInterval(() => setCurrentTime(new Date()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const currentDate = currentTime.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const currentClock = currentTime.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  return (
    <header className="h-[56px] bg-surface border-b border-border px-4 lg:px-6 flex items-center justify-between sticky top-0 z-20 shrink-0">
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
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="hidden sm:inline font-body text-[13px] leading-[18px] hover:text-text-primary transition-colors whitespace-nowrap"
          >
            Pasting Quality Monitor
          </button>
          <span className="hidden sm:inline material-symbols-outlined text-[16px]">chevron_right</span>
          <span className="font-title text-[14px] leading-[20px] font-semibold text-text-primary truncate">
            {pageTitle}
          </span>
        </nav>

        <span className="font-label text-[12px] leading-[16px] font-medium px-2 py-0.5 rounded-sm bg-warning-tint text-on-warning-tint whitespace-nowrap shrink-0">
          DEMO DATA
        </span>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden sm:flex items-center gap-1.5 rounded-sm border border-border/70 bg-surface-subtle/70 px-2 py-1 text-text-secondary">
            <span className="material-symbols-outlined text-[17px]">calendar_month</span>
            <div className="flex flex-col">
              <span className="font-label text-[9px] leading-[11px] font-semibold tracking-[0.06em]">TANGGAL</span>
              <time className="font-label text-[11px] sm:text-[12px] leading-[15px] font-medium text-text-primary whitespace-nowrap" dateTime={currentTime.toISOString().slice(0, 10)}>
                {currentDate}
              </time>
            </div>
          </div>
          <div className="flex items-center gap-1.5 rounded-sm border border-border/70 bg-surface-subtle/70 px-2 py-1 text-text-secondary">
            <span className="material-symbols-outlined text-[17px] text-accent">schedule</span>
            <div className="flex flex-col">
              <span className="hidden sm:block font-label text-[9px] leading-[11px] font-semibold tracking-[0.06em]">WAKTU LOKAL</span>
              <time className="font-mono text-[12px] sm:text-[13px] leading-[16px] font-semibold tabular-nums text-text-primary whitespace-nowrap" dateTime={currentTime.toISOString()}>
                {currentClock}
              </time>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 border-l border-border pl-2 sm:pl-3">
          <div className="text-right">
            <div className="font-label text-[11px] sm:text-[14px] leading-[16px] sm:leading-[20px] font-medium text-text-primary whitespace-nowrap">
              {inspectorName}
            </div>
            <div className="font-label text-[10px] sm:text-[12px] leading-[13px] sm:leading-[16px] font-medium text-text-secondary whitespace-nowrap">
              QC Inspector
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
