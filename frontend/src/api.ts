import type {
  AccountRole,
  AuthSession,
  BusinessProfile,
  BusinessType,
  ListingCategory,
  ListingStatus,
  OrderStatus,
  PurchaseOrder,
  SurplusListing,
  UserAccount,
} from './types';

async function request<T>(
  url: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}`,
    );
  }
  return data as T;
}

export interface RegisterPayload {
  role: AccountRole;
  fullName: string;
  workEmail: string;
  phone: string;
  password: string;
  businessName: string;
  businessType: BusinessType;
  businessEmail: string;
  businessPhone: string;
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
}

export function registerBusiness(payload: RegisterPayload): Promise<AuthSession> {
  return request<AuthSession>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginUser(email: string, password: string): Promise<AuthSession> {
  return request<AuthSession>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function loginDemo(role: AccountRole): Promise<AuthSession> {
  return request<AuthSession>('/api/auth/demo', {
    method: 'POST',
    body: JSON.stringify({ role }),
  });
}

export function switchAccountMode(
  token: string,
  role: AccountRole,
): Promise<{ user: UserAccount }> {
  return request<{ user: UserAccount }>(
    '/api/auth/mode',
    {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    },
    token,
  );
}

export function updateBusinessProfile(
  token: string,
  payload: Partial<Omit<BusinessProfile, 'id'>>,
): Promise<{ business: BusinessProfile }> {
  return request<{ business: BusinessProfile }>(
    '/api/business',
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export function fetchListings(
  token: string,
  mode: AccountRole,
): Promise<{ listings: SurplusListing[] }> {
  return request<{ listings: SurplusListing[] }>(
    `/api/listings?mode=${encodeURIComponent(mode)}`,
    {},
    token,
  );
}

export interface CreateListingPayload {
  title: string;
  sku: string;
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
}

export function createListing(
  token: string,
  payload: CreateListingPayload,
): Promise<{ listing: SurplusListing }> {
  return request<{ listing: SurplusListing }>(
    '/api/listings',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export function updateListing(
  token: string,
  id: string,
  payload: Partial<CreateListingPayload> & { status?: ListingStatus },
): Promise<{ listing: SurplusListing }> {
  return request<{ listing: SurplusListing }>(
    `/api/listings/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export function deleteListing(
  token: string,
  id: string,
): Promise<{ deleted: boolean }> {
  return request<{ deleted: boolean }>(
    `/api/listings/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
    token,
  );
}

export function fetchOrders(
  token: string,
  mode: AccountRole,
): Promise<{ orders: PurchaseOrder[] }> {
  return request<{ orders: PurchaseOrder[] }>(
    `/api/orders?mode=${encodeURIComponent(mode)}`,
    {},
    token,
  );
}

export function placeOrder(
  token: string,
  payload: { listingId: string; quantity: number; notes: string },
): Promise<{ order: PurchaseOrder; listing: SurplusListing }> {
  return request<{ order: PurchaseOrder; listing: SurplusListing }>(
    '/api/orders',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export function updateOrderStatus(
  token: string,
  orderId: string,
  status: OrderStatus,
): Promise<{ order: PurchaseOrder }> {
  return request<{ order: PurchaseOrder }>(
    `/api/orders/${encodeURIComponent(orderId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
    token,
  );
}
