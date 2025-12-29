// src/pages/SettingsPage.jsx (UPDATED)

import { useState } from "react";
// Import all tab components
import AccountManagementTab from "../components/AccountsManagement";
import CompanyInfoTab from "../components/CompanyInfo";
import ItemsManagementTab from "../components/ItemsManagement";
import ReceiptSettingsTab from "../components/Receipt";
import ReportsTab from "../components/Reports";
import TaxSettingsTab from "../components/TaxSettings";
import PrinterManagment from "../components/PrinterManagment";

export default function SettingsPage({ user, onBackToPOS }) {
  // Define tabs based on user role
  const adminTabs = [
    { name: "Items", component: ItemsManagementTab, emoji: "📦" },
    { name: "Reports", component: ReportsTab, emoji: "📊" },
    // 💡 ADDED: The main user management section (Admin only)
    { name: "User Management", component: AccountManagementTab, emoji: "👥" },
    // 💡 RENAMED: Changed 'Account' to 'My Account' for clarity.
    // { name: "My Account", component: AccountManagementTab, emoji: "👤" },
    { name: "Company Info", component: CompanyInfoTab, emoji: "🏢" },
    { name: "Receipts", component: ReceiptSettingsTab, emoji: "🧾" },
    { name: "Tax", component: TaxSettingsTab, emoji: "💰" },
    { name: "Printer Managment", component: PrinterManagment, emoji: "🖨️" },
  ];

  const cashierTabs = [
    { name: "Reports", component: ReportsTab, emoji: "📊" },
    // Cashiers only need access to their personal account
    { name: "My Account", component: AccountManagementTab, emoji: "👤" },
  ];

  const availableTabs = user.role === "Admin" ? adminTabs : cashierTabs; // Set initial selected tab based on availability

  const [activeTab, setActiveTab] = useState(availableTabs[0]?.name || ""); // Find the component to render

  const ActiveComponent = availableTabs.find(
    (tab) => tab.name === activeTab
  )?.component;

  return (
    // Clean, full-height layout for the admin area
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar Navigation (Fixed Width) */}{" "}
      <div className="w-64 bg-indigo-800 text-white shadow-2xl flex flex-col justify-between">
        {" "}
        <div>
          {" "}
          <h2 className="text-3xl font-extrabold p-6 border-b border-indigo-700 tracking-wide text-cyan-400">
            Admin Panel{" "}
          </h2>
          {/* Tab List */}{" "}
          <nav className="p-4 space-y-2">
            {" "}
            {availableTabs.map((tab) => (
              <button
                key={tab.name}
                onClick={() => setActiveTab(tab.name)}
                className={`w-full text-left flex items-center space-x-3 px-4 py-3 rounded-lg font-semibold transition duration-150 ${
                  activeTab === tab.name
                    ? "bg-cyan-500 text-indigo-900 shadow-md"
                    : "hover:bg-indigo-700 text-gray-200"
                }`}
              >
                <span className="text-xl">{tab.emoji}</span>
                <span>{tab.name}</span>{" "}
              </button>
            ))}{" "}
          </nav>{" "}
        </div>
        {/* Back to POS Button */}{" "}
        <div className="p-4">
          {" "}
          <button
            onClick={onBackToPOS}
            className="w-full py-3 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700 transition duration-200 shadow-lg flex items-center justify-center space-x-2"
          >
            ← Back to POS{" "}
          </button>{" "}
        </div>{" "}
      </div>
      {/* Main Content Area (Fluid) */}{" "}
      <div className="flex-1 p-8 overflow-y-auto">
        {/* Render the active component within a clean container */}{" "}
        <div className="bg-white p-6 rounded-xl shadow-lg min-h-full">
          {" "}
          {ActiveComponent ? (
            // Pass props only to the components that need them
            ActiveComponent === AccountManagementTab ? (
              // 💡 CRITICAL CHANGE: Pass the activeTab name as a prop
              <AccountManagementTab
                userRole={user.role}
                activeView={activeTab}
              />
            ) : ActiveComponent === ReportsTab ? (
              <ReportsTab />
            ) : ActiveComponent === ItemsManagementTab ? (
              <ItemsManagementTab userRole={user.role} />
            ) : ActiveComponent === CompanyInfoTab ? (
              <CompanyInfoTab />
            ) : ActiveComponent === ReceiptSettingsTab ? (
              <ReceiptSettingsTab />
            ) : ActiveComponent === TaxSettingsTab ? (
              <TaxSettingsTab />
            ) : ActiveComponent === PrinterManagment ? (
              <PrinterManagment />
            ) : (
              <p className="text-gray-500">Component not found.</p>
            )
          ) : (
            <h3 className="text-xl font-semibold text-gray-700">
              Select a management tab.{" "}
            </h3>
          )}{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
