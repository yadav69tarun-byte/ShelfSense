import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  PauseCircle,
  Truck,
  XCircle,
} from 'lucide-react';
import type { InventoryStatus, ListingStatus, OrderStatus } from '../types';

export const ListingStatusIndicator: React.FC<{ status: ListingStatus }> = ({
  status,
}) => {
  switch (status) {
    case 'ACTIVE':
      return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-success whitespace-nowrap">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Active</span>
        </span>
      );
    case 'EXPIRED':
      return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-warning whitespace-nowrap">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Expired</span>
        </span>
      );
    case 'SOLD_OUT':
      return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-error whitespace-nowrap">
          <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Sold Out</span>
        </span>
      );
    case 'PAUSED':
    case 'CANCELLED':
      return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-on-surface-variant whitespace-nowrap">
          <PauseCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{status === 'PAUSED' ? 'Paused' : 'Cancelled'}</span>
        </span>
      );
  }
};

export const InventoryStatusIndicator: React.FC<{
  status: InventoryStatus;
}> = ({ status }) => {
  switch (status) {
    case 'ACTIVE':
      return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-success whitespace-nowrap">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Active</span>
        </span>
      );
    case 'LOW_STOCK':
      return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-warning whitespace-nowrap">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Low Stock</span>
        </span>
      );
    case 'OUT_OF_STOCK':
      return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-error whitespace-nowrap">
          <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Out of Stock</span>
        </span>
      );
  }
};

export const OrderStatusIndicator: React.FC<{ status: OrderStatus }> = ({
  status,
}) => {
  switch (status) {
    case 'PENDING':
      return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-warning whitespace-nowrap">
          <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Pending Review</span>
        </span>
      );
    case 'CONFIRMED':
      return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-info whitespace-nowrap">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Confirmed</span>
        </span>
      );
    case 'DISPATCHED':
      return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary whitespace-nowrap">
          <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Dispatched</span>
        </span>
      );
    case 'FULFILLED':
      return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-success whitespace-nowrap">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Fulfilled</span>
        </span>
      );
    case 'DECLINED':
      return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-error whitespace-nowrap">
          <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Declined</span>
        </span>
      );
    case 'CANCELLED':
      return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-on-surface-variant whitespace-nowrap">
          <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Cancelled</span>
        </span>
      );
  }
};
