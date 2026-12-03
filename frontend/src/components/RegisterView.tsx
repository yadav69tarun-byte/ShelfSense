import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Package2,
  Store,
  Warehouse,
} from 'lucide-react';
import { registerBusiness } from '../api';
import type { AccountRole, AuthSession, BusinessType } from '../types';

interface RegisterViewProps {
  onSuccess: (session: AuthSession) => void;
  onNavigateLogin: () => void;
}

const BUSINESS_TYPES: BusinessType[] = [
  'Wholesale Distributor',
  'Food & Beverage Manufacturer',
  'Grocery & Retail Chain',
  'Hospitality & Foodservice',
  'Packaging & Supplies',
];

export const RegisterView: React.FC<RegisterViewProps> = ({
  onSuccess,
  onNavigateLogin,
}) => {
  const [role, setRole] = useState<AccountRole>('SELLER');
  const [fullName, setFullName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState<BusinessType>(
    'Wholesale Distributor',
  );
  const [businessEmail, setBusinessEmail] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [zipCode, setZipCode] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await registerBusiness({
        role,
        fullName,
        workEmail,
        phone,
        password,
        businessName,
        businessType,
        businessEmail,
        businessPhone,
        streetAddress,
        city,
        state,
        zipCode,
      });
      onSuccess(session);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to register business account.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      {/* Top Header */}
      <header className="bg-surface border-b border-outline-variant px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-primary flex items-center justify-center text-on-primary shrink-0">
              <Package2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <span className="font-title text-[16px] leading-[22px] font-semibold text-on-surface block">
                ShelfSense
              </span>
              <p className="font-body text-[13px] leading-[18px] text-on-surface-variant hidden sm:block">
                Turn Surplus Into Opportunity.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="font-body text-[13px] leading-[18px] text-on-surface-variant hidden sm:inline">
              Already registered?
            </span>
            <button
              type="button"
              onClick={onNavigateLogin}
              className="px-3.5 py-2 rounded border border-outline-variant bg-surface text-on-surface hover:bg-surface-container font-label text-[14px] leading-[20px] font-medium transition-colors duration-120 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      {/* Main Registration Form */}
      <main className="flex-1 py-8 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-[28px] leading-[36px] tracking-[-0.5px] font-semibold text-on-surface">
              Create Business Account
            </h1>
            <p className="font-body text-[14px] leading-[20px] text-on-surface-variant">
              Register your organization to buy and sell surplus inventory on
              ShelfSense. You can switch between Seller and Buyer modes anytime after
              signing in.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            {/* Section 1: Role Selection */}
            <section className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
              <header className="flex flex-col gap-1">
                <h2 className="font-title text-[18px] leading-[24px] tracking-[-0.15px] font-semibold text-on-surface">
                  1. Select Starting Workspace Mode
                </h2>
                <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
                  Choose which workspace opens after registration. Your account can
                  switch between selling excess stock and buying lots anytime.
                </p>
              </header>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setRole('SELLER')}
                  aria-pressed={role === 'SELLER'}
                  className={`text-left p-5 rounded-md transition-colors duration-120 flex flex-col gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    role === 'SELLER'
                      ? 'border-2 border-primary bg-primary-container'
                      : 'border border-outline-variant bg-surface hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-9 h-9 rounded inline-flex items-center justify-center ${
                          role === 'SELLER'
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container text-on-surface-variant'
                        }`}
                      >
                        <Warehouse className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <span
                        className={`font-title text-[16px] leading-[22px] font-semibold ${
                          role === 'SELLER'
                            ? 'text-on-primary-container'
                            : 'text-on-surface'
                        }`}
                      >
                        SELLER
                      </span>
                    </div>
                    {role === 'SELLER' ? (
                      <CheckCircle2
                        className="w-[22px] h-[22px] text-primary"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="w-[22px] h-[22px] text-outline"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <p
                    className={`font-body text-[13px] leading-[18px] ${
                      role === 'SELLER'
                        ? 'text-on-primary-container'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    Manage warehouse inventory, publish discounted surplus listings, and
                    accept or fulfill incoming B2B orders.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setRole('BUYER')}
                  aria-pressed={role === 'BUYER'}
                  className={`text-left p-5 rounded-md transition-colors duration-120 flex flex-col gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    role === 'BUYER'
                      ? 'border-2 border-primary bg-primary-container'
                      : 'border border-outline-variant bg-surface hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-9 h-9 rounded inline-flex items-center justify-center ${
                          role === 'BUYER'
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container text-on-surface-variant'
                        }`}
                      >
                        <Store className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <span
                        className={`font-title text-[16px] leading-[22px] font-semibold ${
                          role === 'BUYER'
                            ? 'text-on-primary-container'
                            : 'text-on-surface'
                        }`}
                      >
                        BUYER
                      </span>
                    </div>
                    {role === 'BUYER' ? (
                      <CheckCircle2
                        className="w-[22px] h-[22px] text-primary"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="w-[22px] h-[22px] text-outline"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <p
                    className={`font-body text-[13px] leading-[18px] ${
                      role === 'BUYER'
                        ? 'text-on-primary-container'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    Discover verified surplus wholesale lots, place bulk orders at
                    discounted rates, and track order progress.
                  </p>
                </button>
              </div>
            </section>

            {/* Section 2: Personal Information */}
            <section className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-5">
              <header className="flex flex-col gap-1">
                <h2 className="font-title text-[18px] leading-[24px] tracking-[-0.15px] font-semibold text-on-surface">
                  2. Account Representative
                </h2>
                <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
                  Primary contact credentials used to authenticate with ShelfSense.
                </p>
              </header>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                    Full Name
                  </span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Elena Vance"
                    className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                    Work Email
                  </span>
                  <input
                    type="email"
                    required
                    value={workEmail}
                    onChange={(e) => setWorkEmail(e.target.value)}
                    placeholder="elena@verdantfoods.com"
                    className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                    Phone Number
                  </span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (512) 555-0194"
                    className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                    Password
                  </span>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-on-surface-variant hover:text-on-surface rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </label>
              </div>
            </section>

            {/* Section 3: Business Information */}
            <section className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-5">
              <header className="flex flex-col gap-1">
                <h2 className="font-title text-[18px] leading-[24px] tracking-[-0.15px] font-semibold text-on-surface">
                  3. Business Details
                </h2>
                <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
                  Organization profile shared with trading partners on listings and orders.
                </p>
              </header>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                    Business Name
                  </span>
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Verdant Foods Wholesale"
                    className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                    Business Type
                  </span>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                    className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  >
                    {BUSINESS_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                    Business Email
                  </span>
                  <input
                    type="email"
                    required
                    value={businessEmail}
                    onChange={(e) => setBusinessEmail(e.target.value)}
                    placeholder="orders@verdantfoods.com"
                    className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                    Business Phone
                  </span>
                  <input
                    type="tel"
                    required
                    value={businessPhone}
                    onChange={(e) => setBusinessPhone(e.target.value)}
                    placeholder="+1 (512) 555-0100"
                    className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-1.5 md:col-span-2">
                  <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                    Street Address
                  </span>
                  <input
                    type="text"
                    required
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                    placeholder="4200 Industrial Parkway, Suite 300"
                    className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 md:col-span-2">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                      City
                    </span>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Austin"
                      className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                      State
                    </span>
                    <input
                      type="text"
                      required
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="TX"
                      className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                      Pincode / ZIP
                    </span>
                    <input
                      type="text"
                      required
                      value={zipCode}
                      onChange={(e) => setZipCode(e.target.value)}
                      placeholder="78744"
                      className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none tabular-nums"
                    />
                  </label>
                </div>
              </div>
            </section>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-md p-4 bg-error-container text-on-error-container text-[14px] leading-[20px] border border-error/20"
              >
                {errorMessage}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
              <span className="font-body text-[13px] leading-[18px] text-on-surface-variant">
                Starting in{' '}
                <span className="font-mono text-[12px] font-medium text-on-surface">
                  {role}
                </span>{' '}
                mode · Switchable anytime after sign in
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-dark disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-120 whitespace-nowrap shrink-0 font-label text-[14px] leading-[20px] font-medium"
              >
                {submitting ? 'Creating Account...' : 'Create Business Account'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};
