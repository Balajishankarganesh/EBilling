import React, { useEffect, useRef, useState } from 'react';
import { BusinessSettings } from '../types/business';
import { saveSettings, exportBackupData, restoreBackupData } from '../db/index';
import {
  Check,
  CheckCircle,
  Database,
  Download,
  FileText,
  Info,
  Landmark,
  Pencil,
  Receipt,
  RefreshCw,
  Save,
  Store,
  Upload
} from 'lucide-react';

interface SettingsScreenProps {
  businessSettings: BusinessSettings;
  onRefreshSettings: () => Promise<void>;
  onRefreshProducts: () => Promise<void>;
  onRefreshInvoiceNumber: () => Promise<void>;
}

type Section = 'business' | 'billing' | 'retail' | 'wholesale' | 'backup';

const SECTIONS: { key: Section; label: string; title: string; icon: typeof Store }[] = [
  { key: 'business', label: 'Business & Shop Info', title: 'Business & Shop Details', icon: Store },
  { key: 'billing', label: 'Invoice & Billing Defaults', title: 'Invoice & Billing Defaults', icon: FileText },
  { key: 'retail', label: 'Retail Bill Details', title: 'Retail Bill Details', icon: Receipt },
  { key: 'wholesale', label: 'Wholesale & Bank Details', title: 'Wholesale & Bank Details', icon: Landmark },
  { key: 'backup', label: 'Backup & Data Recovery', title: 'Backup & Data Recovery', icon: Database }
];

interface FieldSpec {
  name: Exclude<keyof BusinessSettings, 'upiQrEnabled' | 'logoUrl'>;
  label: string;
  type?: 'number' | 'textarea' | 'select' | 'email';
  hint?: string;
  placeholder?: string;
  required?: boolean;
  wide?: boolean;
  options?: { value: string; label: string }[];
}

const FIELDS: Record<Exclude<Section, 'backup'>, FieldSpec[]> = {
  business: [
    { name: 'shopName', label: 'Shop Name', required: true },
    { name: 'ownerName', label: 'Owner Name' },
    { name: 'addressLine1', label: 'Address Line 1' },
    { name: 'addressLine2', label: 'Address Line 2' },
    { name: 'city', label: 'City' },
    { name: 'pincode', label: 'PIN Code' },
    { name: 'gstin', label: 'GSTIN' },
    { name: 'mobile', label: 'Mobile Number', required: true },
    { name: 'phone', label: 'Phone Number (Landline)' },
    { name: 'email', label: 'Email Address', type: 'email' },
    { name: 'upiId', label: 'UPI ID (for Payment QR Code)', hint: 'Used for the QR code printed on bills', placeholder: 'e.g. mobile@upi' },
  ],
  billing: [
    {
      name: 'defaultBillingMode', label: 'Default Billing Mode', type: 'select',
      options: [{ value: 'wholesale', label: 'Wholesale Mode' }, { value: 'retail', label: 'Retail Mode' }]
    },
    { name: 'nextInvoiceNumber', label: 'Next Invoice Number', type: 'number', required: true, hint: 'Default starting number: 1' },
    { name: 'defaultPackingPercent', label: 'Default Packing %', type: 'number', required: true, hint: 'Default Sivakasi packing: 3%' },
    { name: 'hsnCode', label: 'HSN Code' },
    { name: 'igstPercent', label: 'IGST %', type: 'number' },
  ],
  retail: [
    { name: 'sgstPercent', label: 'Retail SGST %', type: 'number' },
    { name: 'cgstPercent', label: 'Retail CGST %', type: 'number' },
    { name: 'defaultRetailMarkupPercent', label: 'Default Retail Markup %', type: 'number', hint: 'Auto-markup over wholesale (default 30%)' },
    { name: 'signatureText', label: 'Signature Label' },
    { name: 'taxExemptionNote', label: 'Tax Note / Exemption Notice', wide: true },
    { name: 'termsAndConditions', label: 'Terms and Conditions', type: 'textarea', wide: true }
  ],
  wholesale: [
    { name: 'bankName', label: 'Bank Name', hint: 'If all three bank fields are blank, the default bank details are used' },
    { name: 'bankAccountNo', label: 'Account Number' },
    { name: 'bankIfsc', label: 'IFSC Code' },
    { name: 'wholesaleCgstPercent', label: 'Wholesale CGST %', type: 'number' },
    { name: 'wholesaleSgstPercent', label: 'Wholesale SGST %', type: 'number' },
    { name: 'interestNote', label: 'Interest Note', wide: true }
  ]
};

const inputClass = 'w-full px-3 py-1.5 border border-gray-300 rounded-lg text-base bg-white focus:border-orange-500';
const outlineButton = 'flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm font-semibold bg-white';

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  businessSettings,
  onRefreshSettings,
  onRefreshProducts,
  onRefreshInvoiceNumber
}) => {
  const [formData, setFormData] = useState<BusinessSettings>({ ...businessSettings });
  const [savedData, setSavedData] = useState<BusinessSettings>({ ...businessSettings });
  const [section, setSection] = useState<Section>('business');
  const [editing, setEditing] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [showSavedPopup, setShowSavedPopup] = useState(false);
  const [storageUsed, setStorageUsed] = useState<number | null>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const hasChanges = JSON.stringify(formData) !== JSON.stringify(savedData);

  useEffect(() => {
    navigator.storage?.estimate?.()
      .then(estimate => setStorageUsed(estimate.usage ?? null))
      .catch(() => setStorageUsed(null));
  }, [saveStatus, showSavedPopup]);

  const showStatus = (msg: string) => {
    setSaveStatus(msg);
    setTimeout(() => setSaveStatus(null), 3500);
  };

  const setField = (name: FieldSpec['name'], value: string, numeric: boolean) => {
    setFormData(prev => ({ ...prev, [name]: numeric ? parseFloat(value) || 0 : value }));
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
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    // Fields may be hidden or read-only, so required values are checked here
    const missing = !formData.shopName.trim()
      ? { label: 'Shop Name', section: 'business' as const }
      : !formData.mobile.trim()
        ? { label: 'Mobile Number', section: 'business' as const }
        : !formData.nextInvoiceNumber
          ? { label: 'Next Invoice Number', section: 'billing' as const }
          : null;
    if (missing) {
      setSection(missing.section);
      setEditing(true);
      alert(`${missing.label} is required.`);
      return;
    }
    try {
      await saveSettings(formData);
      await onRefreshSettings();
      await onRefreshInvoiceNumber();
      setSavedData(formData);
      setEditing(false);
      setShowSavedPopup(true);
    } catch (err: any) {
      alert('Failed to save settings: ' + err.message);
    }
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
        e.target.value = '';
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
          setSavedData(json.settings);
          setEditing(false);
          showStatus('Backup restored successfully!');
        } catch (err: any) {
          alert('Failed to restore backup: ' + err.message);
        }
      };
      reader.readAsText(file);
    }
    if (backupInputRef.current) backupInputRef.current.value = '';
  };

  const handleReloadCatalogue = async () => {
    if (window.confirm('Reload product catalogue with all 151 items from the Selvi Wholesale 2026 Price List?')) {
      const { resetProductsToDemo } = await import('../db/index');
      await resetProductsToDemo();
      await onRefreshProducts();
      showStatus('151 Products Wholesale catalogue reloaded successfully!');
    }
  };

  const renderField = (spec: FieldSpec) => {
    const { name, label, type, hint, required, wide, options } = spec;
    const value = formData[name] ?? '';
    const shown = options?.find(o => o.value === value)?.label ?? String(value);
    const id = `setting-${name}`;
    const common = {
      id,
      name,
      value: String(value),
      className: inputClass,
      placeholder: spec.placeholder
    };

    return (
      <div key={name} className={wide ? 'sm:col-span-2' : ''}>
        <label htmlFor={editing ? id : undefined} className="block text-sm text-gray-500 mb-0.5">
          {label}{required && ' *'}
        </label>
        {!editing ? (
          <div className="text-base text-gray-900 whitespace-pre-line break-words min-h-5" data-testid={id}>
            {shown || <span className="text-gray-400">—</span>}
          </div>
        ) : type === 'select' ? (
          <select {...common} onChange={e => setField(name, e.target.value, false)}>
            {options!.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ) : type === 'textarea' ? (
          <textarea {...common} rows={2} onChange={e => setField(name, e.target.value, false)} />
        ) : (
          <input
            {...common}
            type={type ?? 'text'}
            step={type === 'number' ? 'any' : undefined}
            onChange={e => setField(name, e.target.value, type === 'number')}
          />
        )}
        {hint && <p className="text-xs text-gray-400 mt-0.5">{hint}</p>}
      </div>
    );
  };

  const backupButtons = (
    <>
      <button type="button" onClick={handleExportBackup} className={`${outlineButton} border-blue-300 text-blue-700 hover:bg-blue-50`}>
        <Download className="w-5 h-5" /> Export Full Backup (JSON)
      </button>
      <button type="button" onClick={() => backupInputRef.current?.click()} className={`${outlineButton} border-gray-300 text-gray-800 hover:bg-gray-50`}>
        <Upload className="w-5 h-5" /> Restore Backup
      </button>
      <button type="button" onClick={handleReloadCatalogue} className={`${outlineButton} border-amber-300 text-amber-800 hover:bg-amber-50`}>
        <RefreshCw className="w-5 h-5" /> Reload 151 Wholesale Catalogue
      </button>
    </>
  );

  const current = SECTIONS.find(s => s.key === section)!;

  return (
    <div className="flex flex-col lg:flex-row lg:h-full">
      {/* Section list */}
      <aside className="lg:w-64 flex-shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-gray-200 flex lg:flex-col justify-between">
        <nav aria-label="Settings sections" className="grid grid-cols-2 w-full lg:flex lg:flex-col gap-1 p-2.5">
          {SECTIONS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              aria-current={section === key ? 'page' : undefined}
              onClick={() => setSection(key)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-left lg:whitespace-nowrap border-l-[3px] ${
                section === key
                  ? 'bg-orange-50 text-orange-700 border-orange-600'
                  : 'text-gray-700 border-transparent hover:bg-gray-50'
              }`}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              {label}
            </button>
          ))}
        </nav>
        {storageUsed !== null && (
          <div className="hidden lg:flex items-center gap-2 m-2.5 p-2.5 rounded-lg border border-gray-200 bg-gray-50">
            <Database className="w-5 h-5 text-gray-500 flex-shrink-0" />
            <div>
              <div className="text-sm font-semibold text-gray-800">Local Storage</div>
              <div className="text-xs text-gray-500">
                {storageUsed < 1024 * 1024
                  ? `${(storageUsed / 1024).toFixed(1)} KB`
                  : `${(storageUsed / 1024 / 1024).toFixed(1)} MB`} used by this app
              </div>
            </div>
          </div>
        )}
      </aside>

      <form onSubmit={handleSave} className="flex-1 min-w-0 flex flex-col lg:min-h-0">
        <div className="flex-1 lg:min-h-0 lg:overflow-y-auto px-3 sm:px-5 py-4 max-lg:pb-20 space-y-3">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Application Settings</h2>
            <p className="text-sm text-gray-500">Configure business info, billing defaults, taxes, and local data backups</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-900">
            <Info className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <div className="flex-1 min-w-52">
              <p className="font-semibold">Offline Single-Device Installation</p>
              <p>All data is saved only on this device, in this browser. Download regular JSON backups to prevent data loss.</p>
            </div>
            <button type="button" onClick={handleExportBackup} className={`${outlineButton} border-amber-300 text-amber-900 hover:bg-amber-100`}>
              <Download className="w-5 h-5" /> Download Backup Now
            </button>
          </div>

          <section className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                <current.icon className="w-6 h-6 text-orange-600" />
                {current.title}
              </h3>
              {section !== 'backup' && (
                <button
                  type="button"
                  aria-label={editing ? 'Finish editing' : 'Edit details'}
                  title={editing ? 'Finish editing (then press Save Settings)' : 'Edit details'}
                  aria-pressed={editing}
                  onClick={() => setEditing(value => !value)}
                  className={`p-2 rounded-lg border ${editing ? 'border-orange-300 bg-orange-50 text-orange-700' : 'border-gray-200 text-gray-700 hover:bg-gray-50'}`}
                >
                  {editing ? <Check className="w-5 h-5" /> : <Pencil className="w-5 h-5" />}
                </button>
              )}
            </div>

            {section === 'backup' ? (
              <div className="space-y-3">
                <p className="text-sm text-gray-500">
                  A backup holds your shop details, invoice number, products and saved bills in a single JSON file.
                  Restoring a backup replaces the current data.
                </p>
                <div className="flex flex-wrap gap-2">{backupButtons}</div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
                {FIELDS[section].map(renderField)}
                {section === 'business' && (
                  <div>
                    <span className="block text-sm text-gray-500 mb-1">Shop Logo</span>
                    <div className="flex items-center gap-3">
                      <img
                        src={formData.logoUrl || '/logo.png'}
                        alt="Shop logo"
                        className="w-16 h-16 object-contain rounded-lg border border-gray-200 bg-gray-50"
                      />
                      <div className="flex flex-col items-start gap-1">
                        <label className={`${outlineButton} border-gray-300 text-gray-800 hover:bg-gray-50 cursor-pointer`}>
                          <Upload className="w-5 h-5" /> Change Logo
                          <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                        </label>
                        {formData.logoUrl && (
                          <button type="button" onClick={() => setFormData(p => ({ ...p, logoUrl: '' }))} className="text-sm text-gray-500 hover:text-red-600 px-1">
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Always-visible actions */}
        <div className="flex-shrink-0 max-lg:fixed max-lg:bottom-14 max-lg:inset-x-0 z-20 bg-white border-t border-gray-200 px-3 sm:px-5 py-2.5 flex flex-wrap items-center gap-2">
          <div className="hidden lg:flex flex-wrap items-center gap-2">{backupButtons}</div>
          <div className="ml-auto flex items-center gap-3">
            {saveStatus ? (
              <span role="status" className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                <CheckCircle className="w-5 h-5" /> {saveStatus}
              </span>
            ) : hasChanges ? (
              <span className="text-sm font-semibold text-amber-700">Unsaved changes</span>
            ) : null}
            <button type="submit" className="flex items-center gap-1.5 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-sm font-semibold">
              <Save className="w-5 h-5" /> Save Settings
            </button>
          </div>
        </div>
      </form>

      <input type="file" ref={backupInputRef} accept=".json,application/json" onChange={handleRestoreBackup} className="hidden" />

      {showSavedPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div
            role="alertdialog"
            aria-labelledby="settings-saved-title"
            className="w-full max-w-xs bg-white rounded-2xl shadow-xl p-6 text-center"
          >
            <CheckCircle className="w-12 h-12 mx-auto text-green-600" />
            <h3 id="settings-saved-title" className="mt-3 text-lg font-bold text-gray-900">
              Successfully Saved
            </h3>
            <p className="mt-1 text-sm text-gray-500">Your settings have been saved.</p>
            <button
              type="button"
              autoFocus
              onClick={() => setShowSavedPopup(false)}
              className="mt-5 w-full py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-bold text-base rounded-xl transition"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
