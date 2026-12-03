import React, { useState } from 'react';
import { Eye, EyeOff, Package2, Store, Warehouse } from 'lucide-react';
import { loginDemo, loginUser } from '../api';
import type { AccountRole, AuthSession } from '../types';

interface LoginViewProps {
  onSuccess: (session: AuthSession) => void;
  onNavigateRegister: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onSuccess,
  onNavigateRegister,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<AccountRole | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setLoading(true);
    try {
      const session = await loginUser(email, password);
      onSuccess(session);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (role: AccountRole) => {
    setErrorMessage(null);
    setDemoLoading(role);
    try {
      const session = await loginDemo(role);
      onSuccess(session);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Demo account unavailable.',
      );
    } finally {
      setDemoLoading(null);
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
              New organization?
            </span>
            <button
              type="button"
              onClick={onNavigateRegister}
              className="px-3.5 py-2 rounded border border-outline-variant bg-surface text-on-surface hover:bg-surface-container font-label text-[14px] leading-[20px] font-medium transition-colors duration-120 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Create Account
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 py-10 px-4 sm:px-6 flex items-start justify-center">
        <div className="w-full max-w-xl flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-[28px] leading-[36px] tracking-[-0.5px] font-semibold text-on-surface">
              Sign In to ShelfSense
            </h1>
            <p className="font-body text-[14px] leading-[20px] text-on-surface-variant">
              Access your organization&apos;s surplus wholesale listings, incoming
              orders, and procurement activity.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-5"
          >
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                Work Email
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="elena@verdantfoods.com"
                className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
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
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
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

            {errorMessage && (
              <div
                role="alert"
                className="rounded-md p-3.5 bg-error-container text-on-error-container text-[13px] leading-[18px] border border-error/20"
              >
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || demoLoading !== null}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-dark disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-120 font-label text-[14px] leading-[20px] font-medium"
            >
              {loading ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          {/* Instant Sandbox Role Preview */}
          <section className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-title text-[16px] leading-[22px] font-semibold text-on-surface">
                Explore Sample Organizations
              </h2>
              <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
                Sign in with a sample organization to start in Seller or Buyer mode —
                you can switch between buying and selling anytime from the sidebar.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={loading || demoLoading !== null}
                onClick={() => handleDemoLogin('SELLER')}
                className="text-left p-4 rounded-md border border-outline-variant bg-surface hover:bg-primary-container hover:border-primary transition-colors duration-120 flex items-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="w-9 h-9 rounded bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
                  <Warehouse className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="font-title text-[14px] leading-[20px] font-semibold text-on-surface block">
                    {demoLoading === 'SELLER' ? 'Opening...' : 'Seller Workspace'}
                  </span>
                  <span className="font-body text-[12px] leading-[16px] text-on-surface-variant block truncate">
                    Verdant Foods Wholesale · Austin, TX
                  </span>
                </div>
              </button>

              <button
                type="button"
                disabled={loading || demoLoading !== null}
                onClick={() => handleDemoLogin('BUYER')}
                className="text-left p-4 rounded-md border border-outline-variant bg-surface hover:bg-primary-container hover:border-primary transition-colors duration-120 flex items-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="w-9 h-9 rounded bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
                  <Store className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="font-title text-[14px] leading-[20px] font-semibold text-on-surface block">
                    {demoLoading === 'BUYER' ? 'Opening...' : 'Buyer Workspace'}
                  </span>
                  <span className="font-body text-[12px] leading-[16px] text-on-surface-variant block truncate">
                    Metro Fresh Markets · Chicago, IL
                  </span>
                </div>
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
