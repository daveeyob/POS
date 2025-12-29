import { useState, useEffect } from "react";
// 1. Import the necessary API functions
import {
  fetchCompanyInfo,
  updateCompanyInfo,
  createCompanyInfo,
} from "../services/apiService";

// Initial state matching the backend column names and types
const initialCompanyState = {
  company_name: "",
  address: "",
  telephone_number: "",
  tin_number: "",
  tax_amount: 0.0,
};

export default function CompanyInfoTab() {
  // 2. Adjust State to match backend field names
  const [companyInfo, setCompanyInfo] = useState(initialCompanyState);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isNewRecord, setIsNewRecord] = useState(false); // To handle POST vs PUT

  // 3. Data Fetching Effect
  useEffect(() => {
    const loadCompanyInfo = async () => {
      setIsLoading(true);
      setError(null);
      try {
        // Fetch existing company info
        const data = await fetchCompanyInfo();
        setCompanyInfo(data);
        setIsNewRecord(false);
      } catch (err) {
        // If fetch fails (e.g., 404/No record found), prepare for creation (POST)
        if (err.message.includes("404")) {
          console.log(
            "No existing company info found. Preparing for creation."
          );
          setIsNewRecord(true);
          setCompanyInfo(initialCompanyState);
        } else {
          setError(`Failed to load company info: ${err.message}`);
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadCompanyInfo();
  }, []);

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    // Convert tax_amount to float if it's a number input
    const newValue = type === "number" ? parseFloat(value) : value;
    setCompanyInfo({ ...companyInfo, [name]: newValue });
  };

  // 4. Implement Save/Update/Create Logic
  const handleSave = async () => {
    setError(null);
    // Basic validation check
    if (!companyInfo.company_name || !companyInfo.tax_amount) {
      setError("Company Name and Tax Amount are required.");
      return;
    }

    try {
      if (isNewRecord) {
        // Use POST for initial creation
        await createCompanyInfo(companyInfo);
        alert("Company Info created successfully!");
      } else {
        // Use PUT for subsequent updates
        await updateCompanyInfo(companyInfo);
        alert("Company Info updated successfully!");
      }
      setIsEditing(false);
      // Optionally, re-fetch to ensure data is correct after saving (or just update state)
      // loadCompanyInfo();
      setIsNewRecord(false); // Now that it's saved, it's no longer 'new'
    } catch (err) {
      setError(`Save failed: ${err.message}`);
    }
  };

  // --- Helper function to cancel editing and revert to fetched data ---
  const handleCancel = () => {
    // Re-load the data from the server or simply reset the form
    setIsLoading(true);
    // This re-runs the useEffect hook to fetch fresh data
    // For simplicity, we'll just toggle editing off and rely on the next fetch
    setIsEditing(false);
  };

  if (isLoading) {
    return <div className="max-w-xl">Loading company information...</div>;
  }

  if (error && !isNewRecord) {
    // Display error, but allow user to create if it's the 'new record' error
    return <div className="max-w-xl text-red-600">{error}</div>;
  }

  return (
    <div className="max-w-xl">
      <h2 className="text-xl font-bold mb-4">Company Info Settings</h2>

      {error && (
        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          {error}
        </div>
      )}

      {!isEditing && !isNewRecord ? (
        <div className="space-y-2">
          <p>
            <span className="font-semibold">Company Name:</span>{" "}
            {companyInfo.company_name}
          </p>
          <p>
            <span className="font-semibold">Address:</span>{" "}
            {companyInfo.address}
          </p>
          <p>
            <span className="font-semibold">Telephone:</span>{" "}
            {companyInfo.telephone_number}
          </p>
          <p>
            <span className="font-semibold">TIN Number:</span>{" "}
            {companyInfo.tin_number}
          </p>
          <p>
            <span className="font-semibold">Tax Rate:</span>{" "}
            {companyInfo.tax_amount
              ? (companyInfo.tax_amount * 100).toFixed(1)
              : "0.0"}
            %
          </p>
          <button
            onClick={() => setIsEditing(true)}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Edit Information
          </button>
        </div>
      ) : (
        <div className="space-y-4 p-4 border rounded shadow">
          {isNewRecord && (
            <p className="p-2 bg-yellow-100 text-yellow-800 rounded">
              **No company record found. Please fill out the details to create
              the initial settings.**
            </p>
          )}
          {/* INPUTS FOR EDITING */}
          {/* Company Name */}
          <div>
            <label className="block font-semibold mb-1">Company Name</label>
            <input
              type="text"
              name="company_name"
              value={companyInfo.company_name}
              onChange={handleChange}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          {/* Address */}
          <div>
            <label className="block font-semibold mb-1">Address</label>
            <input
              type="text"
              name="address"
              value={companyInfo.address}
              onChange={handleChange}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          {/* Telephone Number */}
          <div>
            <label className="block font-semibold mb-1">Telephone Number</label>
            <input
              type="text"
              name="telephone_number"
              value={companyInfo.telephone_number}
              onChange={handleChange}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          {/* TIN Number */}
          <div>
            <label className="block font-semibold mb-1">TIN Number</label>
            <input
              type="text"
              name="tin_number"
              value={companyInfo.tin_number}
              onChange={handleChange}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          {/* Tax Amount */}
          <div>
            <label className="block font-semibold mb-1">Tax Rate (%)</label>
            <input
              type="number"
              step="0.001" // Allows for precise tax rates (e.g., 5.5%)
              name="tax_amount"
              // Display as percentage, but store as decimal
              value={companyInfo.tax_amount * 100}
              onChange={(e) =>
                handleChange({
                  target: {
                    name: "tax_amount",
                    value: e.target.value / 100, // Convert % back to decimal for state
                    type: "number",
                  },
                })
              }
              className="w-full border rounded px-3 py-2"
            />
          </div>

          {/* Buttons */}
          <div className="flex space-x-2">
            <button
              onClick={handleSave}
              className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
            >
              {isNewRecord ? "Create Information" : "Save Changes"}
            </button>
            {!isNewRecord && (
              <button
                onClick={handleCancel}
                className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
