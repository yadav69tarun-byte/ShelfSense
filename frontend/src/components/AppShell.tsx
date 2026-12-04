import React, { useState } from 'react';
import { LogOut, Menu, Package2, Store, Warehouse, X } from 'lucide-react';
import type { BusinessProfile, UserAccount, WorkspaceMode } from '../types';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  count?: number;
}

interface AppShellProps {
  user: UserAccount;
  business: BusinessProfile;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab?: (id: string) => void;
  activeMode: WorkspaceMode | null;
  onSwitchMode?: (mode: WorkspaceMode) => void;
  breadcrumbTitle: string;
  primaryAction?: React.ReactNode;
  onSignOut: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  user,
  business,
  navItems,
  activeTab,
  onSelectTab,
  activeMode,
  onSwitchMode,
  breadcrumbTitle,
  primaryAction,
  onSignOut,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand Lockup */}
      <div className="px-5 py-5 border-b border-outline-variant flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded bg-primary flex items-center justify-center text-on-primary shrink-0">
            <Package2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="font-title text-[16px] leading-[22px] font-semibold text-on-surface truncate">
            ShelfSense
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded text-on-surface-variant hover:bg-surface-container"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Organization context and capability navigation */}
      {(business.canBuy || business.canSell) && (
        <div className="px-5 py-4 border-b border-outline-variant flex flex-col gap-3">
          <div>
            <p className="font-title text-[14px] leading-[20px] font-semibold text-on-surface truncate">
              {business.name}
            </p>
            <p className="font-body text-[12px] leading-[16px] text-on-surface-variant truncate">
              {business.city}, {business.state}
            </p>
          </div>

          <div
            className={`grid ${
              business.canBuy && business.canSell ? 'grid-cols-2' : 'grid-cols-1'
            } gap-1 p-1 bg-surface-container rounded-md`}
            role="group"
            aria-label="Business capabilities"
          >
            {business.canSell && (
              <button
                type="button"
                onClick={() => {
                  onSwitchMode?.('SELLER');
                  setMobileMenuOpen(false);
                }}
                aria-pressed={activeMode === 'SELLER'}
                className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded text-[12px] font-medium transition-colors duration-120 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  activeMode === 'SELLER'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Warehouse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Seller</span>
              </button>
            )}
            {business.canBuy && (
              <button
                type="button"
                onClick={() => {
                  onSwitchMode?.('BUYER');
                  setMobileMenuOpen(false);
                }}
                aria-pressed={activeMode === 'BUYER'}
                className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded text-[12px] font-medium transition-colors duration-120 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  activeMode === 'BUYER'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Buyer</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 p-3 flex flex-col gap-1" aria-label="Workspace navigation">
        {navItems.map((item) => {
          const isActive = item.id === activeTab;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab?.(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded text-left font-label text-[14px] leading-[20px] font-medium transition-colors duration-120 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                isActive
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="shrink-0">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className="font-mono text-[12px] tabular-nums text-on-surface-variant">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Representative Footer */}
      <div className="p-4 border-t border-outline-variant flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-label text-[13px] leading-[18px] font-medium text-on-surface truncate">
            {user.fullName}
          </p>
          <p className="font-body text-[12px] leading-[16px] text-on-surface-variant truncate">
            {user.workEmail}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          title="Sign Out"
          aria-label="Sign Out"
          className="p-2 rounded border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors duration-120 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background text-on-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[260px] lg:shrink-0 bg-surface border-r border-outline-variant flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-on-surface/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-[270px] max-w-[85vw] bg-surface border-r border-outline-variant h-full z-50">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Context Header */}
        <header className="bg-surface border-b border-outline-variant px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded border border-outline-variant text-on-surface hover:bg-surface-container shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-[14px] leading-[20px] min-w-0">
              <span className="text-on-surface-variant hidden sm:inline whitespace-nowrap">
                {business.name}
              </span>
              <span className="text-outline hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-title text-[16px] leading-[22px] font-semibold text-on-surface truncate">
                {breadcrumbTitle}
              </h1>
            </div>
          </div>

          {primaryAction && <div className="shrink-0">{primaryAction}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full">
          {children}
        </main>
      </div>
    </div>
  );
};
