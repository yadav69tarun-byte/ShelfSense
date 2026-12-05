export type WorkspaceMode = 'SELLER' | 'BUYER';
export type UserRole = 'USER' | 'ADMIN';

export type BusinessType =
  | 'Wholesale Distributor'
  | 'Food & Beverage Manufacturer'
  | 'Grocery & Retail Chain'
  | 'Hospitality & Foodservice'
  | 'Packaging & Supplies';

export type ListingStatus =
  | 'ACTIVE'
  | 'PAUSED'
  | 'SOLD_OUT'
  | 'EXPIRED'
  | 'CANCELLED';

export type InventoryStatus = 'ACTIVE' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'DISPATCHED'
  | 'FULFILLED'
  | 'DECLINED'
  | 'CANCELLED';

export interface BusinessProfile {
  id: string;
  name: string;
  type: BusinessType;
  email: string;
  phone: string;
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
  canBuy: boolean;
  canSell: boolean;
}

export interface UserAccount {
  id: string;
  role: UserRole;
  fullName: string;
  workEmail: string;
  businessId: string;
}

export interface AuthSession {
  accessToken: string;
  user: UserAccount;
  business: BusinessProfile;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  description: string | null;
  unit: string;
  imageUrl: string | null;
}

export interface InventoryItem {
  id: string;
  product: Product;
  quantity: number;
  unitPrice: number;
  batchNumber: string;
  expiryDate: string | null;
  status: InventoryStatus;
}

export interface SurplusListing {
  id: string;
  inventoryItemId: string;
  sellerBusinessId: string;
  sellerBusinessName: string;
  sellerCity: string;
  sellerState: string;
  product: Product;
  quantityAvailable: number;
  originalPrice: number;
  discountedPrice: number;
  discountPercentage: number;
  reason: string;
  imageUrl: string | null;
  expiryDate: string | null;
  status: ListingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseOrder {
  id: string;
  orderNumber: string;
  listingId: string;
  listingTitle: string;
  listingSku: string;
  unitLabel: string;
  sellerId: string;
  sellerName: string;
  buyerId: string;
  buyerName: string;
  buyerCity: string;
  buyerState: string;
  shippingAddress: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  status: OrderStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummary {
  totalProducts: number;
  totalInventoryQuantity: number;
  totalInventoryItems: number;
  lowStockItems: number;
  activeListings: number;
  expiredListings: number;
  activeOrders: number;
  pendingOrders: number;
  acceptedOrders: number;
  completedOrders: number;
  totalSales: number;
  totalPurchases: number;
}

export interface DashboardInventorySummary {
  totalItems: number;
  totalQuantity: number;
  activeItems: number;
  lowStockItems: number;
  outOfStockItems: number;
}

export interface DashboardListingSummary {
  activeListings: number;
  expiredListings: number;
  pausedListings: number;
  soldOutListings: number;
}

export type DashboardOrderStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COMPLETED';

export interface DashboardRecentOrder {
  id: string;
  role: 'BUYER' | 'SELLER';
  counterpartyBusinessName: string;
  status: DashboardOrderStatus;
  totalAmount: number;
  createdAt: string;
}

export interface DashboardRecentOrdersPage {
  content: DashboardRecentOrder[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
