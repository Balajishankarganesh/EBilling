import React, { useState, useRef } from 'react';
import { BusinessSettings } from '../types/business';
import { saveSettings, exportBackupData, restoreBackupData } from '../db/index';
import {
  Save,
  Download,
  Upload,
  CheckCircle,
  Store,
  FileSpreadsheet,
  ShieldAlert
} from 'lucide-react';

interface SettingsScreenProps {
  businessSettings: BusinessSettings;
  onRefreshSettings: () => Promise<void>;
  onRefreshProducts: () => Promise<void>;
  onRefreshInvoiceNumber: () => Promise<void>;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  businessSettings,
  onRefreshSettings,
  onRefreshProducts,
  onRefreshInvoiceNumber
}) => {
  const [formData, setFormData] = useState<BusinessSettings>({ ...businessSettings });
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const showStatus = (msg: string) => {
    setSaveStatus(msg);
    setTimeout(() => setSaveStatus(null), 3500);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    let val: any = value;
    if (type === 'number') {
      val = parseFloat(value) || 0;
    }
    setFormData(prev => ({ ...prev, [name]: val }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 1024 * 1024 * 2) {
        alert('Logo file size should be under 2MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setFormData(prev => ({ ...prev, logoUrl: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.shopName.trim()) {
      alert('Shop Name is required.');
      return;
    }
    await saveSettings(formData);
    await onRefreshSettings();
    await onRefreshInvoiceNumber();
    showStatus('Settings saved successfully!');
  };

  // Full Backup Export
  const handleExportBackup = async () => {
    try {
      const backup = await exportBackupData();
      const jsonStr = JSON.stringify(backup, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CrackerBill_Backup_${formData.shopName.replace(/\s+/g, '_')}_${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showStatus('Full backup exported successfully.');
    } catch (err: any) {
      alert('Failed to export backup: ' + err.message);
    }
  };

  // Full Backup Restore
  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!window.confirm('Restoring will replace all current business settings, products, and invoice number counter. Proceed?')) {
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const json = JSON.parse(reader.result as string);
          await restoreBackupData(json);
          await onRefreshSettings();
          await onRefreshProducts();
          await onRefreshInvoiceNumber();
          setFormData(json.settings);
          showStatus('Backup restored successfully!');
        } catch (err: any) {
          alert('Failed to restore backup: ' + err.message);
        }
      };
      reader.readAsText(file);
    }
    if (backupInputRef.current) backupInputRef.current.value = '';
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-4 py-4 pb-20">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Application Settings</h2>
          <p className="text-xs sm:text-sm text-gray-500">Configure business info, billing defaults, and local data backups</p>
        </div>
      </div>

      {saveStatus && (
        <div className="mb-4 p-3 bg-green-50 text-green-800 text-xs sm:text-sm font-semibold rounded-xl border border-green-200 flex items-center">
          <CheckCircle className="w-4 h-4 mr-2 text-green-600" />
          <span>{saveStatus}</span>
        </div>
      )}

      {/* Warning Notice about Local Device Storage */}
      <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-start space-x-3 text-xs text-amber-900">
        <ShieldAlert className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold">Offline Single-Device Installation</p>
          <p>
            All products, rates, and invoice counters are saved strictly in your device's IndexedDB storage.
            Clearing your browser cache or site data may reset this information.
            Please download regular JSON backups using the backup feature below!
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {/* Business Information Section */}
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 pb-2 border-b border-gray-100">
            <Store className="w-4 h-4 text-orange-600" />
            <h3 className="font-bold text-sm text-gray-800">Business &amp; Shop Details</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold text-gray-700 block mb-1">Shop Name *</label>
              <input
                type="text"
                name="shopName"
                value={formData.shopName}
                onChange={handleChange}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-xl font-bold text-sm focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">Owner Name</label>
              <input
                type="text"
                name="ownerName"
                value={formData.ownerName || ''}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">Address Line 1</label>
              <input
                type="text"
                name="addressLine1"
                value={formData.addressLine1}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">Address Line 2</label>
              <input
                type="text"
                name="addressLine2"
                value={formData.addressLine2 || ''}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">City</label>
              <input
                type="text"
                name="city"
                value={formData.city}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">PIN Code</label>
              <input
                type="text"
                name="pincode"
                value={formData.pincode}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">GSTIN</label>
              <input
                type="text"
                name="gstin"
                value={formData.gstin || ''}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">Mobile Number *</label>
              <input
                type="text"
                name="mobile"
                value={formData.mobile}
                onChange={handleChange}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">Phone Number (Landline)</label>
              <input
                type="text"
                name="phone"
                value={formData.phone || ''}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">Email Address</label>
              <input
                type="email"
                name="email"
                value={formData.email || ''}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">UPI ID (for Payment QR Code)</label>
              <input
                type="text"
                name="upiId"
                value={formData.upiId || ''}
                onChange={handleChange}
                placeholder="e.g. 9159017999@okbizaxis or mobile@upi"
                className="w-full px-3 py-2 border border-gray-300 rounded-xl font-bold text-orange-700 focus:border-orange-500"
              />
              <span className="text-[10px] text-gray-400">Used to generate dynamic payment QR code on invoice below HSNCODE</span>
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">Shop Logo</label>
              <div className="flex items-center space-x-2">
                {formData.logoUrl && (
                  <img src={formData.logoUrl} alt="Logo" className="w-8 h-8 rounded object-contain border" />
                )}
                <label className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold cursor-pointer border border-gray-300">
                  <span>Upload Logo</span>
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
                {formData.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setFormData(p => ({ ...p, logoUrl: '' }))}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Invoice & Calculation Defaults */}
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 pb-2 border-b border-gray-100">
            <FileSpreadsheet className="w-4 h-4 text-orange-600" />
            <h3 className="font-bold text-sm text-gray-800">Invoice &amp; Billing Defaults</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                Default Billing Mode
              </label>
              <select
                name="defaultBillingMode"
                value={formData.defaultBillingMode || 'wholesale'}
                onChange={e => setFormData(p => ({ ...p, defaultBillingMode: e.target.value as 'wholesale' | 'retail' }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl font-bold text-xs focus:border-orange-500 bg-white"
              >
                <option value="wholesale">🏢 Wholesale Mode</option>
                <option value="retail">🛍️ Retail Mode</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                Default Retail Markup %
              </label>
              <input
                type="number"
                step="1"
                name="defaultRetailMarkupPercent"
                value={formData.defaultRetailMarkupPercent ?? 30}
                onChange={handleChange}
                placeholder="30"
                className="w-full px-3 py-2 border border-gray-300 rounded-xl font-bold focus:border-orange-500"
              />
              <span className="text-[10px] text-gray-400">Auto-markup over wholesale (default 30%)</span>
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                Next Invoice Number *
              </label>
              <input
                type="number"
                name="nextInvoiceNumber"
                value={formData.nextInvoiceNumber}
                onChange={handleChange}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-xl font-bold text-sm text-orange-700 focus:border-orange-500"
              />
              <span className="text-[10px] text-gray-400">Default starting number: 1</span>
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                Default Packing % *
              </label>
              <input
                type="number"
                step="0.1"
                name="defaultPackingPercent"
                value={formData.defaultPackingPercent}
                onChange={handleChange}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-xl font-bold focus:border-orange-500"
              />
              <span className="text-[10px] text-gray-400">Default Sivakasi packing: 3%</span>
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                HSN Code
              </label>
              <input
                type="text"
                name="hsnCode"
                value={formData.hsnCode}
                onChange={handleChange}
                placeholder="3604"
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">SGST %</label>
              <input
                type="number"
                step="0.01"
                name="sgstPercent"
                value={formData.sgstPercent}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">CGST %</label>
              <input
                type="number"
                step="0.01"
                name="cgstPercent"
                value={formData.cgstPercent}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">IGST %</label>
              <input
                type="number"
                step="0.01"
                name="igstPercent"
                value={formData.igstPercent}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>
          </div>

          <div className="space-y-2 text-xs pt-1">
            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                Tax Note / Exemption Notice
              </label>
              <input
                type="text"
                name="taxExemptionNote"
                value={formData.taxExemptionNote}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                Terms and Conditions
              </label>
              <textarea
                name="termsAndConditions"
                rows={2}
                value={formData.termsAndConditions}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                Signature Label
              </label>
              <input
                type="text"
                name="signatureText"
                value={formData.signatureText}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:border-orange-500"
              />
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div>
          <button
            type="submit"
            className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm rounded-xl shadow-md flex items-center justify-center transition"
          >
            <Save className="w-4 h-4 mr-2" />
            <span>Save Settings</span>
          </button>
        </div>
      </form>

      {/* Backup and Data Management */}
      <div className="mt-6 bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-3">
        <h3 className="font-bold text-sm text-gray-800 pb-2 border-b border-gray-100">
          Data Backup &amp; Recovery
        </h3>
        <p className="text-xs text-gray-500">
          Backup your entire shop setup, next invoice number, and custom product catalog into a single portable JSON file.
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onClick={handleExportBackup}
            className="flex items-center px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
          >
            <Download className="w-4 h-4 mr-1.5" />
            <span>Export Full Backup (JSON)</span>
          </button>

          <label className="flex items-center px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-bold border border-gray-300 cursor-pointer transition">
            <Upload className="w-4 h-4 mr-1.5 text-gray-600" />
            <span>Restore Backup</span>
            <input
              type="file"
              ref={backupInputRef}
              accept=".json,application/json"
              onChange={handleRestoreBackup}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={async () => {
              if (window.confirm('Reload product catalogue with all 151 items from the Selvi Wholesale 2026 Price List?')) {
                const { resetProductsToDemo } = await import('../db/index');
                await resetProductsToDemo();
                await onRefreshProducts();
                showStatus('151 Products Wholesale catalogue reloaded successfully!');
              }
            }}
            className="flex items-center px-4 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
          >
            <span>🔄 Reload 151 Wholesale Catalogue</span>
          </button>
        </div>
      </div>
    </div>
  );
};
