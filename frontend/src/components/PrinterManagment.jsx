import { useState, useEffect } from "react";
import {
  fetchItemTypes,
  createItemType,
  updateItemType,
  deleteItemType,
  fetchPrinters,
  fetchLocalPrinters,
  createPrinter,
  updatePrinter,
  deletePrinter,
  fetchPrinterItemTypes,
  assignItemTypeToPrinter,
  deletePrinterItemType,
} from "../services/apiService";

export default function PrinterManagement() {
  /* ================= ITEM TYPES ================= */
  const [itemTypes, setItemTypes] = useState([]);
  const [newItemTypeName, setNewItemTypeName] = useState("");
  const [newItemTypeDesc, setNewItemTypeDesc] = useState("");
  const [editingItemType, setEditingItemType] = useState(null);

  /* ================= PRINTERS ================= */
  const [localPrinters, setLocalPrinters] = useState([]);
  const [printers, setPrinters] = useState([]);
  const [newPrinterName, setNewPrinterName] = useState("");
  const [newPrinterPath, setNewPrinterPath] = useState("");
  const [newPrinterNotes, setNewPrinterNotes] = useState("");
  const [editingPrinter, setEditingPrinter] = useState(null);

  /* ================= MAPPINGS ================= */
  const [mappings, setMappings] = useState([]);
  const [selectedPrinter, setSelectedPrinter] = useState("");
  const [selectedItemTypeIds, setSelectedItemTypeIds] = useState([]);
  const [printPrice, setPrintPrice] = useState(false);
  const [printTax, setPrintTax] = useState(false);
  const [editingMapping, setEditingMapping] = useState(null);

  /* ================= LOAD DATA ================= */
  const loadData = async () => {
    try {
      const items = await fetchItemTypes();
      const printersRes = await fetchPrinters();
      const mappingRes = await fetchPrinterItemTypes();

      setItemTypes(items || []);
      setPrinters(printersRes || []);
      setMappings(mappingRes || []);
    } catch (err) {
      console.error("Load error:", err);
    }
  };

  useEffect(() => {
    loadData();
    fetchLocalPrinters().then(setLocalPrinters).catch(console.error);
  }, []);

  /* ================= ITEM TYPE CRUD ================= */
  const handleAddItemType = async () => {
    if (!newItemTypeName) return alert("Name required");
    await createItemType({
      type_name: newItemTypeName,
      description: newItemTypeDesc,
    });
    setNewItemTypeName("");
    setNewItemTypeDesc("");
    loadData();
  };

  const handleUpdateItemType = async () => {
    if (!editingItemType) return;
    await updateItemType(editingItemType.id, {
      type_name: editingItemType.type_name,
      description: editingItemType.description,
    });
    setEditingItemType(null);
    loadData();
  };

  const handleDeleteItemType = async (id) => {
    if (!confirm("Delete this item type?")) return;
    await deleteItemType(id);
    loadData();
  };

  /* ================= PRINTER CRUD ================= */
  const handleAddPrinter = async () => {
    if (!newPrinterName || !newPrinterPath)
      return alert("Logical name and device printer required");
    await createPrinter({
      logical_name: newPrinterName,
      device_path: newPrinterPath,
      notes: newPrinterNotes,
    });
    setNewPrinterName("");
    setNewPrinterPath("");
    setNewPrinterNotes("");
    loadData();
  };

  const handleUpdatePrinter = async () => {
    if (!editingPrinter) return;
    await updatePrinter(editingPrinter.id, {
      logical_name: editingPrinter.logical_name,
      device_path: editingPrinter.device_path,
      notes: editingPrinter.notes,
    });
    setEditingPrinter(null);
    loadData();
  };

  const handleDeletePrinter = async (id) => {
    if (!confirm("Delete this printer?")) return;
    await deletePrinter(id);
    loadData();
  };

  /* ================= MAPPING ================= */
  const toggleItemType = (id) => {
    setSelectedItemTypeIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleAssignMapping = async () => {
    if (!selectedPrinter || selectedItemTypeIds.length === 0)
      return alert("Select printer and item types");
    try {
      await assignItemTypeToPrinter({
        printer_id: Number(selectedPrinter),
        item_type_ids: selectedItemTypeIds,
        print_price: printPrice,
        print_tax: printTax,
      });
      setSelectedPrinter("");
      setSelectedItemTypeIds([]);
      setPrintPrice(false);
      setPrintTax(false);
      loadData();
    } catch (err) {
      console.error("Assign error:", err);
      alert(err.message || "Failed to assign printer to item types");
    }
  };

  const handleDeleteMapping = async (id) => {
    if (!confirm("Remove this mapping?")) return;
    await deletePrinterItemType(id);
    loadData();
  };

  /* ================= UI ================= */
  return (
    <div className="p-4 space-y-8">
      {/* ITEM TYPES */}
      <section className="border p-4 rounded shadow">
        <h2 className="text-xl font-bold mb-3">Item Types</h2>
        <div className="flex gap-2 mb-3">
          <input
            className="border rounded px-2 py-1 flex-1"
            placeholder="Type name"
            value={newItemTypeName}
            onChange={(e) => setNewItemTypeName(e.target.value)}
          />
          <input
            className="border rounded px-2 py-1 flex-1"
            placeholder="Description"
            value={newItemTypeDesc}
            onChange={(e) => setNewItemTypeDesc(e.target.value)}
          />
          <button className="btn btn-primary" onClick={handleAddItemType}>
            Add
          </button>
        </div>

        {itemTypes.map((t) => (
          <div key={t.id} className="flex justify-between items-center mb-1">
            {editingItemType?.id === t.id ? (
              <>
                <input
                  className="border px-2 py-1 flex-1"
                  value={editingItemType.type_name}
                  onChange={(e) =>
                    setEditingItemType({
                      ...editingItemType,
                      type_name: e.target.value,
                    })
                  }
                />
                <input
                  className="border px-2 py-1 flex-1"
                  value={editingItemType.description}
                  onChange={(e) =>
                    setEditingItemType({
                      ...editingItemType,
                      description: e.target.value,
                    })
                  }
                />
                <button
                  className="btn btn-sm btn-success"
                  onClick={handleUpdateItemType}
                >
                  Save
                </button>
                <button
                  className="btn btn-sm btn-secondary"
                  onClick={() => setEditingItemType(null)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                <span>
                  {t.type_name} — {t.description}
                </span>
                <div className="flex gap-2">
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => setEditingItemType(t)}
                  >
                    Edit
                  </button>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => handleDeleteItemType(t.id)}
                  >
                    Delete
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
      </section>

      {/* PRINTERS */}
      <section className="border p-4 rounded shadow">
        <h2 className="text-xl font-bold mb-3">Printers</h2>
        <div className="grid grid-cols-4 gap-2 mb-3">
          <input
            className="border rounded px-2 py-1"
            placeholder="Logical name"
            value={newPrinterName}
            onChange={(e) => setNewPrinterName(e.target.value)}
          />
          <select
            className="border rounded px-2 py-1"
            value={newPrinterPath}
            onChange={(e) => setNewPrinterPath(e.target.value)}
          >
            <option value="">Select system printer</option>
            {localPrinters.map((p, i) => (
              <option key={i} value={p}>
                {p}
              </option>
            ))}
          </select>
          <input
            className="border rounded px-2 py-1"
            placeholder="Notes"
            value={newPrinterNotes}
            onChange={(e) => setNewPrinterNotes(e.target.value)}
          />
          <button className="btn btn-primary" onClick={handleAddPrinter}>
            Add
          </button>
        </div>

        {printers.map((p) => (
          <div key={p.id} className="flex justify-between items-center mb-1">
            {editingPrinter?.id === p.id ? (
              <>
                <input
                  className="border px-2 py-1 flex-1"
                  value={editingPrinter.logical_name}
                  onChange={(e) =>
                    setEditingPrinter({
                      ...editingPrinter,
                      logical_name: e.target.value,
                    })
                  }
                />
                <input
                  className="border px-2 py-1 flex-1"
                  value={editingPrinter.device_path}
                  onChange={(e) =>
                    setEditingPrinter({
                      ...editingPrinter,
                      device_path: e.target.value,
                    })
                  }
                />
                <input
                  className="border px-2 py-1 flex-1"
                  value={editingPrinter.notes}
                  onChange={(e) =>
                    setEditingPrinter({
                      ...editingPrinter,
                      notes: e.target.value,
                    })
                  }
                />
                <button
                  className="btn btn-sm btn-success"
                  onClick={handleUpdatePrinter}
                >
                  Save
                </button>
                <button
                  className="btn btn-sm btn-secondary"
                  onClick={() => setEditingPrinter(null)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                <span>
                  <strong>{p.logical_name}</strong> → {p.device_path}{" "}
                  {p.notes && `(${p.notes})`}
                </span>
                <div className="flex gap-2">
                  {/* <button
                    className="btn btn-sm btn-primary"
                    onClick={() => setEditingPrinter(p)}
                  >
                    Edit
                  </button> */}
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => handleDeletePrinter(p.id)}
                  >
                    Delete
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
      </section>

      {/* MAPPINGS */}
      <section className="border p-4 rounded shadow">
        <h2 className="text-xl font-bold mb-3">Printer ↔ Item Types</h2>

        {editingMapping ? (
          <div className="flex flex-col gap-2 mb-3">
            <select
              className="border rounded px-2 py-1"
              value={editingMapping.printer_id}
              onChange={(e) =>
                setEditingMapping({
                  ...editingMapping,
                  printer_id: Number(e.target.value),
                })
              }
            >
              {printers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.logical_name}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap gap-2">
              {itemTypes.map((t) => (
                <label key={t.id} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={editingMapping.item_type_ids.includes(t.id)}
                    onChange={() => {
                      const ids = editingMapping.item_type_ids.includes(t.id)
                        ? editingMapping.item_type_ids.filter((i) => i !== t.id)
                        : [...editingMapping.item_type_ids, t.id];
                      setEditingMapping({
                        ...editingMapping,
                        item_type_ids: ids,
                      });
                    }}
                  />
                  {t.type_name}
                </label>
              ))}
            </div>

            <div className="flex gap-4">
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={editingMapping.print_price}
                  onChange={() =>
                    setEditingMapping({
                      ...editingMapping,
                      print_price: !editingMapping.print_price,
                    })
                  }
                />
                Print Price
              </label>
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={editingMapping.print_tax}
                  onChange={() =>
                    setEditingMapping({
                      ...editingMapping,
                      print_tax: !editingMapping.print_tax,
                    })
                  }
                />
                Print Tax
              </label>
            </div>

            <div className="flex gap-2">
              <button
                className="btn btn-sm btn-success"
                onClick={handleAssignMapping}
              >
                Save
              </button>
              <button
                className="btn btn-sm btn-secondary"
                onClick={() => setEditingMapping(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 mb-3">
            <select
              className="border rounded px-2 py-1"
              value={selectedPrinter}
              onChange={(e) => setSelectedPrinter(e.target.value)}
            >
              <option value="">Select printer</option>
              {printers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.logical_name}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap gap-2">
              {itemTypes.map((t) => (
                <label key={t.id} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={selectedItemTypeIds.includes(t.id)}
                    onChange={() => toggleItemType(t.id)}
                  />
                  {t.type_name}
                </label>
              ))}
            </div>

            <div className="flex gap-4">
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={printPrice}
                  onChange={() => setPrintPrice((prev) => !prev)}
                />
                Print Price
              </label>
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={printTax}
                  onChange={() => setPrintTax((prev) => !prev)}
                />
                Print Tax
              </label>
            </div>

            <button
              className="btn btn-primary"
              disabled={!selectedPrinter || selectedItemTypeIds.length === 0}
              onClick={handleAssignMapping}
            >
              Assign
            </button>
          </div>
        )}

        {mappings.map((m) => (
          <div key={m.id} className="flex justify-between items-center mb-1">
            <span>
              {m.printer_name} → {m.item_type} {m.print_price ? "[Price]" : ""}{" "}
              {m.print_tax ? "[Tax]" : ""}
            </span>
            <div className="flex gap-2">
              {/* <button
                className="btn btn-sm btn-primary"
                onClick={() =>
                  setEditingMapping({ ...m, item_type_ids: [m.item_type_id] })
                }
              >
                Edit
              </button> */}
              <button
                className="btn btn-sm btn-danger"
                onClick={() => handleDeleteMapping(m.id)}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
