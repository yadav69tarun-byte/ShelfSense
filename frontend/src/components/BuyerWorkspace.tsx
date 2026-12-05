import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  ClipboardList,
  LayoutDashboard,
  Search,
  ShoppingBag,
  Store,
  X,
} from 'lucide-react';
import {
  fetchListings,
  placeOrder,
  updateOrderStatus,
} from '../api';
import type {
  AuthSession,
  BusinessProfile,
  OrderStatus,
  PurchaseOrder,
  SurplusListing,
  WorkspaceMode,
} from '../types';
import { AppShell, NavItem } from './AppShell';
import { BusinessDashboard } from './BusinessDashboard';
import { LotImage } from './LotImage';
import { OrganizationProfilePanel } from './OrganizationProfilePanel';
import { ListingStatusIndicator, OrderStatusIndicator } from './StatusText';

interface BuyerWorkspaceProps {
  session: AuthSession;
  welcomeNotice?: string | null;
  onDismissNotice?: () => void;
  onSwitchMode: (mode: WorkspaceMode) => void;
  onUpdateBusiness: (business: BusinessProfile) => void;
  onSignOut: () => void;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value);
}

export const BuyerWorkspace: React.FC<BuyerWorkspaceProps> = ({
  session,
  welcomeNotice,
  onDismissNotice,
  onSwitchMode,
  onUpdateBusiness,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'marketplace' | 'orders' | 'profile'
  >(
    'dashboard',
  );
  const [listings, setListings] = useState<SurplusListing[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'discount' | 'price' | 'expiry'>('discount');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'ALL' | OrderStatus>(
    'ALL',
  );

  // Order Placement Modal
  const [selectedLot, setSelectedLot] = useState<SurplusListing | null>(null);
  const [orderQty, setOrderQty] = useState('10');
  const [orderNotes, setOrderNotes] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderToast, setOrderToast] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (activeTab !== 'marketplace') return;
    setLoading(true);
    setError(null);
    try {
      const lotRes = await fetchListings(session.accessToken, 'BUYER');
      setListings(lotRes.listings);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load marketplace data.',
      );
    } finally {
      setLoading(false);
    }
  }, [activeTab, session.accessToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openOrderModal = (lot: SurplusListing) => {
    setSelectedLot(lot);
    setOrderQty(String(Math.min(1, lot.quantityAvailable)));
    setOrderNotes('');
    setOrderError(null);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLot) return;
    setOrderError(null);
    setPlacingOrder(true);
    try {
      const quantity = Number.parseFloat(orderQty);
      const res = await placeOrder(session.accessToken, {
        listingId: selectedLot.id,
        quantity,
        notes: orderNotes,
      });
      setOrders((prev) => [res.order, ...prev]);
      setListings((prev) =>
        prev.map((l) => (l.id === res.listing.id ? res.listing : l)),
      );
      setSelectedLot(null);
      setOrderToast(
        `Purchase Order ${res.order.orderNumber} submitted to ${res.order.sellerName}.`,
      );
    } catch (err) {
      setOrderError(
        err instanceof Error ? err.message : 'Unable to submit bulk order.',
      );
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleBuyerOrderAction = async (orderId: string, status: OrderStatus) => {
    setBusyOrderId(orderId);
    try {
      const res = await updateOrderStatus(session.accessToken, orderId, status);
      setOrders((prev) =>
        prev.map((item) => (item.id === res.order.id ? res.order : item)),
      );
      if (status === 'CANCELLED') {
        const lotRes = await fetchListings(session.accessToken, 'BUYER');
        setListings(lotRes.listings);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update purchase order.',
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const filteredLots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = listings.filter((lot) => {
      if (categoryFilter !== 'ALL' && lot.product.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        lot.product.name.toLowerCase().includes(q) ||
        lot.product.sku.toLowerCase().includes(q) ||
        lot.sellerBusinessName.toLowerCase().includes(q) ||
        lot.sellerCity.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price') return a.discountedPrice - b.discountedPrice;
      if (sortBy === 'expiry') {
        return (a.expiryDate ?? '9999-12-31').localeCompare(
          b.expiryDate ?? '9999-12-31',
        );
      }
      return b.discountPercentage - a.discountPercentage;
    });
  }, [listings, searchQuery, categoryFilter, sortBy]);

  const categories = useMemo(
    () => ['ALL', ...new Set(listings.map((listing) => listing.product.category))],
    [listings],
  );

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'ALL') return orders;
    return orders.filter((o) => o.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  const metrics = useMemo(() => {
    const availableLots = listings.filter((l) => l.quantityAvailable > 0);
    const avgSavings =
      availableLots.length > 0
        ? Math.round(
            availableLots.reduce(
              (sum, l) =>
                sum + l.discountPercentage,
              0,
            ) / availableLots.length,
          )
        : 0;
    const openOrders = orders.filter(
      (o) =>
        o.status === 'PENDING' ||
        o.status === 'CONFIRMED' ||
        o.status === 'DISPATCHED',
    ).length;
    const totalSpend = orders
      .filter((o) => o.status !== 'CANCELLED' && o.status !== 'DECLINED')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    return {
      availableCount: availableLots.length,
      avgSavings,
      openOrders,
      totalSpend,
    };
  }, [listings, orders]);

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-4 h-4" aria-hidden="true" />,
    },
    {
      id: 'marketplace',
      label: 'Extra Stock Marketplace',
      icon: <Store className="w-4 h-4" aria-hidden="true" />,
      count: metrics.availableCount,
    },
    {
      id: 'orders',
      label: 'My Bulk Orders',
      icon: <ClipboardList className="w-4 h-4" aria-hidden="true" />,
      count: metrics.openOrders,
    },
    {
      id: 'profile',
      label: 'Organization',
      icon: <Building2 className="w-4 h-4" aria-hidden="true" />,
    },
  ];

  const breadcrumbTitle =
    activeTab === 'dashboard'
      ? 'Dashboard'
      : activeTab === 'marketplace'
        ? 'Verified Extra Stock Marketplace'
        : activeTab === 'orders'
          ? 'My Bulk Purchase Orders'
          : 'Organization Profile';

  const parsedOrderQty = Number.parseFloat(orderQty) || 0;
  const orderPreviewTotal = selectedLot
    ? parsedOrderQty * selectedLot.discountedPrice
    : 0;
  const orderPreviewSavings = selectedLot
    ? parsedOrderQty * (selectedLot.originalPrice - selectedLot.discountedPrice)
    : 0;

  return (
    <AppShell
      user={session.user}
      business={session.business}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) =>
        setActiveTab(id as 'dashboard' | 'marketplace' | 'orders' | 'profile')
      }
      activeMode="BUYER"
      onSwitchMode={onSwitchMode}
      breadcrumbTitle={breadcrumbTitle}
      primaryAction={
        activeTab === 'marketplace' ? (
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded border border-outline-variant bg-surface text-on-surface hover:bg-surface-container font-label text-[13px] font-medium transition-colors duration-120 whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>Track Orders ({metrics.openOrders})</span>
          </button>
        ) : undefined
      }
      onSignOut={onSignOut}
    >
      <div className="flex flex-col gap-6">
        {activeTab === 'dashboard' && <BusinessDashboard session={session} />}

        {welcomeNotice && (
          <div className="rounded-md p-4 bg-primary-container text-on-primary-container border border-primary/20 flex items-center justify-between gap-4">
            <span className="text-[14px] leading-[20px] font-medium">
              {welcomeNotice}
            </span>
            {onDismissNotice && (
              <button
                type="button"
                onClick={onDismissNotice}
                aria-label="Dismiss notice"
                className="p-1 rounded hover:bg-primary/10 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {orderToast && (
          <div className="rounded-md p-4 bg-primary-container text-on-primary-container border border-primary/20 flex items-center justify-between gap-4">
            <span className="text-[14px] font-medium">{orderToast}</span>
            <button
              type="button"
              onClick={() => setOrderToast(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded hover:bg-primary/10 shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-md p-4 bg-error-container text-on-error-container text-[14px] border border-error/20"
          >
            {error}
          </div>
        )}

        {activeTab === 'marketplace' && (
          <>
            {/* Buyer KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-surface border border-outline-variant rounded-md p-5">
                <p className="text-[12px] font-medium text-on-surface-variant">
                  Verified Active Lots
                </p>
                <p className="font-title text-[24px] leading-[32px] font-semibold text-on-surface tabular-nums mt-1">
                  {metrics.availableCount}
                </p>
              </div>
              <div className="bg-surface border border-outline-variant rounded-md p-5">
                <p className="text-[12px] font-medium text-on-surface-variant">
                  Avg. Wholesale Savings
                </p>
                <p className="font-title text-[24px] leading-[32px] font-semibold text-primary tabular-nums mt-1">
                  {metrics.avgSavings}% off
                </p>
              </div>
              <div className="bg-surface border border-outline-variant rounded-md p-5">
                <p className="text-[12px] font-medium text-on-surface-variant">
                  Active Purchase Orders
                </p>
                <p className="font-title text-[24px] leading-[32px] font-semibold text-on-surface tabular-nums mt-1">
                  {metrics.openOrders}
                </p>
              </div>
              <div className="bg-surface border border-outline-variant rounded-md p-5">
                <p className="text-[12px] font-medium text-on-surface-variant">
                  Total Committed Spend
                </p>
                <p className="font-title text-[24px] leading-[32px] font-semibold text-on-surface tabular-nums mt-1">
                  {formatCurrency(metrics.totalSpend)}
                </p>
              </div>
            </div>

            {/* Search, Category Filter & Sort */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search products, SKUs (Stock Keeping Units), or wholesale suppliers..."
                    className="w-full pl-10 pr-4 py-2 rounded bg-surface border border-outline-variant text-[14px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </div>

                <label className="flex items-center gap-2 text-[13px] text-on-surface-variant shrink-0">
                  <span>Sort by</span>
                  <select
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as 'discount' | 'price' | 'expiry')
                    }
                    className="px-3 py-2 rounded bg-surface border border-outline-variant text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value="discount">Highest Discount</option>
                    <option value="price">Lowest Unit Price</option>
                    <option value="expiry">Soonest Best-By</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-1 p-1 bg-surface-container rounded-md overflow-x-auto w-full md:w-fit">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded text-[13px] font-medium transition-colors duration-120 whitespace-nowrap shrink-0 ${
                      categoryFilter === cat
                        ? 'bg-surface text-on-surface shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {cat === 'ALL' ? 'All Categories' : cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Catalog Grid */}
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-80 rounded-md bg-surface border border-outline-variant animate-pulse"
                  />
                ))}
              </div>
            ) : filteredLots.length === 0 ? (
              <div className="bg-surface border border-outline-variant rounded-md p-12 text-center flex flex-col items-center gap-2">
                <Store className="w-10 h-10 text-outline" aria-hidden="true" />
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  No Extra Stock listings match your search
                </h2>
                <p className="text-[14px] text-on-surface-variant">
                  Adjust your category selection or search terms to view available
                  wholesale inventory.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {filteredLots.map((lot) => {
                  const discountPct = Math.round(lot.discountPercentage);
                  const isSoldOut = lot.quantityAvailable <= 0;
                  return (
                    <article
                      key={lot.id}
                      className="bg-surface border border-outline-variant rounded-md overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[4/3] w-full bg-surface-container border-b border-outline-variant overflow-hidden">
                        <LotImage
                          src={lot.imageUrl ?? lot.product.imageUrl ?? ''}
                          alt={lot.product.name}
                        />
                      </div>

                      <div className="p-5 flex-1 flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2 text-[12px] text-on-surface-variant">
                          <span className="truncate">
                            {lot.product.category} · {lot.sellerCity}, {lot.sellerState}
                          </span>
                          <ListingStatusIndicator status={lot.status} />
                        </div>

                        <div className="flex flex-col gap-1">
                          <h2 className="font-title text-[16px] leading-[22px] font-semibold text-on-surface">
                            {lot.product.name}
                          </h2>
                          <p className="text-[13px] leading-[18px] text-on-surface-variant line-clamp-2">
                            {lot.reason}
                          </p>
                        </div>

                        <div className="text-[12px] text-on-surface-variant font-mono tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span
                            title="SKU (Stock Keeping Unit)"
                            aria-label={`SKU (Stock Keeping Unit): ${lot.product.sku}`}
                          >
                            {lot.product.sku}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {lot.expiryDate ? `Best by ${lot.expiryDate}` : 'No expiry date'}
                          </span>
                        </div>

                        <div className="mt-auto pt-3 border-t border-outline-variant flex items-end justify-between gap-3">
                          <div>
                            <div className="flex items-baseline gap-2 tabular-nums">
                              <span className="font-title text-[20px] leading-[26px] font-semibold text-primary">
                                {formatCurrency(lot.discountedPrice)}
                              </span>
                              <span className="text-[13px] text-on-surface-variant line-through">
                                {formatCurrency(lot.originalPrice)}
                              </span>
                              <span className="text-[12px] font-semibold text-primary">
                                -{discountPct}%
                              </span>
                            </div>
                            <p className="text-[12px] text-on-surface-variant tabular-nums">
                              Per {lot.product.unit} · {lot.quantityAvailable} available
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={isSoldOut}
                            onClick={() => openOrderModal(lot)}
                            className="px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-dark disabled:bg-surface-container-high disabled:text-on-surface-variant text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            {isSoldOut ? 'Sold Out' : 'Place Order'}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {activeTab === 'orders' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-headline text-[20px] leading-[26px] font-semibold text-on-surface">
                  Purchase Order History
                </h2>
                <p className="text-[13px] text-on-surface-variant">
                  Monitor supplier confirmations, LTL freight dispatch, and receiving
                  status.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-surface-container rounded-md overflow-x-auto">
                {(
                  [
                    ['ALL', 'All Orders'],
                    ['PENDING', 'Pending'],
                    ['CONFIRMED', 'Confirmed'],
                    ['DISPATCHED', 'Dispatched'],
                    ['FULFILLED', 'Fulfilled'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setOrderStatusFilter(val)}
                    className={`px-3 py-1.5 rounded text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      orderStatusFilter === val
                        ? 'bg-surface text-on-surface shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-surface border border-outline-variant rounded-md overflow-hidden">
              {filteredOrders.length === 0 ? (
                <div className="p-12 text-center flex flex-col items-center gap-3">
                  <ClipboardList
                    className="w-10 h-10 text-outline"
                    aria-hidden="true"
                  />
                  <h3 className="font-title text-[16px] font-semibold text-on-surface">
                    No purchase orders found
                  </h3>
                  <p className="text-[14px] text-on-surface-variant max-w-md">
                    Browse the Extra Stock Marketplace to reserve wholesale lots at
                    discounted rates.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('marketplace')}
                    className="mt-1 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-dark text-[14px] font-medium"
                  >
                    Browse Extra Stock
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-outline-variant bg-surface-container-low text-[12px] font-medium text-on-surface-variant">
                        <th className="py-3 px-4">Order #</th>
                        <th className="py-3 px-4">Supplier</th>
                        <th className="py-3 px-4">Listing & SKU (Stock Keeping Unit)</th>
                        <th className="py-3 px-4 text-right">Qty</th>
                        <th className="py-3 px-4 text-right">Total</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant text-[14px]">
                      {filteredOrders.map((order) => (
                        <tr
                          key={order.id}
                          className="hover:bg-surface-container-low/70 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-mono text-[13px] text-on-surface whitespace-nowrap">
                            {order.orderNumber}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-medium text-on-surface">
                              {order.sellerName}
                            </p>
                            <p className="text-[12px] text-on-surface-variant">
                              Ship to {order.buyerCity}, {order.buyerState}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 max-w-[260px]">
                            <p className="text-on-surface truncate">
                              {order.listingTitle}
                            </p>
                            <p className="font-mono text-[12px] text-on-surface-variant">
                              <span
                                title="SKU (Stock Keeping Unit)"
                                aria-label={`SKU (Stock Keeping Unit): ${order.listingSku}`}
                              >
                                {order.listingSku}
                              </span>{' '}
                              · {formatCurrency(order.unitPrice)} /
                              unit
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                            {order.quantity}
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold text-on-surface tabular-nums whitespace-nowrap">
                            {formatCurrency(order.totalAmount)}
                          </td>
                          <td className="py-3.5 px-4">
                            <OrderStatusIndicator status={order.status} />
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {order.status === 'PENDING' && (
                              <button
                                type="button"
                                disabled={busyOrderId === order.id}
                                onClick={() =>
                                  handleBuyerOrderAction(order.id, 'CANCELLED')
                                }
                                className="px-3 py-1.5 rounded border border-outline-variant text-error hover:bg-error-container text-[13px] font-medium transition-colors disabled:opacity-50"
                              >
                                Cancel Order
                              </button>
                            )}
                            {order.status === 'DISPATCHED' && (
                              <button
                                type="button"
                                disabled={busyOrderId === order.id}
                                onClick={() =>
                                  handleBuyerOrderAction(order.id, 'FULFILLED')
                                }
                                className="px-3 py-1.5 rounded bg-primary text-on-primary hover:bg-primary-dark text-[13px] font-medium transition-colors disabled:opacity-50"
                              >
                                Confirm Delivery
                              </button>
                            )}
                            {(order.status === 'CONFIRMED' ||
                              order.status === 'FULFILLED' ||
                              order.status === 'DECLINED' ||
                              order.status === 'CANCELLED') && (
                              <span className="text-[12px] text-on-surface-variant">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'profile' && (
          <OrganizationProfilePanel
            accessToken={session.accessToken}
            business={session.business}
            role="BUYER"
            onUpdated={onUpdateBusiness}
          />
        )}
      </div>

      {/* Place Bulk Order Modal */}
      {selectedLot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-modal-title"
        >
          <div className="bg-surface border border-outline-variant rounded-md w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-lg flex flex-col gap-5">
            <div className="flex items-center justify-between gap-4 border-b border-outline-variant pb-4">
              <div>
                <h2
                  id="order-modal-title"
                  className="font-title text-[18px] font-semibold text-on-surface"
                >
                  Place Bulk Purchase Order
                </h2>
                <p className="font-mono text-[12px] text-on-surface-variant">
                  <span
                    title="SKU (Stock Keeping Unit)"
                    aria-label={`SKU (Stock Keeping Unit): ${selectedLot.product.sku}`}
                  >
                    {selectedLot.product.sku}
                  </span>{' '}
                  · {selectedLot.sellerBusinessName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLot(null)}
                aria-label="Close modal"
                className="p-1.5 rounded text-on-surface-variant hover:bg-surface-container"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitOrder} className="flex flex-col gap-4">
              <div className="flex gap-4 items-center p-3 rounded bg-surface-container-low border border-outline-variant">
                <div className="w-16 h-12 rounded overflow-hidden border border-outline-variant shrink-0">
                  <LotImage
                    src={selectedLot.imageUrl ?? selectedLot.product.imageUrl ?? ''}
                    alt={selectedLot.product.name}
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-[14px] text-on-surface truncate">
                    {selectedLot.product.name}
                  </p>
                  <p className="text-[12px] text-on-surface-variant tabular-nums">
                    {formatCurrency(selectedLot.discountedPrice)} per{' '}
                    {selectedLot.product.unit} · {selectedLot.quantityAvailable} available
                  </p>
                </div>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Order Quantity (minimum 0.001, maximum{' '}
                  {selectedLot.quantityAvailable})
                </span>
                <input
                  type="number"
                  required
                  min="0.001"
                  max={selectedLot.quantityAvailable}
                  step="0.001"
                  value={orderQty}
                  onChange={(e) => setOrderQty(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-[14px] tabular-nums text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </label>

              <div className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Receiving Address
                </span>
                <p className="text-[13px] text-on-surface-variant">
                  {session.business.name} — {session.business.streetAddress},{' '}
                  {session.business.city}, {session.business.state}{' '}
                  {session.business.zipCode}
                </p>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Dock / Freight Instructions (Optional)
                </span>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Receiving hours, liftgate requirement, PO reference..."
                  className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px] text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </label>

              <div className="p-4 rounded bg-primary-container text-on-primary-container flex items-center justify-between gap-4 tabular-nums">
                <div>
                  <p className="text-[12px] font-medium">Order Total</p>
                  <p className="font-title text-[20px] font-semibold">
                    {formatCurrency(Math.max(0, orderPreviewTotal))}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[12px]">Wholesale Savings</p>
                  <p className="text-[14px] font-semibold">
                    {formatCurrency(Math.max(0, orderPreviewSavings))} saved
                  </p>
                </div>
              </div>

              {orderError && (
                <div
                  role="alert"
                  className="rounded p-3 bg-error-container text-on-error-container text-[13px]"
                >
                  {orderError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-outline-variant">
                <button
                  type="button"
                  onClick={() => setSelectedLot(null)}
                  className="px-4 py-2 rounded border border-outline-variant text-on-surface hover:bg-surface-container text-[14px] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={placingOrder}
                  className="px-5 py-2 rounded bg-primary text-on-primary hover:bg-primary-dark disabled:opacity-60 text-[14px] font-medium"
                >
                  {placingOrder ? 'Submitting...' : 'Submit Purchase Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
};
