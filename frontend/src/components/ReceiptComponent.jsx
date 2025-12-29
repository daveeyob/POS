// src/components/ReceiptComponent.jsx

import React from "react";

// The ReceiptComponent is designed to be used in a print window,
// so it includes its own essential print-friendly styles.
const ReceiptComponent = ({ receiptData, transactionInfo, companyInfo }) => {
  // Use props for data consistency
  const { items, subtotal, tax, total, footer_msg } = receiptData;
  const { cashier_name, transaction_time } = transactionInfo;
  const { name, tin, address, showName, showTIN, showAddress } = companyInfo;

  // Calculate tax rate for display (e.g., 0.05 -> 5.0)
  // We need to infer the tax rate from the total tax and subtotal.
  // tax / subtotal = rate. If subtotal is 0, default to 0.
  const taxRate = subtotal > 0 ? tax / subtotal : 0;
  const taxRateDisplay = (taxRate * 100).toFixed(1);

  // Apply minimal, print-friendly styles directly to the component wrapper
  return (
    <div
      style={{
        fontFamily: "Consolas",
        fontSize: "14px",
        padding: "8px",
        width: "380px",
        margin: "0 auto",
      }}
    >
      {/* 🧾 Receipt Header (Company Info) */}
      <style>{`
        .center { text-align: center; }
        .divider { border-top: 1px dashed #444; margin: 8px 0; }
        table { width: 100%; border-collapse: collapse; }
        td { vertical-align: top; padding: 2px 0; }
        .right { text-align: right; }
        .bold { font-weight: bold; }
        .receipt-container { margin: 0 auto; }
      `}</style>

      <div className="center bold">{showName && name}</div>
      <div className="center">{showAddress && address}</div>
      <div className="center">TIN: {showTIN && tin}</div>
      <div className="center divider"></div>

      {/* ℹ️ Transaction Info */}
      <div>Receipt #: {transactionInfo.id}</div>
      <div>Date: {new Date(transaction_time).toLocaleString()}</div>
      <div>Cashier: {cashier_name}</div>
      <div className="divider"></div>

      {/* 🛒 Items Table */}
      <table>
        <thead>
          <tr>
            <td>Item</td>
            <td className="right">Qty</td>
            <td className="right">Unit</td>
            <td className="right">Total</td>
          </tr>
        </thead>
        <tbody>
          {items.map((it, index) => (
            <tr key={index}>
              <td>{it.name}</td>
              <td className="right">{it.qty}</td>
              <td className="right">{parseFloat(it.unit_price).toFixed(2)}</td>
              <td className="right">{parseFloat(it.total).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="divider"></div>

      {/* 💰 Totals */}
      <table>
        <tbody>
          <tr>
            <td>Subtotal</td>
            <td className="right">{subtotal.toFixed(2)}</td>
          </tr>
          {/* Note: Tax is included if the tax amount is > 0, which implies it was calculated */}
          {tax > 0 && (
            <tr>
              <td>Tax ({taxRateDisplay}%)</td>
              <td className="right">{tax.toFixed(2)}</td>
            </tr>
          )}
          <tr className="bold">
            <td>Total</td>
            <td className="right">{total.toFixed(2)}</td>
          </tr>
        </tbody>
      </table>
      <div className="divider"></div>

      {/* 💌 Footer */}
      <div className="center">{footer_msg}</div>
    </div>
  );
};

export default ReceiptComponent;
