import React, { useState, useMemo, useRef } from 'react';
import { Product } from '../types/product';
import {
  saveProduct,
  deleteProduct,
  bulkUpsertProducts
} from '../db/index';
import { exportProductsToCSV, parseCSVToProducts, downloadCSV } from '../utils/csv';
import {
  Search,
  Plus,
  Trash2,
  Edit2,
  Download,
  Upload,
  Check,
  X
} from 'lucide-react';

interface ProductsScreenProps {
  products: Product[];
  onRefreshProducts: () => Promise<void>;
}

export const ProductsScreen: React.FC<ProductsScreenProps> = ({
  products,
  onRefreshProducts
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Modal State for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<Product>>({
    displayId: '',
    name: '',
    category: 'ONE SOUND CRACKERS',
    rate: 0,
    unit: 'Box',
    caseQty: '',
    isDiscountable: true
  });

  const [notification, setNotification] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  // Distinct categories
  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach(p => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set).sort();
  }, [products]);

  // Filtered products (instant search by ID or name)
  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return products.filter(p => {
      const matchCat = selectedCategory === 'ALL' || p.category === selectedCategory;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.displayId.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, selectedCategory]);

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setFormData({
      displayId: String(products.length + 1),
      name: '',
      category: categories[0] || 'GENERAL',
      rate: null,
      wholesaleRate: null,
      retailRate: null,
      unit: '1 Box',
      caseQty: '',
      isDiscountable: true
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (p: Product) => {
    setEditingProduct(p);
    setFormData({
      displayId: p.displayId,
      name: p.name,
      category: p.category,
      rate: p.rate,
      wholesaleRate: p.wholesaleRate ?? p.rate,
      retailRate: p.retailRate ?? (p.wholesaleRate ? Math.round(p.wholesaleRate * 1.30) : (p.rate ? Math.round(p.rate * 1.30) : null)),
      unit: p.unit,
      caseQty: p.caseQty || '',
      isDiscountable: p.isDiscountable
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (p: Product) => {
    if (window.confirm(`Are you sure you want to delete "${p.name}"?`)) {
      await deleteProduct(p.id);
      await onRefreshProducts();
      showNotification(`Deleted "${p.name}"`);
    }
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim()) {
      alert('Product Name is required.');
      return;
    }

    const wRateVal = formData.wholesaleRate !== null && formData.wholesaleRate !== undefined && !isNaN(Number(formData.wholesaleRate))
      ? Number(formData.wholesaleRate)
      : (formData.rate !== null && formData.rate !== undefined && !isNaN(Number(formData.rate)) ? Number(formData.rate) : null);

    const rRateVal = formData.retailRate !== null && formData.retailRate !== undefined && !isNaN(Number(formData.retailRate))
      ? Number(formData.retailRate)
      : (wRateVal ? Math.round(wRateVal * 1.30) : null);

    const productToSave: Product = {
      id: editingProduct ? editingProduct.id : `prod_${Date.now()}`,
      displayId: formData.displayId?.trim() || String(products.length + 1),
      name: formData.name.trim(),
      category: formData.category?.trim() || 'GENERAL',
      rate: wRateVal,
      wholesaleRate: wRateVal,
      retailRate: rRateVal,
      unit: formData.unit?.trim() || '1 Box',
      caseQty: formData.caseQty?.trim() || '',
      isDiscountable: formData.isDiscountable ?? true
    };

    await saveProduct(productToSave);
    await onRefreshProducts();
    setIsModalOpen(false);
    showNotification(editingProduct ? 'Product updated successfully.' : 'Product added successfully.');
  };

  // CSV Export
  const handleExportCSV = () => {
    const csv = exportProductsToCSV(products);
    downloadCSV(`Crackers_Catalogue_${Date.now()}.csv`, csv);
    showNotification('Catalogue exported as CSV.');
  };

  // CSV Import
  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const text = reader.result as string;
          const imported = parseCSVToProducts(text);
          if (imported.length === 0) {
            alert('No valid products found in CSV.');
            return;
          }
          await bulkUpsertProducts(imported);
          await onRefreshProducts();
          showNotification(`Imported ${imported.length} products from CSV.`);
        } catch (err: any) {
          alert('Error parsing CSV: ' + err.message);
        }
      };
      reader.readAsText(file);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-4 py-4 pb-20">
      {/* Top Banner / Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Product Catalogue</h2>
          <p className="text-xs sm:text-sm text-gray-500">
            Total {products.length} products | Filtered {filteredProducts.length}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenAdd}
            className="flex items-center px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-xl shadow-sm transition"
          >
            <Plus className="w-4 h-4 mr-1" />
            <span>Add Product</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center px-2.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium rounded-xl border border-gray-300 transition"
            title="Export CSV"
          >
            <Download className="w-3.5 h-3.5 mr-1 text-gray-600" />
            <span>Export CSV</span>
          </button>

          <label className="flex items-center px-2.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium rounded-xl border border-gray-300 cursor-pointer transition">
            <Upload className="w-3.5 h-3.5 mr-1 text-gray-600" />
            <span>Import CSV</span>
            <input
              type="file"
              ref={fileInputRef}
              accept=".csv,text/csv"
              onChange={handleImportCSV}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {notification && (
        <div className="mb-3 p-2.5 bg-green-50 text-green-800 text-xs font-medium rounded-xl border border-green-200 flex items-center">
          <Check className="w-4 h-4 mr-1.5 text-green-600" />
          <span>{notification}</span>
        </div>
      )}

      {/* Search & Category Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-4">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by ID, name, or keyword..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-gray-300 rounded-xl shadow-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
          />
        </div>

        <div>
          <select
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="w-full py-2 px-3 text-sm bg-white border border-gray-300 rounded-xl shadow-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500 font-medium"
          >
            <option value="ALL">All Categories ({categories.length})</option>
            {categories.map(c => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Products Display (Mobile Cards + Desktop Table) */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="py-12 text-center text-gray-400 text-xs sm:text-sm">
            No products matching your search.
          </div>
        ) : (
          <>
            {/* Mobile View (< 640px): Touch-Friendly Product Cards */}
            <div className="sm:hidden divide-y divide-gray-100">
              {filteredProducts.map(p => (
                <div key={p.id} className="p-3 bg-white space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-2 min-w-0 pr-2">
                      <span className="bg-orange-100 text-orange-800 text-[11px] font-black px-2 py-0.5 rounded-lg flex-shrink-0">
                        #{p.displayId}
                      </span>
                      <div className="truncate">
                        <div className="font-bold text-xs text-gray-900 truncate">{p.name}</div>
                        <div className="text-[10px] text-gray-400">{p.category} {p.caseQty ? `• Case: ${p.caseQty}` : ''}</div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(p)}
                        className="p-2 text-gray-600 hover:text-orange-600 active:bg-orange-50 rounded-lg transition"
                        title="Edit"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="p-2 text-gray-400 hover:text-red-600 active:bg-red-50 rounded-lg transition"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-xs text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded">
                        W: {p.wholesaleRate !== null && p.wholesaleRate !== undefined ? `₹${p.wholesaleRate.toFixed(2)}` : (p.rate ? `₹${p.rate.toFixed(2)}` : 'Market')}
                      </span>
                      <span className="font-bold text-xs text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                        R: {p.retailRate !== null && p.retailRate !== undefined ? `₹${p.retailRate.toFixed(2)}` : (p.wholesaleRate ? `₹${Math.round(p.wholesaleRate * 1.30).toFixed(2)}` : '-')}
                      </span>
                      <span className="text-gray-500 text-[11px]">/ {p.unit}</span>
                    </div>

                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                        p.isDiscountable
                          ? 'bg-blue-50 text-blue-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {p.isDiscountable ? 'Discount' : 'Net-Rate'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop View (>= 640px): Standard Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-xs sm:text-sm">
                <thead className="bg-gray-50 text-gray-600 uppercase font-semibold">
                  <tr>
                    <th className="py-2.5 px-3 text-center w-12">ID</th>
                    <th className="py-2.5 px-3 text-left">Product Name</th>
                    <th className="py-2.5 px-3 text-left">Category</th>
                    <th className="py-2.5 px-3 text-right w-24">Wholesale (₹)</th>
                    <th className="py-2.5 px-3 text-right w-24">Retail (₹)</th>
                    <th className="py-2.5 px-3 text-center w-20">Unit</th>
                    <th className="py-2.5 px-3 text-center w-20">Discount</th>
                    <th className="py-2.5 px-3 text-center w-20">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredProducts.map(p => (
                    <tr key={p.id} className="hover:bg-orange-50/50 transition">
                      <td className="py-2.5 px-3 text-center font-bold text-gray-800">
                        {p.displayId}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-gray-900">
                        {p.name}
                      </td>
                      <td className="py-2.5 px-3 text-gray-500 text-xs">
                        {p.category}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-orange-700">
                        {p.wholesaleRate !== null && p.wholesaleRate !== undefined ? `₹${p.wholesaleRate.toFixed(2)}` : (
                          p.rate ? `₹${p.rate.toFixed(2)}` : <span className="text-gray-400 italic font-normal text-xs">-</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-emerald-700">
                        {p.retailRate !== null && p.retailRate !== undefined ? `₹${p.retailRate.toFixed(2)}` : (
                          p.wholesaleRate ? `₹${Math.round(p.wholesaleRate * 1.30).toFixed(2)}` : <span className="text-gray-400 italic font-normal text-xs">-</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center text-gray-600 text-xs">
                        {p.unit}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                            p.isDiscountable
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {p.isDiscountable ? 'Discount' : 'Net-Rate'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(p)}
                            className="p-1.5 text-gray-500 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="font-bold text-base text-gray-900">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="mt-4 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Display ID *
                  </label>
                  <input
                    type="text"
                    value={formData.displayId}
                    onChange={e => setFormData(p => ({ ...p, displayId: e.target.value }))}
                    placeholder="e.g. 1"
                    required
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xl focus:border-orange-500"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Category *
                  </label>
                  <input
                    type="text"
                    value={formData.category}
                    onChange={e => setFormData(p => ({ ...p, category: e.target.value }))}
                    placeholder="e.g. ONE SOUND CRACKERS"
                    required
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xl focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. 4 inch Lakshmi"
                  required
                  className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xl focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    🏢 Wholesale Rate (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.wholesaleRate !== null && formData.wholesaleRate !== undefined ? formData.wholesaleRate : (formData.rate ?? '')}
                    onChange={e => {
                      const val = e.target.value === '' ? null : parseFloat(e.target.value);
                      setFormData(p => ({
                        ...p,
                        wholesaleRate: val,
                        rate: val,
                        retailRate: p.retailRate ? p.retailRate : (val ? Math.round(val * 1.30) : null)
                      }));
                    }}
                    placeholder="Wholesale price"
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xl focus:border-orange-500 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    🛍️ Retail Rate (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.retailRate !== null && formData.retailRate !== undefined ? formData.retailRate : ''}
                    onChange={e => {
                      const val = e.target.value === '' ? null : parseFloat(e.target.value);
                      setFormData(p => ({ ...p, retailRate: val }));
                    }}
                    placeholder="Retail price"
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xl focus:border-emerald-500 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Billing Unit *
                  </label>
                  <input
                    type="text"
                    value={formData.unit}
                    onChange={e => setFormData(p => ({ ...p, unit: e.target.value }))}
                    placeholder="e.g. 1 Box, 1 Pkt"
                    required
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xl focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Case Qty (Ref only)
                  </label>
                  <input
                    type="text"
                    value={formData.caseQty}
                    onChange={e => setFormData(p => ({ ...p, caseQty: e.target.value }))}
                    placeholder="e.g. 300 Box"
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xl focus:border-orange-500"
                  />
                </div>

                <div className="flex flex-col justify-end">
                  <label className="flex items-center space-x-2 text-xs font-semibold text-gray-700 cursor-pointer pt-2">
                    <input
                      type="checkbox"
                      checked={formData.isDiscountable}
                      onChange={e => setFormData(p => ({ ...p, isDiscountable: e.target.checked }))}
                      className="w-4 h-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500"
                    />
                    <span>Discount Eligible</span>
                  </label>
                  <span className="text-[10px] text-gray-400">Uncheck for Net-Rate (*)</span>
                </div>
              </div>

              <div className="pt-3 flex space-x-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-xl transition"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
