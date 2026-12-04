export type WorkspaceMode = 'SELLER' | 'BUYER';
export type UserRole = 'USER' | 'ADMIN';

export type BusinessType =
  | 'Wholesale Distributor'
  | 'Food & Beverage Manufacturer'
  | 'Grocery & Retail Chain'
  | 'Hospitality & Foodservice'
  | 'Packaging & Supplies';

export type ListingCategory =
  | 'Oils & Condiments'
  | 'Coffee & Beverages'
  | 'Pantry & Dry Goods'
  | 'Packaging & Supplies';

export type ListingStatus = 'ACTIVE' | 'LOW_STOCK' | 'SOLD_OUT' | 'PAUSED';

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

export interface SurplusListing {
  id: string;
  sku: string;
  sellerId: string;
  sellerName: string;
  sellerCity: string;
  sellerState: string;
  title: string;
  category: ListingCategory;
  description: string;
  imageUrl: string;
  unitLabel: string;
  quantityAvailable: number;
  minOrderQty: number;
  originalPrice: number;
  surplusPrice: number;
  bestByDate: string;
  warehouseLocation: string;
  status: ListingStatus;
  createdAt: string;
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
