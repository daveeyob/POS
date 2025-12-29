// src/services/apiService.js (FINALIZED)

const API_BASE_URL = "http://localhost:5000/api"; // Default Flask/Blueprint base

/**
 * Centralized fetch function for API calls.
 * Ensures credentials (session cookie) are sent.
 */
async function apiFetch(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;

  // Crucial for sending Flask session cookies across origins
  options.credentials = "include";

  options.headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  try {
    const response = await fetch(url, options);

    if (response.ok) {
      if (
        response.status === 204 ||
        (response.status === 200 &&
          response.headers.get("Content-Length") === "0")
      ) {
        return {};
      }
      return await response.json();
    }

    let errorData = {};
    try {
      errorData = await response.json();
    } catch {
      errorData = {
        message:
          response.statusText ||
          `Request failed with status ${response.status}`,
      };
    }
    throw new Error(errorData.message || "API request failed");
  } catch (error) {
    console.error("API Error:", error);
    throw error;
  }
}

// =================================================================
// --- Authentication Endpoints (UNCHANGED) ---
// =================================================================

export const loginUser = async (username, password) => {
  const response = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  return response.user;
};

export const logoutUser = async () => {
  await apiFetch("/auth/logout", { method: "POST" });
};

export const checkAuth = async () => {
  return apiFetch("/auth/me", { method: "GET" });
};

// =================================================================
// --- User Management Endpoints (UNCHANGED) ---
// =================================================================

export const getUsers = async () => {
  return apiFetch("/users", { method: "GET" });
};

export const createUser = async (userData) => {
  return apiFetch("/users", {
    method: "POST",
    body: JSON.stringify(userData),
  });
};

export const updateUser = async (userId, userData) => {
  return apiFetch(`/users/${userId}`, {
    method: "PUT",
    body: JSON.stringify(userData),
  });
};

export const deleteUser = async (userId) => {
  return apiFetch(`/users/${userId}`, {
    method: "DELETE",
  });
};

// =================================================================
// --- Category Management Endpoints (NEW) ---
// =================================================================

export const fetchAllCategories = async () => {
  // GET /api/categories - Returns: [{ id, name }, ...]
  return apiFetch("/categories", { method: "GET" });
};

export const createCategory = async (name) => {
  // POST /api/categories - Payload: { name: "Drinks" }
  return apiFetch("/categories", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
};

// =================================================================
// --- Item Management Endpoints (UPDATED) ---
// =================================================================

export const fetchAllItems = async () => {
  // GET /api/items - Returns: [{ ..., category_id, category_name }, ...]
  return apiFetch("/items", { method: "GET" });
};

export const createItem = async (itemData) => {
  // POST /api/items - Payload must contain 'category_id', must NOT contain 'stock_level'
  return apiFetch("/items", {
    method: "POST",
    body: JSON.stringify(itemData),
  });
};

export const updateItem = async (itemId, itemData) => {
  // PUT /api/items/<id> - Payload must contain 'category_id' if changing category
  return apiFetch(`/items/${itemId}`, {
    method: "PUT",
    body: JSON.stringify(itemData),
  });
};

export const deleteItem = async (itemId) => {
  // DELETE /api/items/<id>
  return apiFetch(`/items/${itemId}`, {
    method: "DELETE",
  });
};

// =================================================================
// --- Transaction/Receipt Endpoints (UNCHANGED) ---
// =================================================================

export const createReceipt = async (receiptPayload) => {
  return apiFetch("/receipts", {
    method: "POST",
    body: JSON.stringify(receiptPayload),
  });
};

// src/services/apiService.js (ADD THE FOLLOWING AT THE END)

// =================================================================
// --- Reporting & Transaction Endpoints (NEW/MODIFIED) ---
// =================================================================

/**
 * Fetches transactions based on optional filters.
 * Corresponds to Flask GET /api/transactions
 * @param {string} cashierId - Optional user ID for filtering.
 * @param {string} startDate - Optional start date (YYYY-MM-DD).
 * @param {string} endDate - Optional end date (YYYY-MM-DD).
 * @returns {Array} List of transactions.
 */
export const getTransactions = async (cashierId, startDate, endDate) => {
  let query = "";
  const params = new URLSearchParams();

  if (cashierId) {
    // Note: The backend expects 'cashier_id', but we use 'user_id' in the component logic
    params.append("cashier_id", cashierId);
  }
  if (startDate) {
    params.append("start_date", startDate);
  }
  if (endDate) {
    params.append("end_date", endDate);
  }

  if (params.toString()) {
    query = `?${params.toString()}`;
  }

  return apiFetch(`/transactions${query}`, { method: "GET" });
};

/**
 * Fetches the line items for a specific transaction ID.
 * Corresponds to Flask GET /api/transactions/<id>/details
 * @param {number} transactionId - The ID of the transaction.
 * @returns {Array} List of detailed line items.
 */
export const getTransactionDetails = async (transactionId) => {
  return apiFetch(`/transactions/${transactionId}/details`, { method: "GET" });
};

// =================================================================
// --- Utility function for Cashiers (Use existing getUsers) ---
// =================================================================

// We'll filter the results in the component to only show Cashiers.
// The existing `getUsers` function is sufficient.
// src/services/apiService.js

/**
 * Fetches a single transaction by ID.
 * Corresponds to a new Flask route we will add.
 * @param {number} transactionId - The ID of the transaction.
 * @returns {object} The transaction object, including receipt_json.
 */
export const getTransactionById = async (transactionId) => {
  return apiFetch(`/transactions/${transactionId}`, { method: "GET" });
};

// src/services/apiService.js (ADD THE FOLLOWING SECTION)

// =================================================================
// --- Settings & Company Endpoints (NEW) ---
// =================================================================

/**
 * Fetches the single company information record (GET /api/company).
 * @returns {object} Company info (name, address, tax_amount, etc.).
 */
export const fetchCompanyInfo = async () => {
  return apiFetch("/company", { method: "GET" });
};

/**
 * Creates the single company information record (POST /api/company).
 * This is primarily used for re-initialization if the record is missing.
 * @param {object} companyData - Complete company data.
 * @returns {object} The ID of the created record.
 */
export const createCompanyInfo = async (companyData) => {
  return apiFetch("/company", {
    method: "POST",
    body: JSON.stringify(companyData),
  });
};

/**
 * Updates the single company information record (PUT /api/company).
 * @param {object} companyData - Partial update object.
 * @returns {object} Success message.
 */
export const updateCompanyInfo = async (companyData) => {
  return apiFetch("/company", {
    method: "PUT",
    body: JSON.stringify(companyData),
  });
};

/**
 * Deletes the single company information record (DELETE /api/company).
 * Use with caution, as this removes all company settings.
 * @returns {object} Success message.
 */
export const deleteCompanyInfo = async () => {
  return apiFetch("/company", {
    method: "DELETE",
  });
};

/**
 * Fetches the single receipt settings record (GET /api/settings/receipt).
 * @returns {object} Receipt settings (include_tax, footer_msg, etc.).
 */
export const fetchReceiptSettings = async () => {
  return apiFetch("/settings/receipt", { method: "GET" });
};

/**
 * Updates the single receipt settings record (PUT /api/settings/receipt).
 * @param {object} settingsData - Partial update object.
 * @returns {object} Success confirmation.
 */
export const updateReceiptSettings = async (settingsData) => {
  return apiFetch("/settings/receipt", {
    method: "PUT",
    body: JSON.stringify(settingsData),
  });
};

// =================================================================
// --- Item Types Endpoints (NEW) ---
// =================================================================

export const fetchItemTypes = async () => {
  return apiFetch("/item-types", { method: "GET" });
};

export const createItemType = async (typeData) => {
  // typeData: { type_name: string, description?: string }
  return apiFetch("/item-types", {
    method: "POST",
    body: JSON.stringify(typeData),
  });
};

export const updateItemType = async (typeId, typeData) => {
  // typeData: { type_name?: string, description?: string }
  return apiFetch(`/item-types/${typeId}`, {
    method: "PUT",
    body: JSON.stringify(typeData),
  });
};

export const deleteItemType = async (typeId) => {
  return apiFetch(`/item-types/${typeId}`, { method: "DELETE" });
};

// =================================================================
// --- Printers Endpoints (NEW) ---
// =================================================================

// Fetches printers installed on the local PC
export const fetchLocalPrinters = async () => {
  return apiFetch("/local-printers", { method: "GET" });
};

export const fetchPrinters = async () => {
  return apiFetch("/printers", { method: "GET" });
};

export const createPrinter = async (printerData) => {
  // printerData: { logical_name, device_path, notes? }
  return apiFetch("/printers", {
    method: "POST",
    body: JSON.stringify(printerData),
  });
};

export const updatePrinter = async (printerId, printerData) => {
  // printerData: { logical_name?, device_path?, is_active?, notes? }
  return apiFetch(`/printers/${printerId}`, {
    method: "PUT",
    body: JSON.stringify(printerData),
  });
};

export const deletePrinter = async (printerId) => {
  return apiFetch(`/printers/${printerId}`, { method: "DELETE" });
};

// =================================================================
// --- Printer-Item Type Mapping Endpoints (NEW) ---
// =================================================================

export const fetchPrinterItemTypes = async () => {
  return apiFetch("/printer-item-types", { method: "GET" });
};

export const assignItemTypeToPrinter = async (mappingData) => {
  // mappingData: { printer_id, item_type_id }
  return apiFetch("/printer-item-types", {
    method: "POST",
    body: JSON.stringify(mappingData),
  });
};

// Update an existing printer-item mapping
export const updatePrinterItemType = async (mappingId, payload) => {
  return apiFetch(`/printer-item-types/${mappingId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
};

// Check if a printer is active
export const checkPrinterStatus = async (printerId) => {
  return apiFetch(`/printers/${printerId}/status`, { method: "GET" });
};

export const deletePrinterItemType = async (mappingId) => {
  return apiFetch(`/printer-item-types/${mappingId}`, { method: "DELETE" });
};

// =================================================================
// --- Print Receipt Endpoint (NEW) ---
// =================================================================

export const printReceipt = async (transactionId) => {
  return apiFetch("/print_receipt", {
    method: "POST",
    body: JSON.stringify({ transaction_id: transactionId }),
  });
};

// =================================================================
// --- Print Plan / Execute Endpoints (NEW) ---
// =================================================================

/**
 * Prepares the transaction for printing.
 * Backend will categorize items to printers and return a "plan".
 * @param {number} transactionId
 * @returns {object} Example:
 * {
 *   transaction_id: 123,
 *   printers: [
 *     { printer_id: 1, printer_name: "Kitchen", items: [{ name, qty }, ...] },
 *     { printer_id: 2, printer_name: "Bar", items: [...] }
 *   ]
 * }
 */
export const fetchPrintPlan = async (transactionId) => {
  return apiFetch("/prepare_print", {
    method: "POST",
    body: JSON.stringify({ transaction_id: transactionId }),
  });
};

/**
 * Sends the prepared print job to selected printers.
 * @param {number} transactionId
 * @param {Array<number>} printerIds - Which printers to print to
 * @returns {object} Status info
 */
export const executePrint = async (transactionId, printerPlan) => {
  return apiFetch("/print_receipt", {
    method: "POST",
    body: JSON.stringify({
      transaction_id: transactionId,
      printer_ids: printerPlan, // 👈 OBJECT, NOT ARRAY
    }),
  });
};
