import React, { useState } from 'react';
import { BusinessSettings, DEFAULT_BUSINESS_SETTINGS } from '../types/business';
import { CheckCircle, Upload } from 'lucide-react';

interface FirstTimeSetupProps {
  onComplete: (settings: BusinessSettings) => Promise<void>;
}

export const FirstTimeSetup: React.FC<FirstTimeSetupProps> = ({ onComplete }) => {
  const [formData, setFormData] = useState<BusinessSettings>({
    ...DEFAULT_BUSINESS_SETTINGS,
    shopName: '',
    ownerName: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: 'TAMIL NADU',
    pincode: '',
    gstin: '',
    mobile: '',
    phone: '',
    email: '',
    logoUrl: ''
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Double-clicking any field fills every empty field with its placeholder example.
  const fillExamples = (e: React.MouseEvent<HTMLFormElement>) => {
    if (!(e.target instanceof HTMLInputElement) || !e.target.name) return;
    const inputs = e.currentTarget.querySelectorAll<HTMLInputElement>('input[name]');
    const examples = Array.from(inputs, input => ({
      name: input.name as keyof BusinessSettings,
      value: input.placeholder.replace(/^e\.g\. /, '')
    }));
    setFormData(prev => {
      const filled = examples.filter(({ name }) => !String(prev[name] ?? '').trim());
      return { ...prev, ...Object.fromEntries(filled.map(({ name, value }) => [name, value])) };
    });
  };

  const handleLogoUpload =(e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.shopName.trim()) {
      setError('Shop Name is required.');
      return;
    }
    if (!formData.mobile.trim()) {
      setError('Mobile Number is required.');
      return;
    }
    if (!formData.addressLine1.trim() || !formData.city.trim()) {
      setError('Address and City are required.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onComplete(formData);
    } catch (err: any) {
      setError(err.message || 'Failed to save setup.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-6 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <img
          src="/logo.png"
          alt="Logo"
          className="mx-auto w-16 h-16 rounded-full object-contain shadow-md border border-gray-200 bg-white p-0.5"
        />
        <h2 className="mt-4 text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
          Welcome to CrackerBill
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Fast, Offline Mobile Billing for Cracker &amp; Fireworks Shops
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-white py-6 px-5 sm:px-8 shadow-sm rounded-2xl border border-gray-200">
          <div className="pb-4 border-b border-gray-100">
            <h3 className="text-base font-semibold text-gray-900">Shop Setup</h3>
            <p className="text-xs text-gray-500">Configure your business details once to begin</p>
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-50 text-red-700 text-sm rounded-xl border border-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} onDoubleClick={fillExamples} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">
                Shop Name *
              </label>
              <input
                type="text"
                name="shopName"
                value={formData.shopName}
                onChange={handleChange}
                placeholder="e.g. SELVI CRACKERS BAZZAR"
                required
                className="mt-1 block w-full rounded-xl border-gray-300 border px-3 py-2 text-sm shadow-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">
                  Owner Name (Optional)
                </label>
                <input
                  type="text"
                  name="ownerName"
                  value={formData.ownerName}
                  onChange={handleChange}
                  placeholder="e.g. Elangovan"
                  className="mt-1 block w-full rounded-xl border-gray-300 border px-3 py-2 text-sm shadow-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">
                  GSTIN (Optional)
                </label>
                <input
                  type="text"
                  name="gstin"
                  value={formData.gstin}
                  onChange={handleChange}
                  placeholder="e.g. 33ACQFS5096J1ZG"
                  className="mt-1 block w-full rounded-xl border-gray-300 border px-3 py-2 text-sm shadow-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">
                Address Line 1 *
              </label>
              <input
                type="text"
                name="addressLine1"
                value={formData.addressLine1}
                onChange={handleChange}
                placeholder="e.g. 3/1466-1A, SRINIVASA NAGAR"
                required
                className="mt-1 block w-full rounded-xl border-gray-300 border px-3 py-2 text-sm shadow-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">
                Address Line 2 (Optional)
              </label>
              <input
                type="text"
                name="addressLine2"
                value={formData.addressLine2}
                onChange={handleChange}
                placeholder="e.g. SATTUR MAIN ROAD"
                className="mt-1 block w-full rounded-xl border-gray-300 border px-3 py-2 text-sm shadow-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">
                  City *
                </label>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  placeholder="SIVAKASI"
                  required
                  className="mt-1 block w-full rounded-xl border-gray-300 border px-3 py-2 text-sm shadow-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">
                  State
                </label>
                <input
                  type="text"
                  name="state"
                  value={formData.state}
                  onChange={handleChange}
                  placeholder="TAMIL NADU"
                  className="mt-1 block w-full rounded-xl border-gray-300 border px-3 py-2 text-sm shadow-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">
                  PIN
                </label>
                <input
                  type="text"
                  name="pincode"
                  value={formData.pincode}
                  onChange={handleChange}
                  placeholder="626123"
                  className="mt-1 block w-full rounded-xl border-gray-300 border px-3 py-2 text-sm shadow-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  name="mobile"
                  value={formData.mobile}
                  onChange={handleChange}
                  placeholder="e.g. 94421-36010"
                  required
                  className="mt-1 block w-full rounded-xl border-gray-300 border px-3 py-2 text-sm shadow-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">
                  Landline Phone (Optional)
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="e.g. 63829-68313"
                  className="mt-1 block w-full rounded-xl border-gray-300 border px-3 py-2 text-sm shadow-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">
                Email Address (Optional)
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="elangovansvks@gmail.com"
                className="mt-1 block w-full rounded-xl border-gray-300 border px-3 py-2 text-sm shadow-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide mb-1">
                Shop Logo (Optional)
              </label>
              <div className="flex items-center space-x-3">
                {formData.logoUrl && (
                  <img
                    src={formData.logoUrl}
                    alt="Logo"
                    className="h-10 w-10 object-contain rounded-lg border border-gray-300"
                  />
                )}
                <label className="flex items-center px-3 py-2 border border-gray-300 rounded-xl text-xs font-medium text-gray-700 bg-gray-50 hover:bg-gray-100 cursor-pointer transition">
                  <Upload className="w-3.5 h-3.5 mr-1 text-gray-500" />
                  <span>Choose Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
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

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex items-center justify-center py-3 px-4 rounded-xl shadow-md text-sm font-bold text-white bg-orange-600 hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 transition disabled:opacity-50"
              >
                <CheckCircle className="w-5 h-5 mr-2" />
                <span>{isSubmitting ? 'Saving Details...' : 'Save & Open Billing'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
