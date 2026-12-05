import React from 'react';
import { LayoutDashboard } from 'lucide-react';
import type { AuthSession, BusinessProfile } from '../types';
import { AppShell } from './AppShell';
import { BusinessDashboard } from './BusinessDashboard';
import { OrganizationProfilePanel } from './OrganizationProfilePanel';

interface CapabilityOnboardingProps {
  session: AuthSession;
  onUpdateBusiness: (business: BusinessProfile) => void;
  onSignOut: () => void;
}

export const CapabilityOnboarding: React.FC<CapabilityOnboardingProps> = ({
  session,
  onUpdateBusiness,
  onSignOut,
}) => (
  <AppShell
    user={session.user}
    business={session.business}
    navItems={[
      {
        id: 'dashboard',
        label: 'Dashboard',
        icon: <LayoutDashboard className="w-4 h-4" aria-hidden="true" />,
      },
    ]}
    activeTab="dashboard"
    activeMode={null}
    breadcrumbTitle="Dashboard"
    onSignOut={onSignOut}
  >
    <div className="max-w-4xl flex flex-col gap-6">
      <section className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-2">
        <h2 className="font-headline text-[22px] leading-[28px] font-semibold text-on-surface">
          Welcome to ShelfSense
        </h2>
        <p className="font-body text-[14px] leading-[20px] text-on-surface-variant">
          Your business account is ready. Enable Buyer or Seller capabilities to
          start using those workflows. You can enable either capability, both, or
          keep them disabled until you are ready.
        </p>
      </section>

      <BusinessDashboard session={session} />

      <OrganizationProfilePanel
        accessToken={session.accessToken}
        business={session.business}
        role={null}
        onUpdated={onUpdateBusiness}
      />
    </div>
  </AppShell>
);
