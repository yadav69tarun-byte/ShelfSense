import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { updateBusinessProfile } from '../api';
import type { BusinessProfile, BusinessType } from '../types';

interface OrganizationProfilePanelProps {
  accessToken: string;
  business: BusinessProfile;
  role: 'SELLER' | 'BUYER' | null;
  onUpdated: (business: BusinessProfile) => void;
}

const BUSINESS_TYPES: BusinessType[] = [
  'Wholesale Distributor',
  'Food & Beverage Manufacturer',
  'Grocery & Retail Chain',
  'Hospitality & Foodservice',
  'Packaging & Supplies',
];

export const OrganizationProfilePanel: React.FC<OrganizationProfilePanelProps> = ({
  accessToken,
  business,
  role,
  onUpdated,
}) => {
  const [name, setName] = useState(business.name);
  const [type, setType] = useState<BusinessType>(business.type);
  const [phone, setPhone] = useState(business.phone);
  const [streetAddress, setStreetAddress] = useState(business.streetAddress);
  const [city, setCity] = useState(business.city);
  const [state, setState] = useState(business.state);
  const [zipCode, setZipCode] = useState(business.zipCode);
  const [canBuy, setCanBuy] = useState(business.canBuy);
  const [canSell, setCanSell] = useState(business.canSell);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    setError(null);
    try {
      const updatedBusiness = await updateBusinessProfile(accessToken, {
        name,
        type,
        phone,
        streetAddress,
        city,
        state,
        zipCode,
        canBuy,
        canSell,
      });
      onUpdated(updatedBusiness);
      setSavedNotice(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update business details.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-[22px] leading-[28px] font-semibold text-on-surface">
          Organization Profile
        </h2>
        <p className="font-body text-[14px] leading-[20px] text-on-surface-variant">
          {role ? (
            <>
              Currently viewing in {role === 'SELLER' ? 'Seller' : 'Buyer'} mode.
              Your organization profile applies to both Extra Stock listings you
              publish and bulk orders you place.
            </>
          ) : (
            'Choose whether this business can buy, sell, both, or neither. You can enable or change capabilities here at any time.'
          )}
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-surface border border-outline-variant rounded-md p-6 flex flex-col gap-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
              Business Name
            </span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
              Business Type
            </span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as BusinessType)}
              className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            >
              {BUSINESS_TYPES.map((bt) => (
                <option key={bt} value={bt}>
                  {bt}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
              Business Email (read-only)
            </span>
            <input
              type="email"
              readOnly
              value={business.email}
              className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
              Business Phone
            </span>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none tabular-nums"
            />
          </label>

          <fieldset className="md:col-span-2 flex flex-col gap-3">
            <legend className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
              Business Capabilities
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center gap-3 p-3 rounded border border-outline-variant">
                <input
                  type="checkbox"
                  checked={canBuy}
                  onChange={(event) => setCanBuy(event.target.checked)}
                  className="accent-primary"
                />
                <span className="text-[14px] text-on-surface">Can buy</span>
              </label>
              <label className="flex items-center gap-3 p-3 rounded border border-outline-variant">
                <input
                  type="checkbox"
                  checked={canSell}
                  onChange={(event) => setCanSell(event.target.checked)}
                  className="accent-primary"
                />
                <span className="text-[14px] text-on-surface">Can sell</span>
              </label>
            </div>
          </fieldset>

          <label className="flex flex-col gap-1.5 md:col-span-2">
            <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
              Street Address
            </span>
            <input
              type="text"
              required
              value={streetAddress}
              onChange={(e) => setStreetAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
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
                className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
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
                className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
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
                className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] leading-[20px] text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none tabular-nums"
              />
            </label>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded p-3.5 bg-error-container text-on-error-container text-[13px]"
          >
            {error}
          </div>
        )}

        {savedNotice && (
          <div className="rounded p-3.5 bg-primary-container text-on-primary-container text-[13px] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Organization details saved.</span>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-dark disabled:opacity-60 font-label text-[14px] font-medium transition-colors duration-120 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};
