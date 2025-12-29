// src/components/ReceiptSettings.jsx (FINALIZED)

import React, { useState, useEffect } from "react";
// 💡 1. Import API Service functions
import {
  fetchReceiptSettings,
  updateReceiptSettings,
  fetchCompanyInfo,
  updateCompanyInfo,
} from "../services/apiService";

/**
 * Receipt Settings Tab
 * This component handles its own state (fetch and save logic) for receipt and company settings.
 */
export default function ReceiptSettings({ setCurrentPage }) {
  // 💡 2. Move state management inside the component
  const [receiptSettings, setReceiptSettings] = useState({});
  const [companyInfo, setCompanyInfo] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // --- Data Management Helpers ---
  const updateReceiptField = (key, value) =>
    setReceiptSettings((prev) => ({ ...prev, [key]: value }));

  const updateCompanyField = (key, value) =>
    setCompanyInfo((prev) => ({ ...prev, [key]: value }));

  const toggleReceiptField = (key) =>
    setReceiptSettings((prev) => ({ ...prev, [key]: !prev[key] }));

  // --- 3. GET: Load initial data on mount ---
  useEffect(() => {
    const loadSettings = async () => {
      setIsLoading(true);
      try {
        const [recSettings, compInfo] = await Promise.all([
          fetchReceiptSettings(),
          fetchCompanyInfo(),
        ]);

        setReceiptSettings(recSettings);
        setCompanyInfo(compInfo);
      } catch (error) {
        console.error("Failed to load settings:", error);
        alert("Error loading settings. Check console for details.");
      } finally {
        setIsLoading(false);
      }
    };
    loadSettings();
  }, []);

  // --- 4. PUT: Save handler ---
  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      // A. Save Receipt Settings (Tax, Toggles, Footer)
      await updateReceiptSettings(receiptSettings);

      // B. Save Company Info (Name, TIN, Address)
      await updateCompanyInfo(companyInfo);

      alert("Settings saved successfully!");
    } catch (error) {
      console.error("Failed to save settings:", error);
      alert(`Error saving settings: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Convert tax_amount (decimal like 0.05) to a percentage string (like "5") for input
  const taxRatePercent = (
    parseFloat(receiptSettings.tax_amount || 0) * 100
  ).toString();

  // --- Render Logic ---
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-lg font-medium">
        Loading saved preferences...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 5. Add Save Button and Back Button */}
      <div className="flex justify-between items-center mb-8 border-b pb-4">
        <button
          onClick={handleSaveSettings}
          className="px-6 py-2 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 transition"
          disabled={isSaving}
        >
          {isSaving ? "Saving..." : "Save All Changes"}
        </button>
      </div>

      <h3 className="text-xl font-semibold border-b pb-2">
        Tax and Visibility Settings
      </h3>

      {/* --- Tax Settings --- */}
      <div className="space-y-4 p-4 border rounded-lg bg-gray-50">
        <label className="flex items-center space-x-2 font-medium">
          <input
            type="checkbox"
            checked={!!receiptSettings.include_tax}
            onChange={() => toggleReceiptField("include_tax")}
          />
          <span>Enable Tax Calculation</span>
        </label>

        {/* <label className="block">
          <span className="mb-1 block text-sm font-medium">Tax Rate (%)</span>
          <input
            type="number"
            value={taxRatePercent}
            onChange={(e) => {
              const rate = parseFloat(e.target.value) / 100;
              updateReceiptField("tax_amount", isNaN(rate) ? 0 : rate);
            }}
            className="border p-2 rounded w-40"
            min="0"
            max="100"
            step="0.1"
            disabled={!receiptSettings.include_tax || isSaving}
          />
        </label> */}
      </div>

      {/* --- Receipt Visibility Toggles --- */}
      <div className="mb-6 space-y-2 p-4 border rounded-lg">
        <h4 className="font-medium mb-2">Receipt Content Toggles</h4>
        <label className="flex items-center space-x-2">
          <input
            type="checkbox"
            checked={!!receiptSettings.show_company_name}
            onChange={() => toggleReceiptField("show_company_name")}
            disabled={isSaving}
          />
          <span>Show Company Name on Receipt</span>
        </label>
        <label className="flex items-center space-x-2">
          <input
            type="checkbox"
            checked={!!receiptSettings.show_tin}
            onChange={() => toggleReceiptField("show_tin")}
            disabled={isSaving}
          />
          <span>Show TIN (Tax ID) on Receipt</span>
        </label>
        <label className="flex items-center space-x-2">
          <input
            type="checkbox"
            checked={!!receiptSettings.show_address}
            onChange={() => toggleReceiptField("show_address")}
            disabled={isSaving}
          />
          <span>Show Company Address on Receipt</span>
        </label>
      </div>

      {/* --- Company Details & Footer --- */}
      <h3 className="text-xl font-semibold border-b pb-2">
        Company and Footer Details
      </h3>
      <div className="space-y-4">
        {/* Company Name (Uses companyInfo state) */}
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Company Name</span>
          <input
            type="text"
            value={companyInfo.company_name || ""}
            onChange={(e) => updateCompanyField("company_name", e.target.value)}
            className="border p-2 rounded w-full"
            disabled={isSaving}
          />
        </label>

        {/* TIN (Uses companyInfo state) */}
        <label className="block">
          <span className="mb-1 block text-sm font-medium">
            TIN Number (Tax ID)
          </span>
          <input
            type="text"
            value={companyInfo.tin_number || ""}
            onChange={(e) => updateCompanyField("tin_number", e.target.value)}
            className="border p-2 rounded w-full"
            disabled={isSaving}
          />
        </label>

        {/* Address (Uses companyInfo state) */}
        <label className="block">
          <span className="mb-1 block text-sm font-medium">
            Company Address
          </span>
          <input
            type="text"
            value={companyInfo.address || ""}
            onChange={(e) => updateCompanyField("address", e.target.value)}
            className="border p-2 rounded w-full"
            disabled={isSaving}
          />
        </label>

        {/* Footer Message (Uses receiptSettings state) */}
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Footer Message</span>
          <textarea
            value={receiptSettings.footer_msg || ""}
            onChange={(e) => updateReceiptField("footer_msg", e.target.value)}
            className="border p-2 rounded w-full resize-none h-20"
            disabled={isSaving}
          />
        </label>
      </div>
    </div>
  );
}
