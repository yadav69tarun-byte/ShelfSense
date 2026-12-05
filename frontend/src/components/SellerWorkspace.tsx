import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  ClipboardList,
  Edit3,
  LayoutDashboard,
  Package,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  createListing,
  deleteListing,
  fetchInventory,
  fetchListings,
  uploadImage,
  updateListingStatus,
  updateListing,
  updateOrderStatus,
} from '../api';
import type {
  AuthSession,
  BusinessProfile,
  InventoryItem,
  ListingStatus,
  OrderStatus,
  PurchaseOrder,
  SurplusListing,
  WorkspaceMode,
} from '../types';
import { AppShell, NavItem } from './AppShell';
import { BusinessDashboard } from './BusinessDashboard';
import { LotImage } from './LotImage';
import { OrganizationProfilePanel } from './OrganizationProfilePanel';
import { SellerCatalogManager } from './SellerCatalogManager';
import { ListingStatusIndicator, OrderStatusIndicator } from './StatusText';

interface SellerWorkspaceProps {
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

const SUPPORTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png']);
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export const SellerWorkspace: React.FC<SellerWorkspaceProps> = ({
  session,
  welcomeNotice,
  onDismissNotice,
  onSwitchMode,
  onUpdateBusiness,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'inventory' | 'orders' | 'profile'
  >(
    'dashboard',
  );
  const [listings, setListings] = useState<SurplusListing[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ListingStatus>('ALL');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'ALL' | OrderStatus>('ALL');

  // Create / Edit Extra Stock Listing Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLot, setEditingLot] = useState<SurplusListing | null>(null);
  const [formInventoryId, setFormInventoryId] = useState('');
  const [formQty, setFormQty] = useState('');
  const [formDiscountedPrice, setFormDiscountedPrice] = useState('');
  const [formImageUrl, setFormImageUrl] = useState<string | null>(null);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [formReason, setFormReason] = useState('');
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!selectedImageFile) return;
    const previewUrl = URL.createObjectURL(selectedImageFile);
    setImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [selectedImageFile]);

  const loadData = useCallback(async () => {
    if (activeTab !== 'inventory') return;
    setLoading(true);
    setError(null);
    try {
      const [lotRes, inventoryRes] = await Promise.all([
        fetchListings(session.accessToken, 'SELLER'),
        fetchInventory(session.accessToken),
      ]);
      setListings(lotRes.listings);
      setInventoryItems(inventoryRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace data.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, session.accessToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingLot(null);
    const firstInventory = inventoryItems.find(
      (item) => getAvailableQuantity(item.id) > 0,
    );
    setFormInventoryId(firstInventory?.id ?? '');
    setFormQty(firstInventory ? String(getAvailableQuantity(firstInventory.id)) : '');
    setFormDiscountedPrice(firstInventory ? String(firstInventory.unitPrice) : '');
    setFormImageUrl(null);
    setSelectedImageFile(null);
    setImagePreview(firstInventory?.product.imageUrl ?? null);
    setUploadedImageUrl(null);
    setRemoveImage(false);
    if (imageInputRef.current) imageInputRef.current.value = '';
    setFormReason('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (lot: SurplusListing) => {
    setEditingLot(lot);
    setFormInventoryId(lot.inventoryItemId);
    setFormQty(String(lot.quantityAvailable));
    setFormDiscountedPrice(String(lot.discountedPrice));
    setFormImageUrl(lot.imageUrl);
    setSelectedImageFile(null);
    setImagePreview(lot.imageUrl ?? lot.product.imageUrl ?? null);
    setUploadedImageUrl(null);
    setRemoveImage(false);
    if (imageInputRef.current) imageInputRef.current.value = '';
    setFormReason(lot.reason);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveLot = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSaving(true);
    try {
      const quantityAvailable = Number.parseFloat(formQty);
      const discountedPrice = Number.parseFloat(formDiscountedPrice);
      const selectedInventory = inventoryItems.find(
        (item) => item.id === formInventoryId,
      );
      if (!Number.isFinite(quantityAvailable) || quantityAvailable <= 0) {
        throw new Error('Enter a quantity greater than zero.');
      }
      if (!Number.isFinite(discountedPrice) || discountedPrice <= 0) {
        throw new Error('Enter a discounted price greater than zero.');
      }
      if (!formReason.trim()) {
        throw new Error('Enter a reason for the Extra Stock listing.');
      }
      if (!selectedInventory) {
        throw new Error('Select an inventory batch for this listing.');
      }
      const maxQuantity = getAvailableQuantity(
        selectedInventory.id,
        editingLot?.id,
      );
      if (quantityAvailable > maxQuantity) {
        throw new Error(
          `Only ${maxQuantity} units are available for this inventory batch.`,
        );
      }
      if (discountedPrice > selectedInventory.unitPrice) {
        throw new Error('The discounted price cannot exceed the inventory unit price.');
      }

      const imageUrl = selectedImageFile
        ? uploadedImageUrl ?? (await uploadImage(session.accessToken, selectedImageFile))
        : formImageUrl;
      if (selectedImageFile && !uploadedImageUrl) {
        setUploadedImageUrl(imageUrl);
      }

      if (editingLot) {
        const saved = await updateListing(session.accessToken, editingLot.id, {
          quantityAvailable,
          discountedPrice,
          reason: formReason.trim(),
          imageUrl,
          removeImage,
        });
        setListings((prev) =>
          prev.map((item) => (item.id === saved.id ? saved : item)),
        );
      } else {
        const saved = await createListing(session.accessToken, {
          inventoryItemId: selectedInventory.id,
          quantityAvailable,
          discountedPrice,
          reason: formReason.trim(),
          imageUrl,
        });
        setListings((prev) => [saved, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save Extra Stock listing.',
      );
    } finally {
      setFormSaving(false);
    }
  };

  const handleImageSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (
      !SUPPORTED_IMAGE_TYPES.has(file.type) ||
      !['.jpg', '.jpeg', '.png'].includes(extension)
    ) {
      setSelectedImageFile(null);
      const productImage =
        inventoryItems.find((item) => item.id === formInventoryId)?.product.imageUrl ??
        null;
      setImagePreview(formImageUrl ?? productImage);
      setUploadedImageUrl(null);
      setFormError('Choose a valid JPEG or PNG image.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setSelectedImageFile(null);
      const productImage =
        inventoryItems.find((item) => item.id === formInventoryId)?.product.imageUrl ??
        null;
      setImagePreview(formImageUrl ?? productImage);
      setUploadedImageUrl(null);
      setFormError('Image files must be 5 MB or smaller.');
      event.target.value = '';
      return;
    }
    setFormError(null);
    setUploadedImageUrl(null);
    setRemoveImage(false);
    setSelectedImageFile(file);
  };

  const handleRemoveListingImage = () => {
    setSelectedImageFile(null);
    setUploadedImageUrl(null);
    setFormImageUrl(null);
    setRemoveImage(Boolean(editingLot?.imageUrl));
    setImagePreview(
      inventoryItems.find((item) => item.id === formInventoryId)?.product.imageUrl ??
        null,
    );
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const handleTogglePause = async (lot: SurplusListing) => {
    setBusyId(lot.id);
    try {
      const nextStatus: Extract<ListingStatus, 'ACTIVE' | 'PAUSED'> =
        lot.status === 'PAUSED' ? 'ACTIVE' : 'PAUSED';
      const saved = await updateListingStatus(
        session.accessToken,
        lot.id,
        nextStatus,
      );
      setListings((prev) =>
        prev.map((item) => (item.id === saved.id ? saved : item)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update listing.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLot = async (lot: SurplusListing) => {
    setBusyId(lot.id);
    try {
      await deleteListing(session.accessToken, lot.id);
      setListings((prev) => prev.filter((item) => item.id !== lot.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete listing.');
    } finally {
      setBusyId(null);
    }
  };

  const getAvailableQuantity = (
    inventoryItemId: string,
    excludeListingId?: string,
  ): number => {
    const inventoryItem = inventoryItems.find((item) => item.id === inventoryItemId);
    if (!inventoryItem) return 0;
    const activeListedQuantity = listings
      .filter(
        (listing) =>
          listing.inventoryItemId === inventoryItemId &&
          listing.status === 'ACTIVE' &&
          listing.id !== excludeListingId,
      )
      .reduce((sum, listing) => sum + listing.quantityAvailable, 0);
    return Math.max(0, inventoryItem.quantity - activeListedQuantity);
  };

  const handleOrderTransition = async (orderId: string, status: OrderStatus) => {
    setBusyId(orderId);
    try {
      const res = await updateOrderStatus(session.accessToken, orderId, status);
      setOrders((prev) =>
        prev.map((item) => (item.id === res.order.id ? res.order : item)),
      );
      // Reload listings in case declining restored inventory
      if (status === 'DECLINED') {
        const lotRes = await fetchListings(session.accessToken, 'SELLER');
        setListings(lotRes.listings);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order status.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return listings.filter((lot) => {
      if (statusFilter !== 'ALL' && lot.status !== statusFilter) return false;
      if (!q) return true;
      return (
        lot.product.name.toLowerCase().includes(q) ||
        lot.product.sku.toLowerCase().includes(q) ||
        lot.product.category.toLowerCase().includes(q)
      );
    });
  }, [listings, searchQuery, statusFilter]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'ALL') return orders;
    return orders.filter((o) => o.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  const metrics = useMemo(() => {
    const activeLots = listings.filter((listing) => listing.status === 'ACTIVE').length;
    const totalUnits = listings.reduce((sum, l) => sum + l.quantityAvailable, 0);
    const avgDiscount =
      listings.length > 0
        ? Math.round(
            listings.reduce((sum, listing) => sum + listing.discountPercentage, 0) /
              listings.length,
          )
        : 0;
    const activeOrderRevenue = orders
      .filter((o) => o.status !== 'DECLINED' && o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    return { activeLots, totalUnits, avgDiscount, activeOrderRevenue };
  }, [listings, orders]);

  const pendingOrdersCount = orders.filter((o) => o.status === 'PENDING').length;

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-4 h-4" aria-hidden="true" />,
    },
    {
      id: 'inventory',
      label: 'Products, Inventory & Extra Stock Listings',
      icon: <Package className="w-4 h-4" aria-hidden="true" />,
      count: listings.length,
    },
    {
      id: 'orders',
      label: 'Incoming Orders',
      icon: <ClipboardList className="w-4 h-4" aria-hidden="true" />,
      count: pendingOrdersCount,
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
      : activeTab === 'inventory'
        ? 'Inventory & Extra Stock Listings'
        : activeTab === 'orders'
          ? 'Incoming B2B Orders'
          : 'Organization Profile';

  return (
    <AppShell
      user={session.user}
      business={session.business}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) =>
        setActiveTab(id as 'dashboard' | 'inventory' | 'orders' | 'profile')
      }
      activeMode="SELLER"
      onSwitchMode={onSwitchMode}
      breadcrumbTitle={breadcrumbTitle}
      primaryAction={
        activeTab === 'inventory' ? (
          <button
            type="button"
            onClick={openCreateModal}
                disabled={!inventoryItems.some((item) => getAvailableQuantity(item.id) > 0)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-dark disabled:opacity-50 font-label text-[13px] font-medium transition-colors duration-120 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>List Extra Stock</span>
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

        {error && (
          <div
            role="alert"
            className="rounded-md p-4 bg-error-container text-on-error-container text-[14px] border border-error/20"
          >
            {error}
          </div>
        )}

        {activeTab === 'inventory' && (
          <>
            {/* KPI Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-surface border border-outline-variant rounded-md p-5">
                <p className="text-[12px] leading-[16px] font-medium text-on-surface-variant">
                  Active Extra Stock Listings
                </p>
                <p className="font-title text-[24px] leading-[32px] font-semibold text-on-surface tabular-nums mt-1">
                  {metrics.activeLots}
                </p>
              </div>
              <div className="bg-surface border border-outline-variant rounded-md p-5">
                <p className="text-[12px] leading-[16px] font-medium text-on-surface-variant">
                  Total Units Available
                </p>
                <p className="font-title text-[24px] leading-[32px] font-semibold text-on-surface tabular-nums mt-1">
                  {metrics.totalUnits.toLocaleString()}
                </p>
              </div>
              <div className="bg-surface border border-outline-variant rounded-md p-5">
                <p className="text-[12px] leading-[16px] font-medium text-on-surface-variant">
                  Avg. Wholesale Markdown
                </p>
                <p className="font-title text-[24px] leading-[32px] font-semibold text-primary tabular-nums mt-1">
                  {metrics.avgDiscount}% off
                </p>
              </div>
              <div className="bg-surface border border-outline-variant rounded-md p-5">
                <p className="text-[12px] leading-[16px] font-medium text-on-surface-variant">
                  Committed B2B Volume
                </p>
                <p className="font-title text-[24px] leading-[32px] font-semibold text-on-surface tabular-nums mt-1">
                  {formatCurrency(metrics.activeOrderRevenue)}
                </p>
              </div>
            </div>

            {/* Search & Status Filters */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search SKU (Stock Keeping Unit), product title, or warehouse bay..."
                  className="w-full pl-10 pr-4 py-2 rounded bg-surface border border-outline-variant text-[14px] text-on-surface placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-surface-container rounded-md overflow-x-auto">
                {(
                  [
                    ['ALL', 'All Listings'],
                    ['ACTIVE', 'Active'],
                    ['PAUSED', 'Paused'],
                    ['SOLD_OUT', 'Sold Out'],
                    ['EXPIRED', 'Expired'],
                    ['CANCELLED', 'Cancelled'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setStatusFilter(val)}
                    className={`px-3 py-1.5 rounded text-[13px] font-medium transition-colors duration-120 whitespace-nowrap shrink-0 ${
                      statusFilter === val
                        ? 'bg-surface text-on-surface shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Extra Stock Listings */}
            <div className="bg-surface border border-outline-variant rounded-md overflow-hidden">
              {loading ? (
                <div className="p-6 flex flex-col gap-4">
                  {[1, 2, 3].map((row) => (
                    <div
                      key={row}
                      className="h-14 rounded bg-surface-container animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredListings.length === 0 ? (
                <div className="p-12 text-center flex flex-col items-center gap-3">
                  <Package className="w-10 h-10 text-outline" aria-hidden="true" />
                  <h2 className="font-title text-[16px] font-semibold text-on-surface">
                    {listings.length === 0
                      ? 'No Extra Stock listings published yet'
                      : 'No listings match your current filters'}
                  </h2>
                  <p className="text-[14px] text-on-surface-variant max-w-md">
                    {listings.length === 0
                      ? 'List your first discounted extra stock to start receiving bulk purchase orders from verified buyers.'
                      : 'Try clearing your search query or switching the status filter.'}
                  </p>
                  {listings.length === 0 && (
                    <button
                      type="button"
                      onClick={openCreateModal}
                      className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-dark font-label text-[14px] font-medium transition-colors"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>List Extra Stock</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-outline-variant bg-surface-container-low text-[12px] font-medium text-on-surface-variant">
                        <th className="py-3 px-4">Product & SKU (Stock Keeping Unit)</th>
                        <th className="py-3 px-4">Category & Reason</th>
                        <th className="py-3 px-4 text-right">Available</th>
                        <th className="py-3 px-4 text-right">Extra Stock Price</th>
                        <th className="py-3 px-4">Expiry</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant text-[14px]">
                      {filteredListings.map((lot) => {
                        return (
                          <tr
                            key={lot.id}
                            className="hover:bg-surface-container-low/70 transition-colors"
                          >
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3 min-w-[260px]">
                                <div className="w-12 h-9 rounded overflow-hidden border border-outline-variant shrink-0">
                                  <LotImage
                                    src={lot.imageUrl ?? lot.product.imageUrl ?? ''}
                                    alt={lot.product.name}
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="font-medium text-on-surface truncate max-w-[280px]">
                                    {lot.product.name}
                                  </p>
                                  <p className="font-mono text-[12px] text-on-surface-variant">
                                    <span
                                      title="SKU (Stock Keeping Unit)"
                                      aria-label={`SKU (Stock Keeping Unit): ${lot.product.sku}`}
                                    >
                                      {lot.product.sku}
                                    </span>{' '}
                                    · {lot.product.unit}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className="text-on-surface">{lot.product.category}</p>
                              <p className="text-[12px] text-on-surface-variant">
                                {lot.reason}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                              <p className="font-medium text-on-surface">
                                {lot.quantityAvailable}
                              </p>
                              <p className="text-[12px] text-on-surface-variant">
                                {lot.product.unit}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                              <p className="font-semibold text-primary">
                                {formatCurrency(lot.discountedPrice)}
                              </p>
                              <p className="text-[12px] text-on-surface-variant">
                                <span className="line-through">
                                  {formatCurrency(lot.originalPrice)}
                                </span>{' '}
                                · {Math.round(lot.discountPercentage)}% off
                              </p>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-[13px] text-on-surface-variant tabular-nums whitespace-nowrap">
                              {lot.expiryDate ?? '—'}
                            </td>
                            <td className="py-3.5 px-4">
                              <ListingStatusIndicator status={lot.status} />
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={
                                    lot.status !== 'ACTIVE' && lot.status !== 'PAUSED'
                                  }
                                  onClick={() => openEditModal(lot)}
                                  title="Edit listing"
                                  aria-label={`Edit ${lot.product.name}`}
                                  className="p-2 rounded border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors disabled:opacity-40"
                                >
                                  <Edit3 className="w-4 h-4" aria-hidden="true" />
                                </button>
                                {(lot.status === 'ACTIVE' || lot.status === 'PAUSED') && (
                                  <button
                                    type="button"
                                    disabled={busyId === lot.id}
                                    onClick={() => handleTogglePause(lot)}
                                    title={
                                      lot.status === 'PAUSED'
                                        ? 'Resume listing'
                                        : 'Pause listing'
                                    }
                                    aria-label={
                                      lot.status === 'PAUSED'
                                        ? `Resume ${lot.product.name}`
                                        : `Pause ${lot.product.name}`
                                    }
                                    className="p-2 rounded border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors disabled:opacity-50"
                                  >
                                    {lot.status === 'PAUSED' ? (
                                      <Play className="w-4 h-4" aria-hidden="true" />
                                    ) : (
                                      <Pause className="w-4 h-4" aria-hidden="true" />
                                    )}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busyId === lot.id}
                                  onClick={() => handleDeleteLot(lot)}
                                  title="Delete listing"
                                  aria-label={`Delete ${lot.product.name}`}
                                  className="p-2 rounded border border-outline-variant text-on-surface-variant hover:text-error hover:bg-error-container/50 transition-colors disabled:opacity-50"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <SellerCatalogManager
              session={session}
              inventoryItems={inventoryItems}
              onInventoryChanged={setInventoryItems}
            />
          </>
        )}

        {activeTab === 'orders' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-headline text-[20px] leading-[26px] font-semibold text-on-surface">
                  Incoming B2B Purchase Orders
                </h2>
                <p className="text-[13px] text-on-surface-variant">
                  Review, confirm, and dispatch wholesale bulk orders from verified
                  buyers.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-surface-container rounded-md overflow-x-auto">
                {(
                  [
                    ['ALL', 'All'],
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
                <div className="p-12 text-center flex flex-col items-center gap-2">
                  <ClipboardList
                    className="w-10 h-10 text-outline"
                    aria-hidden="true"
                  />
                  <h3 className="font-title text-[16px] font-semibold text-on-surface">
                    No incoming orders in this view
                  </h3>
                  <p className="text-[14px] text-on-surface-variant">
                    Orders placed by B2B buyers on your active Extra Stock listings appear here.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-outline-variant bg-surface-container-low text-[12px] font-medium text-on-surface-variant">
                        <th className="py-3 px-4">Order #</th>
                        <th className="py-3 px-4">Buyer Organization</th>
                        <th className="py-3 px-4">Listing & SKU (Stock Keeping Unit)</th>
                        <th className="py-3 px-4 text-right">Qty</th>
                        <th className="py-3 px-4 text-right">Total</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Fulfillment Action</th>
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
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-on-surface">
                              {order.buyerName}
                            </p>
                            <p className="text-[12px] text-on-surface-variant">
                              {order.buyerCity}, {order.buyerState}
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
                              </span>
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
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busyId === order.id}
                                  onClick={() =>
                                    handleOrderTransition(order.id, 'CONFIRMED')
                                  }
                                  className="px-3 py-1.5 rounded bg-primary text-on-primary hover:bg-primary-dark text-[13px] font-medium transition-colors disabled:opacity-50"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === order.id}
                                  onClick={() =>
                                    handleOrderTransition(order.id, 'DECLINED')
                                  }
                                  className="px-3 py-1.5 rounded border border-outline-variant text-error hover:bg-error-container text-[13px] font-medium transition-colors disabled:opacity-50"
                                >
                                  Decline
                                </button>
                              </div>
                            )}
                            {order.status === 'CONFIRMED' && (
                              <button
                                type="button"
                                disabled={busyId === order.id}
                                onClick={() =>
                                  handleOrderTransition(order.id, 'DISPATCHED')
                                }
                                className="px-3 py-1.5 rounded bg-primary text-on-primary hover:bg-primary-dark text-[13px] font-medium transition-colors disabled:opacity-50"
                              >
                                Mark Dispatched
                              </button>
                            )}
                            {order.status === 'DISPATCHED' && (
                              <button
                                type="button"
                                disabled={busyId === order.id}
                                onClick={() =>
                                  handleOrderTransition(order.id, 'FULFILLED')
                                }
                                className="px-3 py-1.5 rounded border border-outline-variant text-on-surface hover:bg-surface-container text-[13px] font-medium transition-colors disabled:opacity-50"
                              >
                                Complete Delivery
                              </button>
                            )}
                            {(order.status === 'FULFILLED' ||
                              order.status === 'DECLINED' ||
                              order.status === 'CANCELLED') && (
                              <span className="text-[12px] text-on-surface-variant">
                                Closed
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
            role="SELLER"
            onUpdated={onUpdateBusiness}
          />
        )}
      </div>

      {/* Create / Edit Extra Stock Listing Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lot-modal-title"
        >
          <div className="bg-surface border border-outline-variant rounded-md w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-lg flex flex-col gap-5">
            <div className="flex items-center justify-between gap-4 border-b border-outline-variant pb-4">
              <h2
                id="lot-modal-title"
                className="font-title text-[18px] font-semibold text-on-surface"
              >
                {editingLot ? 'Update Extra Stock Listing' : 'List Extra Stock'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded text-on-surface-variant hover:bg-surface-container"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveLot} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className="font-label text-[12px] font-medium text-on-surface">
                    Inventory Batch
                  </span>
                  <select
                    required
                    disabled={Boolean(editingLot)}
                    value={formInventoryId}
                    onChange={(event) => {
                      const selected = inventoryItems.find(
                        (item) => item.id === event.target.value,
                      );
                      setFormInventoryId(event.target.value);
                      setFormQty(
                        selected
                          ? String(getAvailableQuantity(selected.id))
                          : '',
                      );
                      setFormDiscountedPrice(
                        selected ? String(selected.unitPrice) : '',
                      );
                      setFormImageUrl(null);
                      setSelectedImageFile(null);
                      setImagePreview(selected?.product.imageUrl ?? null);
                      setUploadedImageUrl(null);
                      setRemoveImage(false);
                      if (imageInputRef.current) imageInputRef.current.value = '';
                    }}
                    className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px] text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none disabled:opacity-70"
                  >
                    {inventoryItems
                      .filter(
                        (item) =>
                          getAvailableQuantity(item.id, editingLot?.id) > 0 ||
                          item.id === editingLot?.inventoryItemId,
                      )
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.product.name} · {item.batchNumber} ·{' '}
                          {getAvailableQuantity(item.id, editingLot?.id)}{' '}
                          {item.product.unit} available
                        </option>
                      ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] font-medium text-on-surface">
                    Quantity to List
                  </span>
                  <input
                    type="number"
                    min="0.001"
                    max={formInventoryId
                      ? getAvailableQuantity(formInventoryId, editingLot?.id)
                      : undefined}
                    step="0.001"
                    required
                    value={formQty}
                    onChange={(event) => setFormQty(event.target.value)}
                    className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px] tabular-nums text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] font-medium text-on-surface">
                    Discounted Unit Price ($)
                  </span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={inventoryItems.find((item) => item.id === formInventoryId)?.unitPrice}
                    required
                    value={formDiscountedPrice}
                    onChange={(event) =>
                      setFormDiscountedPrice(event.target.value)
                    }
                    className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px] tabular-nums text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className="font-label text-[12px] font-medium text-on-surface">
                    Reason for Extra Stock
                  </span>
                  <textarea
                    rows={3}
                    maxLength={100}
                    required
                    value={formReason}
                    onChange={(event) => setFormReason(event.target.value)}
                    placeholder="For example: excess seasonal stock or approaching expiry."
                    className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px] text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-2 sm:col-span-2">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-[12px] font-medium text-on-surface">
                      Listing Image (optional)
                    </span>
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                      onChange={handleImageSelection}
                      className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px] text-on-surface file:mr-3 file:rounded file:border-0 file:bg-surface-container file:px-3 file:py-1 file:text-on-surface"
                    />
                  </label>
                  <p className="text-[12px] text-on-surface-variant">
                    The product image is used by default. Choose a JPEG or PNG up to 5 MB to use a separate listing image.
                  </p>
                  {imagePreview && (
                    <div className="flex items-center gap-3">
                      <img
                        src={imagePreview}
                        alt="Listing image preview"
                        className="w-24 h-20 rounded border border-outline-variant object-cover"
                      />
                      {(formImageUrl || selectedImageFile) && (
                        <button
                          type="button"
                          onClick={handleRemoveListingImage}
                          className="px-3 py-1.5 rounded border border-outline-variant text-on-surface hover:bg-surface-container text-[13px] font-medium"
                        >
                          Remove listing image
                        </button>
                      )}
                    </div>
                  )}
                  {!imagePreview && (formImageUrl || selectedImageFile) && (
                    <button
                      type="button"
                      onClick={handleRemoveListingImage}
                      className="self-start px-3 py-1.5 rounded border border-outline-variant text-on-surface hover:bg-surface-container text-[13px] font-medium"
                    >
                      Remove listing image
                    </button>
                  )}
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded p-3 bg-error-container text-on-error-container text-[13px]"
                >
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-outline-variant">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded border border-outline-variant text-on-surface hover:bg-surface-container text-[14px] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSaving || !formInventoryId}
                  className="px-5 py-2 rounded bg-primary text-on-primary hover:bg-primary-dark disabled:opacity-60 text-[14px] font-medium"
                >
                  {formSaving
                    ? 'Saving...'
                    : editingLot
                      ? 'Save Updates'
                      : 'List Extra Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
};
