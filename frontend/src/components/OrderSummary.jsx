// src/components/OrderSummary.jsx (Refined Cart Panel)

import React from "react";

export default function OrderSummary({
  cart,
  ITEMS, // Items array from POSPage
  updateItemQuantity,
  showCashout = true,
  onCashoutClick,
}) {
  // Calculate subtotal (simplified from POSPage for display here)
  const subtotal = Object.entries(cart).reduce((sum, [id, qty]) => {
    const item = ITEMS.find((i) => i.id === parseInt(id));
    return sum + (parseFloat(item?.price) ?? 0) * qty;
  }, 0);

  const total = subtotal; // Assuming tax calculation is done in POSPage for the final receipt

  return (
    // Strong focus on this element: white background, strong shadow, consistent height
    <div className="w-full bg-white p-6 shadow-2xl rounded-xl flex flex-col justify-between h-full max-h-[calc(100vh-2rem)]">
      <div>
        <h2 className="text-2xl font-black mb-4 text-indigo-700 border-b-2 border-cyan-400 pb-2">
          🛒 Order Summary
        </h2>

        {Object.keys(cart).length === 0 && (
          <p className="text-gray-500 italic p-4 bg-gray-100 rounded-lg text-center">
            Start by clicking an item to add it.
          </p>
        )}

        <div className="overflow-y-auto max-h-[calc(100vh-250px)] pr-2 scrollbar-thin">
          {Object.entries(cart).map(([id, qty]) => {
            const item = ITEMS.find((i) => i.id === parseInt(id));

            if (!item) return null;

            return (
              <div
                key={id}
                className="flex justify-between items-center mb-3 border-b border-gray-100 pb-2"
              >
                <div className="flex-1 min-w-0 pr-2">
                  <span className="font-bold block truncate text-base text-gray-900">
                    {item.name}
                  </span>
                  <span className="text-sm text-indigo-600 font-semibold">
                    ${parseFloat(item.price).toFixed(2)} ea
                  </span>
                </div>

                <div className="flex items-center space-x-2">
                  {/* Quantity Controls: Rounded and color-coded */}
                  <button
                    onClick={() => updateItemQuantity(item.id, qty - 1)}
                    className="w-7 h-7 bg-red-500 text-white rounded-full hover:bg-red-600 text-base font-bold flex items-center justify-center transition-colors shadow-sm"
                  >
                    −
                  </button>
                  <span className="w-6 text-center font-extrabold text-indigo-800 text-lg">
                    {qty}
                  </span>
                  <button
                    onClick={() => updateItemQuantity(item.id, qty + 1)}
                    className="w-7 h-7 bg-cyan-500 text-white rounded-full hover:bg-cyan-600 text-base font-bold flex items-center justify-center transition-colors shadow-sm"
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Total and Cashout button */}
      <div className="mt-6 pt-4 border-t-2 border-indigo-200">
        {Object.keys(cart).length > 0 && (
          <div className="text-3xl font-black text-right mb-4 text-cyan-600">
            TOTAL: ${total.toFixed(2)}
          </div>
        )}
        {showCashout && (
          <button
            onClick={onCashoutClick}
            disabled={Object.keys(cart).length === 0}
            // Uses the key POS action class defined in app.css
            className={`w-full py-4 rounded-xl text-xl font-black shadow-2xl transition duration-150 ${
              Object.keys(cart).length === 0
                ? "bg-gray-400 text-gray-700 cursor-not-allowed"
                : "bg-cyan-500 text-indigo-900 hover:bg-cyan-400"
            }`}
          >
            💰 CASH OUT
          </button>
        )}
      </div>
    </div>
  );
}
