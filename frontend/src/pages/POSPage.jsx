// src/pages/POSPage.jsx
import React, { useMemo, useState, useEffect } from "react";
import ActionBar from "../components/ActionBar";
import CategoryTabs from "../components/CatagoryTabs";
import ItemGrid from "../components/ItemGrid";
import OrderSummary from "../components/OrderSummary";
import Dialog from "../components/Dialog";
import {
  fetchAllItems,
  fetchCompanyInfo,
  fetchReceiptSettings,
  createReceipt,
  fetchPrintPlan,
  executePrint,
} from "../services/apiService";

export default function POSPage({
  user = { username: "", role: "" },
  setUser = () => {},
  setCurrentPage = () => {},
  onLogout = () => {},
}) {
  // --- States ---
  const [companyInfo, setCompanyInfo] = useState({
    company_name: "Loading...",
    address: "Loading...",
    tin_number: "Loading...",
    tax_amount: 0,
  });
  const [receiptSettings, setReceiptSettings] = useState({
    include_tax: true,
    show_company_name: true,
    show_tin: true,
    show_address: true,
    footer_msg: "Thank you for your purchase!",
  });
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [cart, setCart] = useState({});
  const [isCashoutOpen, setIsCashoutOpen] = useState(false);
  const [isItemsLoading, setIsItemsLoading] = useState(true);
  const [printPlan, setPrintPlan] = useState(null);
  const [savedReceiptID, setSavedReceiptID] = useState(null);
  const [isPrintDialogOpen, setIsPrintDialogOpen] = useState(false);
  const [appDialog, setAppDialog] = useState({
    show: false,
    title: "",
    message: "",
    type: "default",
  });

  // --- Initial Data Fetch ---
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [fetchedItems, compInfo, recSettings] = await Promise.all([
          fetchAllItems(),
          fetchCompanyInfo(),
          fetchReceiptSettings(),
        ]);
        setCompanyInfo(compInfo);
        setReceiptSettings(recSettings);
        setItems(fetchedItems);

        const uniqueCategoriesMap = {};
        fetchedItems.forEach((item) => {
          if (item.category_id && item.category_name)
            uniqueCategoriesMap[item.category_id] = item.category_name;
        });
        setCategories(
          Object.entries(uniqueCategoriesMap).map(([id, name]) => ({
            id: parseInt(id),
            name,
          }))
        );
      } catch (error) {
        console.error(error);
        setAppDialog({
          show: true,
          title: "Connection Error",
          message: error.message,
          type: "error",
        });
      } finally {
        setIsItemsLoading(false);
      }
    };
    fetchInitialData();
  }, []);

  // --- Cart & Items ---
  const filteredItems = useMemo(
    () =>
      selectedCategory === null
        ? items
        : items.filter((i) => i.category_id === selectedCategory),
    [items, selectedCategory]
  );
  const addItemToCart = (item) =>
    setCart((prev) => ({
      ...prev,
      [item.id]: prev[item.id] ? prev[item.id] + 1 : 1,
    }));
  const updateItemQuantity = (itemId, qty) =>
    setCart((prev) => {
      if (qty <= 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: qty };
    });

  const subtotal = useMemo(
    () =>
      Object.entries(cart).reduce(
        (sum, [id, qty]) =>
          sum +
          (parseFloat(items.find((i) => i.id === parseInt(id))?.price) || 0) *
            qty,
        0
      ),
    [cart, items]
  );
  const tax = useMemo(
    () =>
      receiptSettings.include_tax && companyInfo.tax_amount
        ? subtotal * parseFloat(companyInfo.tax_amount)
        : 0,
    [subtotal, receiptSettings.include_tax, companyInfo.tax_amount]
  );
  const total = useMemo(() => subtotal + tax, [subtotal, tax]);

  const itemsForReceipt = useMemo(
    () =>
      Object.entries(cart).map(([id, qty]) => {
        const item = items.find((i) => i.id === parseInt(id));
        return {
          item_id: item.id,
          name: item.name,
          qty,
          unit_price: parseFloat(item.price),
          total: parseFloat(item.price) * qty,
        };
      }),
    [cart, items]
  );

  const buildReceiptPayload = () => ({
    company: {
      name: companyInfo.company_name,
      tin: companyInfo.tin_number,
      address: companyInfo.address,
      showName: receiptSettings.show_company_name,
      showTIN: receiptSettings.show_tin,
      showAddress: receiptSettings.show_address,
    },
    cashier_name: user?.username ?? "",
    datetime: new Date().toISOString(),
    items: itemsForReceipt,
    subtotal: subtotal.toFixed(2),
    tax: tax.toFixed(2),
    total: total.toFixed(2),
    footerMsg: receiptSettings.footer_msg,
  });

  // --- Unified Print Flow ---
  const handleCashoutAndPrint = async () => {
    if (Object.keys(cart).length === 0) {
      setAppDialog({
        show: true,
        title: "Error",
        message: "Cart is empty.",
        type: "error",
      });
      return;
    }

    try {
      // 1️⃣ Save transaction
      const receipt = await createReceipt(buildReceiptPayload());
      if (!receipt?.id) throw new Error("Failed to save transaction");

      setSavedReceiptID(receipt.id);

      // 2️⃣ Prepare print plan
      const plan = await fetchPrintPlan(receipt.id);

      if (!plan || Object.keys(plan).length === 0) {
        throw new Error("No items assigned to printers");
      }

      // 3️⃣ Open SINGLE dialog
      setPrintPlan(plan);
      setIsPrintDialogOpen(true);
      setIsCashoutOpen(false);
    } catch (error) {
      setAppDialog({
        show: true,
        title: "Transaction Error",
        message: error.message,
        type: "error",
      });
    }
  };

  // --- Execute actual printing ---
  const handleExecutePrint = async () => {
    try {
      if (!printPlan || Object.keys(printPlan).length === 0) {
        throw new Error("No items to print");
      }

      await executePrint(savedReceiptID, printPlan);

      setIsPrintDialogOpen(false);
      setCart({});

      setAppDialog({
        show: true,
        title: "Success",
        message: "Receipts sent to printers",
        type: "success",
      });
    } catch (error) {
      console.error("Print error:", error);

      setAppDialog({
        show: true,
        title: "Print Error",
        message: error.message,
        type: "error",
      });
    }
  };

  if (isItemsLoading)
    return (
      <div className="p-4 text-center text-xl font-semibold text-indigo-700 bg-white shadow-lg m-8 rounded-xl">
        Loading POS data...
      </div>
    );

  return (
    <div className="flex h-screen w-full p-4 bg-slate-50">
      <div className="w-[300px] flex-shrink-0">
        <OrderSummary
          cart={cart}
          ITEMS={items}
          updateItemQuantity={updateItemQuantity}
          showCashout={true}
          onCashoutClick={() => setIsCashoutOpen(true)}
        />
      </div>

      <div className="flex-1 ml-4 flex flex-col overflow-hidden">
        <ActionBar
          user={user}
          setUser={setUser}
          onLogout={onLogout}
          onNavigateToSettings={() => setCurrentPage("settings")}
        />
        <CategoryTabs
          categories={categories}
          selectedCategory={selectedCategory}
          onCategorySelect={setSelectedCategory}
        />
        <ItemGrid items={filteredItems} addItemToCart={addItemToCart} />

        {/* Single Dialog for Cashout & Print */}
        {(isCashoutOpen || isPrintDialogOpen) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900 bg-opacity-70">
            <div className="bg-white w-full max-w-lg p-6 rounded-xl shadow-2xl">
              {/* Dialog Title */}
              <h2 className="text-2xl font-black mb-4 text-indigo-700 border-b pb-3">
                {isCashoutOpen ? "Confirm Transaction" : "Confirm Print"}
              </h2>

              {/* Dialog Content */}
              {isCashoutOpen && (
                <div className="text-right text-base mb-6 space-y-1 pt-4 border-t-2 border-indigo-200">
                  <span className="font-semibold text-gray-700">Subtotal:</span>{" "}
                  ${subtotal.toFixed(2)} <br />
                  {receiptSettings.include_tax && (
                    <>
                      <span className="font-semibold text-gray-700">Tax:</span>{" "}
                      ${tax.toFixed(2)} <br />
                    </>
                  )}
                  <div className="text-3xl font-black text-cyan-600 pt-2">
                    TOTAL: ${total.toFixed(2)}
                  </div>
                </div>
              )}

              {isPrintDialogOpen && printPlan && (
                <div className="max-h-80 overflow-y-auto mb-6 space-y-4">
                  {Object.entries(printPlan).map(([printer, items]) => (
                    <div
                      key={printer}
                      className="border rounded-lg p-3 bg-gray-50"
                    >
                      <h3 className="font-semibold text-gray-800 mb-2">
                        {printer}
                      </h3>
                      <ul className="list-disc list-inside space-y-1">
                        {items.map((item) => (
                          <li key={item.id}>
                            {item.name} x {item.quantity}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              {/* Dialog Actions */}
              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => {
                    setIsCashoutOpen(false);
                    setIsPrintDialogOpen(false);
                  }}
                  className="px-6 py-3 bg-gray-300 text-gray-800 rounded-lg font-semibold hover:bg-gray-400 transition"
                >
                  Cancel
                </button>
                {isCashoutOpen && (
                  <button
                    onClick={handleCashoutAndPrint}
                    className="px-6 py-3 bg-cyan-600 text-white rounded-lg font-bold text-lg hover:bg-cyan-700 transition shadow-lg"
                  >
                    Confirm & Register
                  </button>
                )}
                {isPrintDialogOpen && (
                  <button
                    onClick={handleExecutePrint}
                    className="px-6 py-3 bg-cyan-600 text-white rounded-lg font-bold text-lg hover:bg-cyan-700 transition shadow-lg"
                  >
                    Print
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
