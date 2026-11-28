import React, { useState } from 'react';
import { NavRoute, ShiftType } from '../types/qc';
import { getInitials, getShiftHours } from '../utils/qcHelpers';

interface SidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  inspectorName: string;
  activeShift: ShiftType;
  activeDate: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onNavigate,
  inspectorName,
  activeShift,
  activeDate,
  mobileOpen,
  onCloseMobile,
}) => {
  const [masterExpanded, setMasterExpanded] = useState(true);

  const handleNav = (route: NavRoute) => {
    onNavigate(route);
    onCloseMobile();
  };

  const navContent = (
    <aside className="w-[245px] shrink-0 bg-sidebar text-on-sidebar min-h-screen flex flex-col justify-between border-r border-primary select-none">
      <div className="flex flex-col">
        {/* Brand Header */}
        <div className="h-[56px] px-4 flex items-center justify-between border-b border-sidebar-hover">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2 text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-accent rounded-sm"
          >
            <div className="w-7 h-7 rounded-sm bg-accent flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-on-accent text-[18px]">
                precision_manufacturing
              </span>
            </div>
            <div className="flex flex-col leading-tight">
              <span className="font-label text-[12px] leading-[16px] font-medium tracking-wide text-on-sidebar whitespace-nowrap">
                PASTING QUALITY
              </span>
              <span className="font-mono text-[12px] leading-[16px] font-medium text-sidebar-muted whitespace-nowrap">
                MONITOR MES v2.4
              </span>
            </div>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu"
            className="lg:hidden text-sidebar-muted hover:text-on-sidebar p-1"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Main Navigation */}
        <nav className="p-2 flex flex-col gap-1 overflow-y-auto" aria-label="Navigasi Utama">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className={`w-full flex items-center gap-2 px-2 py-2 rounded-sm transition-colors duration-100 text-left whitespace-nowrap ${
              activeRoute === 'dashboard'
                ? 'bg-accent text-on-accent'
                : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">dashboard</span>
            <span className="font-label text-[14px] leading-[20px] font-medium">Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('setup')}
            className={`w-full flex items-center gap-2 px-2 py-2 rounded-sm transition-colors duration-100 text-left whitespace-nowrap ${
              activeRoute === 'setup'
                ? 'bg-accent text-on-accent'
                : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">tune</span>
            <span className="font-label text-[14px] leading-[20px] font-medium">Setup Produksi</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('input-qc-baru')}
            className={`w-full flex items-center gap-2 px-2 py-2 rounded-sm transition-colors duration-100 text-left whitespace-nowrap ${
              activeRoute === 'input-qc-baru'
                ? 'bg-accent text-on-accent'
                : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">add_box</span>
            <span className="font-label text-[14px] leading-[20px] font-medium">Input Data Monitoring</span>
          </button>

          {/* Laporan */}
          <button
            type="button"
            onClick={() => handleNav('laporan')}
            className={`w-full text-left flex items-center gap-2 px-2 py-2 rounded-sm transition-colors duration-100 whitespace-nowrap ${
              activeRoute === 'laporan'
                ? 'bg-accent text-on-accent'
                : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">assessment</span>
            <span className="font-label text-[14px] leading-[20px] font-medium">Laporan</span>
          </button>

          {/* Master Data Collapsible Group */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setMasterExpanded((prev) => !prev)}
              className="w-full px-2 py-1 flex items-center justify-between text-sidebar-muted hover:text-on-sidebar transition-colors duration-100"
            >
              <span className="font-label text-[12px] leading-[16px] font-medium uppercase tracking-wider">
                Master Data
              </span>
              <span
                className={`material-symbols-outlined text-[16px] transition-transform duration-150 ${
                  masterExpanded ? '' : '-rotate-90'
                }`}
              >
                expand_more
              </span>
            </button>

            {masterExpanded && (
              <div className="flex flex-col gap-1 pl-2 mt-1 border-l border-sidebar-hover ml-2">
                <button
                  type="button"
                  onClick={() => handleNav('master-positive')}
                  className={`w-full text-left px-2 py-1 rounded-sm transition-colors duration-100 whitespace-nowrap ${
                    activeRoute === 'master-positive'
                      ? 'bg-accent text-on-accent'
                      : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar'
                  }`}
                >
                  <span className="font-body text-[13px] leading-[18px]">Master Positive</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('master-negative')}
                  className={`w-full text-left px-2 py-1 rounded-sm transition-colors duration-100 whitespace-nowrap ${
                    activeRoute === 'master-negative'
                      ? 'bg-accent text-on-accent'
                      : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar'
                  }`}
                >
                  <span className="font-body text-[13px] leading-[18px]">Master Negative</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('master-fdo')}
                  className={`w-full text-left px-2 py-1 rounded-sm transition-colors duration-100 whitespace-nowrap ${
                    activeRoute === 'master-fdo'
                      ? 'bg-accent text-on-accent'
                      : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar'
                  }`}
                >
                  <span className="font-body text-[13px] leading-[18px]">Master Parameter FDO</span>
                </button>
              </div>
            )}
          </div>
        </nav>
      </div>

      {/* Bottom Inspector Footer */}
      <div className="p-4 border-t border-sidebar-hover flex flex-col gap-2 bg-sidebar">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-sm bg-sidebar-hover flex items-center justify-center text-on-sidebar shrink-0">
            <span className="font-label text-[12px] leading-[16px] font-medium">
              {getInitials(inspectorName)}
            </span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-label text-[14px] leading-[20px] font-medium text-on-sidebar truncate">
              {inspectorName}
            </span>
            <span className="font-label text-[12px] leading-[16px] font-medium text-sidebar-muted truncate">
              QC Inspector
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between pt-1 border-t border-sidebar-hover">
          <span className="font-mono text-[12px] leading-[16px] font-medium text-sidebar-muted">
            {getShiftHours(activeShift, activeDate)}
          </span>
          <div className="flex items-center gap-1">
            <span
              role="status"
              aria-label="Status koneksi online"
              className="inline-block w-2 h-2 rounded-full bg-success"
            />
            <span className="font-label text-[12px] leading-[16px] font-medium text-sidebar-muted">
              Online
            </span>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:flex shrink-0">{navContent}</div>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-primary/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 flex">{navContent}</div>
        </div>
      )}
    </>
  );
};
