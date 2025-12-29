import { useState } from "react";

export default function TaxSettingsTab() {
  const [tax, setTax] = useState(5); // default 5%

  return (
    <div className="space-y-4">
      <label className="block font-semibold">Tax Percentage (%)</label>
      <input
        type="number"
        value={tax}
        onChange={(e) => setTax(parseFloat(e.target.value))}
        className="border p-2 rounded w-32"
      />
      <button
        onClick={() => alert(`Tax set to ${tax}%`)}
        className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
      >
        Save
      </button>
    </div>
  );
}
