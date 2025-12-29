// src/pages/ReportsTab.jsx

import { useState, useEffect } from "react";
import ReactDOM from "react-dom/client"; // Import for creating a root in the print window
import {
  getTransactions,
  getUsers,
  getTransactionDetails,
  getTransactionById,
} from "../services/apiService";
// 1. Import the ReceiptComponent
import ReceiptComponent from "../components/ReceiptComponent";

export default function ReportsTab() {
  const [cashiers, setCashiers] = useState([]);
  const [selectedCashierId, setSelectedCashierId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reportData, setReportData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  // State to track the ID of the currently expanded transaction row
  const [expandedId, setExpandedId] = useState(null);

  // State to hold the name of the selected cashier for the Print Report feature
  const selectedCashierName =
    cashiers.find((c) => String(c.id) === selectedCashierId)?.name ||
    "All Cashiers";

  // --- Utility Functions ---

  useEffect(() => {
    // Existing fetchCashiers logic
    async function fetchCashiers() {
      try {
        const allUsers = await getUsers();
        const cashierList = allUsers.filter(
          (user) => user.role === "Cashier" || user.role === "Admin"
        );
        setCashiers(cashierList);
      } catch (e) {
        setError("Failed to load cashier list.");
        console.error("Cashier Fetch Error:", e);
      }
    }
    fetchCashiers();
  }, []);

  const handleSearch = async () => {
    // Existing handleSearch logic
    setError(null);
    setIsLoading(true);
    setExpandedId(null); // Collapse any open row
    setReportData([]); // Clear previous data

    try {
      const data = await getTransactions(selectedCashierId, startDate, endDate);

      // Initialize an empty array for item details for each transaction
      const transactionsWithDetails = data.map((t) => ({
        ...t,
        details: null, // Placeholder for lazy-loaded details
      }));

      setReportData(transactionsWithDetails);
    } catch (e) {
      setError("Failed to fetch transaction data. Check your connection.");
    } finally {
      setIsLoading(false);
    }
  };

  // --- New Functionality: Toggle Details and Fetch Data ---
  const toggleDetails = async (transactionId) => {
    if (expandedId === transactionId) {
      setExpandedId(null); // Collapse
      return;
    }

    // Expand and fetch details
    setExpandedId(transactionId);

    // Find the transaction in state
    const transactionIndex = reportData.findIndex(
      (t) => t.id === transactionId
    );
    if (transactionIndex === -1) return;

    // Check if details are already loaded
    if (reportData[transactionIndex].details) {
      return; // Already loaded, just expanding
    }

    try {
      const details = await getTransactionDetails(transactionId);

      // Use functional state update to merge the details into the specific transaction
      setReportData((prevData) => {
        const newData = [...prevData];
        newData[transactionIndex] = {
          ...newData[transactionIndex],
          details: details,
        };
        return newData;
      });
    } catch (e) {
      setError(`Failed to load details for transaction ${transactionId}.`);
      setExpandedId(null);
      console.error("Details Fetch Error:", e);
    }
  };

  // --- New Functionality: Printing and Exporting ---

  const handleReprintReceipt = async (transactionId) => {
    try {
      const transaction = await getTransactionById(transactionId);

      // --- LOGIC FOR PARSING JSON ---
      let rawReceiptJson = transaction.receipt_json;
      let receiptData = rawReceiptJson;

      // Check if the data is a string (meaning Flask didn't auto-convert it)
      if (typeof rawReceiptJson === "string") {
        try {
          // If it's a string, attempt to parse it
          receiptData = JSON.parse(rawReceiptJson);
        } catch (e) {
          // Handle case where it's a string but invalid JSON
          console.error("Failed to parse receipt JSON string:", e);
          alert("Error: Raw receipt data is corrupted.");
          return;
        }
      }
      // -----------------------

      if (!receiptData || !receiptData.items) {
        alert("Error: Receipt data is missing or incomplete.");
        return;
      }

      // 1. Prepare Print Window
      const printWindow = window.open("", "_blank", "height=600,width=400");
      if (!printWindow) {
        alert("Please allow pop-ups to print the receipt.");
        return;
      }

      // 2. Create a container element for React in the new window
      const printContainer = printWindow.document.createElement("div");
      printWindow.document.body.appendChild(printContainer);

      // 3. Create a React root and render the ReceiptComponent
      const root = ReactDOM.createRoot(printContainer);

      // Pass the necessary parsed data (which includes companyInfo, receiptData, etc.)
      // The receiptData object pulled from the DB (receipt_json) generally contains
      // all the information needed by the ReceiptComponent.
      root.render(
        <ReceiptComponent
          // Map the structure of the saved JSON data to the component's expected props
          // The structure of receiptData is assumed to be:
          // { company: { ... }, items: [...], subtotal: ..., tax: ..., total: ..., footerMsg: ... }
          receiptData={{
            items: receiptData.items,
            subtotal: parseFloat(receiptData.subtotal || 0),
            tax: parseFloat(receiptData.tax || 0),
            total: parseFloat(receiptData.total || 0),
            footer_msg: receiptData.footerMsg,
          }}
          transactionInfo={{
            // Use the data pulled from the main transaction record
            id: transaction.id,
            transaction_time: transaction.transaction_time,
            cashier_name: transaction.cashier_name,
          }}
          // Pass the company/settings data saved in the receipt_json
          companyInfo={receiptData.company}
        />
      );

      // 4. Wait for component rendering (optional, but safer) and print
      setTimeout(() => {
        printWindow.print();
      }, 500);
    } catch (e) {
      alert(
        `Error reprinting receipt: ${e.message}. Check console for details.`
      );
      console.error("Reprint Error:", e);
    }
  };

  const handlePrintReport = async () => {
    // Existing handlePrintReport logic (unchanged)
    // ...
    // 1. Fetch ALL missing details before printing
    setIsLoading(true);
    let allData = [...reportData];

    for (let i = 0; i < allData.length; i++) {
      if (!allData[i].details) {
        try {
          const details = await getTransactionDetails(allData[i].id);
          allData[i].details = details;
        } catch (e) {
          console.error(
            `Failed to fetch details for transaction ${allData[i].id} for print.`,
            e
          );
          allData[i].details = []; // Continue with empty details
        }
      }
    }
    setIsLoading(false);

    const printWindow = window.open("", "", "height=800,width=1000");
    if (!printWindow) {
      alert("Please allow pop-ups to print the report.");
      return;
    }

    let grandTotal = 0;
    let grandTax = 0;

    let htmlContent = `
        <html><head><title>Sales Report</title>
        <style>
          body { font-family: sans-serif; padding: 20px; }
          h1, h2 { text-align: center; }
          .summary-table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          .summary-table th, .summary-table td { border: 1px solid #000; padding: 8px; text-align: left; }
          .summary-table th { background-color: #f2f2f2; }
          .right { text-align: right; }
          .transaction-header { background-color: #e0f7fa; font-weight: bold; }
          .detail-table { width: 95%; margin: 5px auto 15px auto; border-collapse: collapse; font-size: 10px; }
          .detail-table th, .detail-table td { border: none; padding: 2px 5px; }
          .detail-table th { border-bottom: 1px solid #ccc; text-align: right; }
          .detail-table .item-name { text-align: left; }
        </style></head><body>
        <h1>POS Detailed Sales Report</h1>
        <h2>Cashier: ${selectedCashierName} | Period: ${startDate} to ${
      endDate || "Current"
    }</h2>
        
        <table class="summary-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Time</th>
              <th>Cashier</th>
              <th class="right">Total Amount</th>
              <th class="right">Tax</th>
            </tr>
          </thead>
          <tbody>
    `;

    allData.forEach((t) => {
      grandTotal += t.total_amount;
      grandTax += t.tax_amount;

      // Transaction Header Row
      htmlContent += `
          <tr class="transaction-header">
            <td>${t.id}</td>
            <td>${new Date(t.transaction_time).toLocaleString()}</td>
            <td>${t.cashier_name}</td>
            <td class="right">$${t.total_amount.toFixed(2)}</td>
            <td class="right">$${t.tax_amount.toFixed(2)}</td>
          </tr>
        `;

      // Item Details Sub-table
      htmlContent += `
            <tr>
                <td colspan="5" style="padding: 0;">
                    <table class="detail-table">
                        <thead>
                            <tr>
                                <th class="item-name">Item Name</th>
                                <th style="width: 10%;">Qty</th>
                                <th style="width: 15%;">Unit Price</th>
                                <th style="width: 15%;">Line Total</th>
                            </tr>
                        </thead>
                        <tbody>
        `;

      t.details.forEach((item) => {
        htmlContent += `
                <tr>
                    <td class="item-name">${
                      item.item_name || "Item Deleted"
                    }</td>
                    <td class="right">${item.quantity}</td>
                    <td class="right">$${item.unit_price.toFixed(2)}</td>
                    <td class="right">$${item.line_total.toFixed(2)}</td>
                </tr>
            `;
      });

      htmlContent += `
                        </tbody>
                    </table>
                </td>
            </tr>
        `;
    });

    // Grand Totals Footer
    htmlContent += `
          </tbody>
          <tfoot>
            <tr>
              <th colspan="3" class="right">GRAND TOTALS</th>
              <th class="right">$${grandTotal.toFixed(2)}</th>
              <th class="right">$${grandTax.toFixed(2)}</th>
            </tr>
          </tfoot>
        </table></body></html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.print();
  };

  const handleExportToExcel = async () => {
    // Existing handleExportToExcel logic (unchanged)
    const filename = `Sales_Report_${startDate}_to_${endDate}.csv`;
    let csvContent = "data:text/csv;charset=utf-8,";

    // Headers: Add item details headers
    csvContent +=
      "ID,Time,Cashier,Total Amount,Tax,Item Name,Quantity,Unit Price,Line Total\n";

    // Data rows
    for (const t of reportData) {
      // Ensure details are loaded for the export
      let details = t.details;
      if (!details) {
        try {
          details = await getTransactionDetails(t.id);
        } catch {
          details = []; // Fallback if detail fetch fails
        }
      }

      // Use ISO String for time to avoid problematic commas in US format
      const timeFormatted = new Date(t.transaction_time).toISOString();

      if (details.length === 0) {
        // Write main transaction row without item details
        const row = [
          t.id,
          `"${timeFormatted}"`, // Quote time to handle internal commas/spaces
          t.cashier_name,
          t.total_amount.toFixed(2),
          t.tax_amount.toFixed(2),
          "N/A", // Item Name
          "", // Quantity
          "", // Unit Price
          "", // Line Total
        ];
        csvContent += row.join(",") + "\n";
      } else {
        // Write transaction row for EACH item detail
        details.forEach((item, index) => {
          const mainCols =
            index === 0 // Only show main transaction data on the first item line
              ? [
                  t.id,
                  `"${timeFormatted}"`,
                  t.cashier_name,
                  t.total_amount.toFixed(2),
                  t.tax_amount.toFixed(2),
                ]
              : ["", "", "", "", ""]; // Empty strings for subsequent lines

          const detailCols = [
            item.item_name || "Item Deleted",
            item.quantity,
            item.unit_price.toFixed(2),
            item.line_total.toFixed(2),
          ];

          csvContent += [...mainCols, ...detailCols].join(",") + "\n";
        });
      }
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="max-w-6xl mx-auto p-4">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">
        📊 Sales Reports
      </h2>

      {error && (
        <div className="p-3 mb-4 text-sm text-red-700 bg-red-100 rounded-lg">
          {error}
        </div>
      )}

      <div className="flex space-x-4 mb-6 items-end p-4 border rounded-lg bg-gray-50">
        <div className="flex-1">
          <label className="text-sm font-medium text-gray-700">Cashier</label>
          <select
            value={selectedCashierId}
            onChange={(e) => setSelectedCashierId(e.target.value)}
            className="w-full border px-3 py-2 rounded-lg mt-1"
          >
            <option value="">All Cashiers</option>
            {cashiers.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.username})
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1">
          <label className="text-sm font-medium text-gray-700">
            Start Date
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full border px-3 py-2 rounded-lg mt-1"
          />
        </div>
        <div className="flex-1">
          <label className="text-sm font-medium text-gray-700">End Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full border px-3 py-2 rounded-lg mt-1"
          />
        </div>
        <button
          onClick={handleSearch}
          disabled={isLoading}
          className={`px-4 py-2 text-white rounded-lg h-10 ${
            isLoading ? "bg-blue-300" : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {isLoading ? "Searching..." : "Search"}
        </button>
      </div>

      {/* --- Action Buttons --- */}
      {reportData.length > 0 && (
        <div className="mb-4 flex space-x-3 justify-end">
          <button
            onClick={handlePrintReport}
            className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 flex items-center"
          >
            🖨️ Print Report
          </button>
          <button
            onClick={handleExportToExcel}
            className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 flex items-center"
          >
            💾 Export to Excel (CSV)
          </button>
        </div>
      )}

      {/* --- Table Results --- */}
      <div className="mt-4">
        <h3 className="text-xl font-semibold mb-3">Transaction Results</h3>

        {isLoading ? (
          <p>Loading transactions...</p>
        ) : reportData.length === 0 ? (
          <p className="text-gray-500">
            No transactions found for the selected criteria.
          </p>
        ) : (
          <table className="min-w-full divide-y divide-gray-200 shadow overflow-hidden sm:rounded-lg">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Time
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Cashier
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Total/Tax
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Details
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {reportData.map((t) => (
                <>
                  <tr key={t.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {t.id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(t.transaction_time).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {t.cashier_name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <p className="font-bold">
                        Total: ${t.total_amount.toFixed(2)}
                      </p>
                      <p className="text-xs text-gray-600">
                        Tax: ${t.tax_amount.toFixed(2)}
                      </p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <button
                        onClick={() => toggleDetails(t.id)}
                        className="text-blue-600 hover:text-blue-800 font-semibold"
                      >
                        {expandedId === t.id ? "Hide Details" : "Show Details"}
                      </button>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center text-sm font-medium">
                      <button
                        onClick={() => handleReprintReceipt(t.id)}
                        className="bg-red-500 text-white px-3 py-1 text-xs rounded hover:bg-red-600"
                      >
                        Reprint Receipt
                      </button>
                    </td>
                  </tr>
                  {/* Detailed Row - Conditional Rendering */}
                  {expandedId === t.id && (
                    <tr className="bg-gray-100">
                      <td colSpan="6" className="p-0 border-t-0">
                        {/* Check if details are fetched */}
                        {t.details === null ? (
                          <p className="p-4 text-sm text-gray-500">
                            Loading item details...
                          </p>
                        ) : (
                          <table className="w-full">
                            <thead className="text-left text-xs font-semibold text-gray-700">
                              <tr>
                                <th className="px-10 py-2 w-1/2">Item Name</th>
                                <th className="px-4 py-2 w-1/6 text-right">
                                  Qty
                                </th>
                                <th className="px-4 py-2 w-1/6 text-right">
                                  Unit Price
                                </th>
                                <th className="px-4 py-2 w-1/6 text-right">
                                  Line Total
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {t.details.map((item, index) => (
                                <tr
                                  key={item.id || index}
                                  className="border-b border-gray-200"
                                >
                                  <td className="px-10 py-1 text-sm text-gray-800">
                                    {item.item_name}
                                  </td>
                                  <td className="px-4 py-1 text-sm text-gray-600 text-right">
                                    {item.quantity}
                                  </td>
                                  <td className="px-4 py-1 text-sm text-gray-600 text-right">
                                    ${item.unit_price.toFixed(2)}
                                  </td>
                                  <td className="px-4 py-1 text-sm text-gray-800 text-right font-medium">
                                    ${item.line_total.toFixed(2)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr className="border-t-2 border-gray-400 font-bold">
                                <td
                                  colSpan="3"
                                  className="px-4 py-2 text-right"
                                >
                                  SUBTOTAL
                                </td>
                                <td className="px-4 py-2 text-right">
                                  {(t.total_amount - t.tax_amount).toFixed(2)}
                                </td>
                              </tr>
                              <tr className="font-bold">
                                <td
                                  colSpan="3"
                                  className="px-4 py-2 text-right"
                                >
                                  TAX
                                </td>
                                <td className="px-4 py-2 text-right">
                                  {t.tax_amount.toFixed(2)}
                                </td>
                              </tr>
                              <tr className="font-bold bg-gray-200">
                                <td
                                  colSpan="3"
                                  className="px-4 py-2 text-right"
                                >
                                  GRAND TOTAL
                                </td>
                                <td className="px-4 py-2 text-right">
                                  {t.total_amount.toFixed(2)}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        )}
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
