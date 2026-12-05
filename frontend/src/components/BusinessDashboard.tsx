import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  fetchDashboardInventorySummary,
  fetchDashboardListingSummary,
  fetchDashboardRecentOrders,
  fetchDashboardSummary,
} from '../api';
import type {
  AuthSession,
  DashboardInventorySummary,
  DashboardListingSummary,
  DashboardRecentOrdersPage,
  DashboardSummary,
} from '../types';

interface BusinessDashboardProps {
  session: AuthSession;
}

interface DashboardOverview {
  summary: DashboardSummary;
  inventory: DashboardInventorySummary;
  listings: DashboardListingSummary;
}

const RECENT_ORDERS_PAGE_SIZE = 5;

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value);
}

function formatQuantity(value: number): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 3,
  }).format(value);
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date);
}

function statusLabel(status: string): string {
  return status
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="bg-surface border border-outline-variant rounded-md p-5">
      <p className="text-[12px] leading-[16px] font-medium text-on-surface-variant">
        {label}
      </p>
      <p className="font-title text-[24px] leading-[32px] font-semibold text-on-surface tabular-nums mt-1">
        {value}
      </p>
      {detail && (
        <p className="text-[12px] leading-[16px] text-on-surface-variant mt-1">
          {detail}
        </p>
      )}
    </div>
  );
}

export const BusinessDashboard: React.FC<BusinessDashboardProps> = ({
  session,
}) => {
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [recentOrders, setRecentOrders] =
    useState<DashboardRecentOrdersPage | null>(null);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState<string | null>(null);
  const [recentPage, setRecentPage] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setOverviewLoading(true);
    setOverviewError(null);
    Promise.all([
      fetchDashboardSummary(session.accessToken),
      fetchDashboardInventorySummary(session.accessToken),
      fetchDashboardListingSummary(session.accessToken),
    ])
      .then(([summary, inventory, listings]) => {
        if (active) setOverview({ summary, inventory, listings });
      })
      .catch((error: unknown) => {
        if (active) {
          setOverviewError(
            error instanceof Error
              ? error.message
              : 'Unable to load dashboard metrics.',
          );
        }
      })
      .finally(() => {
        if (active) setOverviewLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session.accessToken, refreshKey]);

  useEffect(() => {
    let active = true;
    setRecentLoading(true);
    setRecentError(null);
    fetchDashboardRecentOrders(
      session.accessToken,
      recentPage,
      RECENT_ORDERS_PAGE_SIZE,
    )
      .then((page) => {
        if (active) setRecentOrders(page);
      })
      .catch((error: unknown) => {
        if (active) {
          setRecentError(
            error instanceof Error
              ? error.message
              : 'Unable to load recent orders.',
          );
        }
      })
      .finally(() => {
        if (active) setRecentLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session.accessToken, recentPage, refreshKey]);

  const refreshDashboard = () => {
    setRecentPage(0);
    setRefreshKey((current) => current + 1);
  };
  const noActivity =
    overview !== null &&
    recentOrders !== null &&
    overview.summary.totalProducts === 0 &&
    overview.inventory.totalItems === 0 &&
    overview.listings.activeListings === 0 &&
    overview.listings.pausedListings === 0 &&
    overview.listings.expiredListings === 0 &&
    overview.listings.soldOutListings === 0 &&
    overview.summary.activeOrders === 0 &&
    overview.summary.completedOrders === 0 &&
    overview.summary.totalSales === 0 &&
    overview.summary.totalPurchases === 0 &&
    recentOrders.totalElements === 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-[22px] leading-[28px] font-semibold text-on-surface">
            Business overview
          </h2>
          <p className="text-[14px] leading-[20px] text-on-surface-variant mt-1">
            Activity and totals for {session.business.name}. Order counts and recent
            activity include both buying and selling where applicable.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshDashboard}
          disabled={overviewLoading || recentLoading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded border border-outline-variant bg-surface text-on-surface hover:bg-surface-container disabled:opacity-60 text-[13px] font-medium whitespace-nowrap"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          Refresh
        </button>
      </div>

      {noActivity && (
        <div className="rounded-md p-4 bg-surface-container-low border border-outline-variant text-[14px] text-on-surface-variant">
          No business activity yet. Products, inventory, Extra Stock listings, and
          orders will appear here as your business uses ShelfSense.
        </div>
      )}

      {overviewLoading && (
        <div
          role="status"
          className="rounded-md p-6 bg-surface border border-outline-variant text-[14px] text-on-surface-variant"
        >
          Loading dashboard metrics...
        </div>
      )}

      {overviewError && (
        <div
          role="alert"
          className="rounded-md p-4 bg-error-container text-on-error-container text-[14px] border border-error/20"
        >
          <p>{overviewError}</p>
          <button
            type="button"
            onClick={refreshDashboard}
            className="mt-2 underline font-medium"
          >
            Try again
          </button>
        </div>
      )}

      {overview && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            <MetricCard
              label="Total Products"
              value={formatQuantity(overview.summary.totalProducts)}
            />
            <MetricCard
              label="Inventory Units"
              value={formatQuantity(overview.summary.totalInventoryQuantity)}
              detail={`${formatQuantity(overview.summary.totalInventoryItems)} batches`}
            />
            <MetricCard
              label="Active Extra Stock Listings"
              value={formatQuantity(overview.listings.activeListings)}
            />
            <MetricCard
              label="Active Orders"
              value={formatQuantity(overview.summary.activeOrders)}
              detail="Pending and accepted"
            />
            <MetricCard
              label="Pending Orders"
              value={formatQuantity(overview.summary.pendingOrders)}
              detail="Across buying and selling"
            />
            <MetricCard
              label="Accepted Orders"
              value={formatQuantity(overview.summary.acceptedOrders)}
              detail="Awaiting completion"
            />
            <MetricCard
              label="Completed Orders"
              value={formatQuantity(overview.summary.completedOrders)}
              detail="Across buying and selling"
            />
            <MetricCard
              label="Total Sales"
              value={formatCurrency(overview.summary.totalSales)}
              detail="Accepted and completed seller orders"
            />
            <MetricCard
              label="Total Purchases"
              value={formatCurrency(overview.summary.totalPurchases)}
              detail="Accepted and completed buyer orders"
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <section className="bg-surface border border-outline-variant rounded-md p-5">
              <h3 className="font-title text-[16px] leading-[22px] font-semibold text-on-surface">
                Inventory availability
              </h3>
              {overview.inventory.totalItems === 0 ? (
                <p className="mt-3 text-[14px] text-on-surface-variant">
                  No inventory batches recorded yet.
                </p>
              ) : (
                <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex justify-between gap-3 border-b border-outline-variant pb-2">
                    <dt className="text-[13px] text-on-surface-variant">Active batches</dt>
                    <dd className="font-medium tabular-nums">
                      {formatQuantity(overview.inventory.activeItems)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-outline-variant pb-2">
                    <dt className="text-[13px] text-on-surface-variant">Low stock</dt>
                    <dd className="font-medium tabular-nums">
                      {formatQuantity(overview.inventory.lowStockItems)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-outline-variant pb-2">
                    <dt className="text-[13px] text-on-surface-variant">Out of stock</dt>
                    <dd className="font-medium tabular-nums">
                      {formatQuantity(overview.inventory.outOfStockItems)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-outline-variant pb-2">
                    <dt className="text-[13px] text-on-surface-variant">Total batches</dt>
                    <dd className="font-medium tabular-nums">
                      {formatQuantity(overview.inventory.totalItems)}
                    </dd>
                  </div>
                </dl>
              )}
            </section>

            <section className="bg-surface border border-outline-variant rounded-md p-5">
              <h3 className="font-title text-[16px] leading-[22px] font-semibold text-on-surface">
                Extra Stock listing status
              </h3>
              {overview.listings.activeListings +
                overview.listings.pausedListings +
                overview.listings.expiredListings +
                overview.listings.soldOutListings ===
              0 ? (
                <p className="mt-3 text-[14px] text-on-surface-variant">
                  No listings to report yet.
                </p>
              ) : (
                <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex justify-between gap-3 border-b border-outline-variant pb-2">
                    <dt className="text-[13px] text-on-surface-variant">Active</dt>
                    <dd className="font-medium tabular-nums">
                      {formatQuantity(overview.listings.activeListings)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-outline-variant pb-2">
                    <dt className="text-[13px] text-on-surface-variant">Paused</dt>
                    <dd className="font-medium tabular-nums">
                      {formatQuantity(overview.listings.pausedListings)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-outline-variant pb-2">
                    <dt className="text-[13px] text-on-surface-variant">Expired</dt>
                    <dd className="font-medium tabular-nums">
                      {formatQuantity(overview.listings.expiredListings)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-outline-variant pb-2">
                    <dt className="text-[13px] text-on-surface-variant">Sold out</dt>
                    <dd className="font-medium tabular-nums">
                      {formatQuantity(overview.listings.soldOutListings)}
                    </dd>
                  </div>
                </dl>
              )}
            </section>
          </div>

          <section className="bg-surface border border-outline-variant rounded-md overflow-hidden">
            <div className="p-5 border-b border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-title text-[16px] leading-[22px] font-semibold text-on-surface">
                  Recent orders
                </h3>
                <p className="text-[12px] text-on-surface-variant mt-1">
                  Buyer and seller activity for this business.
                </p>
              </div>
              {recentOrders && (
                <span className="text-[12px] text-on-surface-variant tabular-nums">
                  {formatQuantity(recentOrders.totalElements)} total
                </span>
              )}
            </div>

            {recentLoading ? (
              <div
                role="status"
                className="p-5 text-[14px] text-on-surface-variant"
              >
                Loading recent orders...
              </div>
            ) : recentError ? (
              <div
                role="alert"
                className="p-5 text-[14px] text-error"
              >
                <p>{recentError}</p>
                <button
                  type="button"
                  onClick={refreshDashboard}
                  className="mt-2 underline font-medium"
                >
                  Try again
                </button>
              </div>
            ) : recentOrders && recentOrders.content.length === 0 ? (
              <p className="p-5 text-[14px] text-on-surface-variant">
                No recent orders yet.
              </p>
            ) : (
              recentOrders && (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-outline-variant bg-surface-container-low text-[12px] font-medium text-on-surface-variant">
                          <th className="py-3 px-4">Direction</th>
                          <th className="py-3 px-4">Business</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Total</th>
                          <th className="py-3 px-4">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant text-[14px]">
                        {recentOrders.content.map((order) => (
                          <tr key={order.id}>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {order.role === 'BUYER' ? 'Buying' : 'Selling'}
                            </td>
                            <td className="py-3 px-4">{order.counterpartyBusinessName}</td>
                            <td className="py-3 px-4">{statusLabel(order.status)}</td>
                            <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                              {formatCurrency(order.totalAmount)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {formatDate(order.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {recentOrders.totalPages > 1 && (
                    <div className="p-4 border-t border-outline-variant flex items-center justify-between gap-3">
                      <span className="text-[12px] text-on-surface-variant">
                        Page {recentOrders.page + 1} of {recentOrders.totalPages}
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={recentOrders.page === 0 || recentLoading}
                          onClick={() =>
                            setRecentPage((page) => Math.max(0, page - 1))
                          }
                          className="px-3 py-1.5 rounded border border-outline-variant text-[13px] text-on-surface disabled:opacity-50"
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          disabled={
                            recentOrders.page + 1 >= recentOrders.totalPages ||
                            recentLoading
                          }
                          onClick={() =>
                            setRecentPage((page) => page + 1)
                          }
                          className="px-3 py-1.5 rounded border border-outline-variant text-[13px] text-on-surface disabled:opacity-50"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )
            )}
          </section>
        </>
      )}
    </div>
  );
};
