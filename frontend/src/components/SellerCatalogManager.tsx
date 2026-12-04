import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Edit3, Package, Plus, Trash2, X } from 'lucide-react';
import {
  createInventoryItem,
  createProduct,
  deleteInventoryItem,
  fetchInventory,
  fetchProducts,
  uploadImage,
  updateInventoryItem,
  updateProduct,
  type InventoryPayload,
  type ProductPayload,
} from '../api';
import type {
  AuthSession,
  InventoryItem,
  Product,
} from '../types';
import { InventoryStatusIndicator } from './StatusText';

interface SellerCatalogManagerProps {
  session: AuthSession;
  inventoryItems: InventoryItem[];
  onInventoryChanged: (items: InventoryItem[]) => void;
}

const EMPTY_PRODUCT: ProductPayload = {
  name: '',
  category: '',
  description: '',
  unit: '',
  imageUrl: null,
};

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const SUPPORTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png']);

type InventoryForm = Omit<InventoryPayload, 'quantity' | 'unitPrice'> & {
  quantity: string;
  unitPrice: string;
};

const EMPTY_INVENTORY: InventoryForm = {
  productId: '',
  quantity: '',
  unitPrice: '',
  batchNumber: '',
  expiryDate: null,
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value);
}

export const SellerCatalogManager: React.FC<SellerCatalogManagerProps> = ({
  session,
  inventoryItems,
  onInventoryChanged,
}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formKind, setFormKind] = useState<'product' | 'inventory' | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingInventory, setEditingInventory] = useState<InventoryItem | null>(
    null,
  );
  const [productForm, setProductForm] = useState<ProductPayload>(EMPTY_PRODUCT);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [inventoryForm, setInventoryForm] = useState<InventoryForm>(EMPTY_INVENTORY);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyInventoryId, setBusyInventoryId] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!selectedImageFile) return;
    const previewUrl = URL.createObjectURL(selectedImageFile);
    setImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [selectedImageFile]);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [productData, inventoryData] = await Promise.all([
        fetchProducts(session.accessToken),
        fetchInventory(session.accessToken),
      ]);
      setProducts(productData);
      onInventoryChanged(inventoryData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load products and inventory.',
      );
    } finally {
      setLoading(false);
    }
  }, [session.accessToken, onInventoryChanged]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const openNewProduct = () => {
    setEditingProduct(null);
    setProductForm(EMPTY_PRODUCT);
    setSelectedImageFile(null);
    setImagePreview(null);
    setUploadedImageUrl(null);
    if (imageInputRef.current) imageInputRef.current.value = '';
    setFormError(null);
    setFormKind('product');
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      category: product.category,
      description: product.description ?? '',
      unit: product.unit,
      imageUrl: product.imageUrl,
    });
    setSelectedImageFile(null);
    setImagePreview(product.imageUrl);
    setUploadedImageUrl(null);
    if (imageInputRef.current) imageInputRef.current.value = '';
    setFormError(null);
    setFormKind('product');
  };

  const openNewInventory = () => {
    setEditingInventory(null);
    setInventoryForm({
      ...EMPTY_INVENTORY,
      productId: products[0]?.id ?? '',
    });
    setFormError(null);
    setFormKind('inventory');
  };

  const openEditInventory = (item: InventoryItem) => {
    setEditingInventory(item);
    setInventoryForm({
      productId: item.product.id,
      quantity: String(item.quantity),
      unitPrice: String(item.unitPrice),
      batchNumber: item.batchNumber,
      expiryDate: item.expiryDate,
    });
    setFormError(null);
    setFormKind('inventory');
  };

  const handleSaveProduct = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const imageUrl = selectedImageFile
        ? uploadedImageUrl ??
          (await uploadImage(session.accessToken, selectedImageFile))
        : productForm.imageUrl;
      if (selectedImageFile && !uploadedImageUrl) {
        setUploadedImageUrl(imageUrl);
      }
      const payload = { ...productForm, imageUrl };
      const saved = editingProduct
        ? await updateProduct(session.accessToken, editingProduct.id, payload)
        : await createProduct(session.accessToken, payload);
      setProducts((current) =>
        editingProduct
          ? current.map((product) => (product.id === saved.id ? saved : product))
          : [...current, saved],
      );
      if (editingProduct) {
        onInventoryChanged(
          inventoryItems.map((item) =>
            item.product.id === saved.id ? { ...item, product: saved } : item,
          ),
        );
      }
      setFormKind(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleImageSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    const validExtension = ['.jpg', '.jpeg', '.png'].includes(extension);
    if (!SUPPORTED_IMAGE_TYPES.has(file.type) || !validExtension) {
      setSelectedImageFile(null);
      setImagePreview(productForm.imageUrl);
      setUploadedImageUrl(null);
      setFormError('Choose a valid JPEG or PNG image.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setSelectedImageFile(null);
      setImagePreview(productForm.imageUrl);
      setUploadedImageUrl(null);
      setFormError('Image files must be 5 MB or smaller.');
      event.target.value = '';
      return;
    }
    setFormError(null);
    setUploadedImageUrl(null);
    setSelectedImageFile(file);
  };

  const handleRemoveImage = () => {
    setSelectedImageFile(null);
    setUploadedImageUrl(null);
    setImagePreview(null);
    setProductForm({ ...productForm, imageUrl: null });
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const handleSaveInventory = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const quantity = Number(inventoryForm.quantity);
    const unitPrice = Number(inventoryForm.unitPrice);
    if (
      inventoryForm.quantity.trim() === '' ||
      !Number.isFinite(quantity) ||
      quantity < 0
    ) {
      setFormError('Enter a valid non-negative quantity.');
      return;
    }
    if (
      inventoryForm.unitPrice.trim() === '' ||
      !Number.isFinite(unitPrice) ||
      unitPrice < 0
    ) {
      setFormError('Enter a valid non-negative unit price.');
      return;
    }
    setSaving(true);
    try {
      const payload: InventoryPayload = {
        ...inventoryForm,
        quantity,
        unitPrice,
      };
      const saved = editingInventory
        ? await updateInventoryItem(
            session.accessToken,
            editingInventory.id,
            payload,
          )
        : await createInventoryItem(session.accessToken, payload);
      const updatedInventory = editingInventory
        ? inventoryItems.map((item) => (item.id === saved.id ? saved : item))
        : [...inventoryItems, saved];
      onInventoryChanged(updatedInventory);
      setFormKind(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save inventory batch.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteInventory = async (item: InventoryItem) => {
    if (!window.confirm(`Delete batch ${item.batchNumber}?`)) return;
    setBusyInventoryId(item.id);
    setError(null);
    try {
      await deleteInventoryItem(session.accessToken, item.id);
      onInventoryChanged(inventoryItems.filter((current) => current.id !== item.id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete inventory batch.',
      );
    } finally {
      setBusyInventoryId(null);
    }
  };

  return (
    <section className="flex flex-col gap-6">
      {error && (
        <div
          role="alert"
          className="rounded-md p-4 bg-error-container text-on-error-container text-[14px] border border-error/20"
        >
          {error}
        </div>
      )}

      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-[20px] leading-[26px] font-semibold text-on-surface">
              Products
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              Manage the catalog items owned by your business.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewProduct}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-dark font-label text-[13px] font-medium"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Product
          </button>
        </div>
        <div className="bg-surface border border-outline-variant rounded-md overflow-hidden">
          {loading ? (
            <div className="p-6 text-[14px] text-on-surface-variant">
              Loading products...
            </div>
          ) : products.length === 0 ? (
            <div className="p-8 text-center">
              <Package className="w-8 h-8 text-outline mx-auto mb-2" aria-hidden="true" />
              <p className="font-medium text-on-surface">No products yet</p>
              <p className="text-[13px] text-on-surface-variant mt-1">
                Add a product before recording its inventory.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant bg-surface-container-low text-[12px] font-medium text-on-surface-variant">
                    <th className="py-3 px-4">Image</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">SKU (Stock Keeping Unit)</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Unit</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant text-[14px]">
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td className="py-3 px-4">
                        <div className="w-12 h-12 rounded overflow-hidden border border-outline-variant bg-surface-container">
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package
                              className="w-full h-full p-3 text-primary/70"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-on-surface">
                        {product.name}
                      </td>
                      <td className="py-3 px-4 font-mono text-[12px]">
                        <span
                          title="SKU (Stock Keeping Unit)"
                          aria-label={`SKU (Stock Keeping Unit): ${product.sku}`}
                        >
                          {product.sku}
                        </span>
                      </td>
                      <td className="py-3 px-4">{product.category}</td>
                      <td className="py-3 px-4">{product.unit}</td>
                      <td className="py-3 px-4 max-w-[240px] truncate">
                        {product.description || '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openEditProduct(product)}
                          aria-label={`Edit ${product.name}`}
                          className="p-2 rounded border border-outline-variant text-on-surface-variant hover:bg-surface-container"
                        >
                          <Edit3 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-[20px] leading-[26px] font-semibold text-on-surface">
              Inventory & Batches
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              Stock is linked to an existing product and tracked by batch.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewInventory}
            disabled={products.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-dark disabled:opacity-50 font-label text-[13px] font-medium"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Inventory
          </button>
        </div>
        <div className="bg-surface border border-outline-variant rounded-md overflow-hidden">
          {loading ? (
            <div className="p-6 text-[14px] text-on-surface-variant">
              Loading inventory...
            </div>
          ) : inventoryItems.length === 0 ? (
            <div className="p-8 text-center text-[14px] text-on-surface-variant">
              No inventory batches recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant bg-surface-container-low text-[12px] font-medium text-on-surface-variant">
                    <th className="py-3 px-4">Product & SKU (Stock Keeping Unit)</th>
                    <th className="py-3 px-4">Batch</th>
                    <th className="py-3 px-4 text-right">Quantity</th>
                    <th className="py-3 px-4 text-right">Unit Price</th>
                    <th className="py-3 px-4">Expiry</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant text-[14px]">
                  {inventoryItems.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 px-4">
                        <p className="font-medium text-on-surface">
                          {item.product.name}
                        </p>
                        <p className="font-mono text-[12px] text-on-surface-variant">
                          <span
                            title="SKU (Stock Keeping Unit)"
                            aria-label={`SKU (Stock Keeping Unit): ${item.product.sku}`}
                          >
                            {item.product.sku}
                          </span>{' '}
                          · {item.product.unit}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono text-[12px]">
                        {item.batchNumber}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {formatCurrency(item.unitPrice)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {item.expiryDate ?? '—'}
                      </td>
                      <td className="py-3 px-4">
                        <InventoryStatusIndicator status={item.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditInventory(item)}
                          aria-label={`Edit batch ${item.batchNumber}`}
                          className="p-2 rounded border border-outline-variant text-on-surface-variant hover:bg-surface-container mr-1"
                        >
                          <Edit3 className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={busyInventoryId === item.id}
                          onClick={() => handleDeleteInventory(item)}
                          aria-label={`Delete batch ${item.batchNumber}`}
                          className="p-2 rounded border border-outline-variant text-on-surface-variant hover:text-error disabled:opacity-50"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {formKind && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-form-title"
        >
          <div className="bg-surface border border-outline-variant rounded-md w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 shadow-lg flex flex-col gap-5">
            <div className="flex items-center justify-between gap-4 border-b border-outline-variant pb-4">
              <h2
                id="catalog-form-title"
                className="font-title text-[18px] font-semibold text-on-surface"
              >
                {formKind === 'product'
                  ? editingProduct
                    ? 'Edit Product'
                    : 'Add Product'
                  : editingInventory
                    ? 'Edit Inventory Batch'
                    : 'Add Inventory Batch'}
              </h2>
              <button
                type="button"
                onClick={() => setFormKind(null)}
                aria-label="Close form"
                className="p-1.5 rounded text-on-surface-variant hover:bg-surface-container"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {formKind === 'product' ? (
              <form onSubmit={handleSaveProduct} className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-on-surface">Name</span>
                    <input
                      required
                      maxLength={255}
                      value={productForm.name}
                      onChange={(event) =>
                        setProductForm({ ...productForm, name: event.target.value })
                      }
                      className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px]"
                    />
                  </label>
                  {editingProduct && (
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[12px] font-medium text-on-surface">
                        Generated SKU (Stock Keeping Unit)
                      </span>
                      <input
                        readOnly
                        value={editingProduct.sku}
                        title="SKU (Stock Keeping Unit)"
                        aria-label={`SKU (Stock Keeping Unit): ${editingProduct.sku}`}
                        className="w-full px-3.5 py-2 rounded bg-surface-container border border-outline-variant text-[14px] font-mono text-on-surface-variant"
                      />
                    </label>
                  )}
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-on-surface">Category</span>
                    <input
                      required
                      maxLength={100}
                      value={productForm.category}
                      onChange={(event) =>
                        setProductForm({ ...productForm, category: event.target.value })
                      }
                      className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px]"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-on-surface">Unit</span>
                    <input
                      required
                      maxLength={30}
                      value={productForm.unit}
                      onChange={(event) =>
                        setProductForm({ ...productForm, unit: event.target.value })
                      }
                      placeholder="kg, case, bottle..."
                      className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px]"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 sm:col-span-2">
                    <span className="text-[12px] font-medium text-on-surface">
                      Description
                    </span>
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={productForm.description}
                      onChange={(event) =>
                        setProductForm({
                          ...productForm,
                          description: event.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px]"
                    />
                  </label>
                  <div className="flex flex-col gap-2 sm:col-span-2">
                    <span className="text-[12px] font-medium text-on-surface">
                      Product Image
                    </span>
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                      onChange={handleImageSelection}
                      className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px] file:mr-3 file:px-3 file:py-1 file:rounded file:border-0 file:bg-surface-container file:text-on-surface"
                    />
                    <p className="text-[12px] text-on-surface-variant">
                      JPEG or PNG, up to 5 MB.
                    </p>
                    {imagePreview && (
                      <div className="flex items-start gap-3">
                        <img
                          src={imagePreview}
                          alt="Product image preview"
                          className="w-28 h-28 rounded border border-outline-variant object-cover"
                        />
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          className="px-3 py-1.5 rounded border border-outline-variant text-error hover:bg-error-container text-[13px] font-medium"
                        >
                          Remove image
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                {formError && (
                  <div role="alert" className="rounded p-3 bg-error-container text-on-error-container text-[13px]">
                    {formError}
                  </div>
                )}
                <div className="flex justify-end gap-3 pt-2 border-t border-outline-variant">
                  <button
                    type="button"
                    onClick={() => setFormKind(null)}
                    className="px-4 py-2 rounded border border-outline-variant text-[14px] font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded bg-primary text-on-primary hover:bg-primary-dark disabled:opacity-60 text-[14px] font-medium"
                  >
                    {saving ? 'Saving...' : 'Save Product'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSaveInventory} className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5 sm:col-span-2">
                    <span className="text-[12px] font-medium text-on-surface">Product</span>
                    <select
                      required
                      value={inventoryForm.productId}
                      onChange={(event) =>
                        setInventoryForm({
                          ...inventoryForm,
                          productId: event.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px]"
                    >
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name} (SKU (Stock Keeping Unit): {product.sku})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-on-surface">
                      Quantity
                    </span>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.001"
                      value={inventoryForm.quantity}
                      onChange={(event) =>
                        setInventoryForm({
                          ...inventoryForm,
                          quantity: event.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px] tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-on-surface">
                      Unit Price
                    </span>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      value={inventoryForm.unitPrice}
                      onChange={(event) =>
                        setInventoryForm({
                          ...inventoryForm,
                          unitPrice: event.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px] tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 sm:col-span-2">
                    <span className="text-[12px] font-medium text-on-surface">
                      Batch Number
                    </span>
                    <input
                      required
                      maxLength={100}
                      value={inventoryForm.batchNumber}
                      onChange={(event) =>
                        setInventoryForm({
                          ...inventoryForm,
                          batchNumber: event.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px] font-mono"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 sm:col-span-2">
                    <span className="text-[12px] font-medium text-on-surface">
                      Expiry Date (optional)
                    </span>
                    <input
                      type="date"
                      value={inventoryForm.expiryDate ?? ''}
                      onChange={(event) =>
                        setInventoryForm({
                          ...inventoryForm,
                          expiryDate: event.target.value || null,
                        })
                      }
                      className="w-full px-3.5 py-2 rounded bg-surface border border-outline-variant text-[14px]"
                    />
                  </label>
                </div>
                {formError && (
                  <div role="alert" className="rounded p-3 bg-error-container text-on-error-container text-[13px]">
                    {formError}
                  </div>
                )}
                <div className="flex justify-end gap-3 pt-2 border-t border-outline-variant">
                  <button
                    type="button"
                    onClick={() => setFormKind(null)}
                    className="px-4 py-2 rounded border border-outline-variant text-[14px] font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || products.length === 0}
                    className="px-5 py-2 rounded bg-primary text-on-primary hover:bg-primary-dark disabled:opacity-60 text-[14px] font-medium"
                  >
                    {saving ? 'Saving...' : 'Save Batch'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
