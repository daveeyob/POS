// src/components/ItemsManagementTab.jsx

import { useState, useEffect } from "react";
import {
  fetchAllItems,
  createItem,
  updateItem,
  deleteItem,
  fetchAllCategories,
  createCategory,
  fetchItemTypes,
} from "../services/apiService";

// Helper to create clean item object for dialog
const getInitialItemState = (item = {}) => ({
  id: item.id || null,
  name: item.name || "",
  price: item.price !== undefined ? String(item.price) : "",
  img: item.image_url || "",
  category_id: item.category_id || null,
  item_type_id: item.item_type_id ? Number(item.item_type_id) : null, // ensure number
});

export default function ItemsManagementTab() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [itemTypes, setItemTypes] = useState([]);
  const [error, setError] = useState(null);

  const [newCategoryName, setNewCategoryName] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [showAddItemDialog, setShowAddItemDialog] = useState(false);

  const [editingItem, setEditingItem] = useState(null);
  const [dialogItemData, setDialogItemData] = useState(getInitialItemState());

  // Confirmation dialog state
  const [confirmDelete, setConfirmDelete] = useState({
    show: false,
    itemId: null,
    itemName: "",
  });

  const selectedCategory = categories.find(
    (cat) => cat.id === selectedCategoryId
  );
  const selectedCategoryName = selectedCategory ? selectedCategory.name : "";

  // Fetch all data
  const fetchAndProcessData = async () => {
    setError(null);
    try {
      const [fetchedCategories, fetchedItems, fetchedItemTypes] =
        await Promise.all([
          fetchAllCategories(),
          fetchAllItems(),
          fetchItemTypes(),
        ]);

      setCategories(fetchedCategories);
      setItems(fetchedItems);
      setItemTypes(fetchedItemTypes);

      if (fetchedCategories.length > 0) {
        if (
          !selectedCategoryId ||
          !fetchedCategories.some((c) => c.id === selectedCategoryId)
        ) {
          setSelectedCategoryId(fetchedCategories[0].id);
        }
      } else {
        setSelectedCategoryId(null);
      }
    } catch (e) {
      console.error(e);
      setError(`Failed to load data: ${e.message}`);
    }
  };

  useEffect(() => {
    fetchAndProcessData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Handlers ---
  const handleAddCategory = async () => {
    setError(null);
    const trimmedName = newCategoryName.trim();
    if (trimmedName) {
      try {
        await createCategory(trimmedName);
        await fetchAndProcessData();
        setNewCategoryName("");
      } catch (e) {
        setError(`Error adding category: ${e.message}`);
      }
    }
  };

  const handleSaveItem = async () => {
    setError(null);

    const { name, price, item_type_id } = dialogItemData;

    if (!name || !price || !selectedCategoryId || !item_type_id) {
      setError("Name, price, category, and item type must be set.");
      return;
    }

    const priceValue = parseFloat(price);
    if (isNaN(priceValue)) {
      setError("Price must be a valid number.");
      return;
    }

    const itemPayload = {
      name,
      price: priceValue,
      category_id: selectedCategoryId,
      item_type_id,
      description: "",
      image_url: dialogItemData.img,
    };

    try {
      if (editingItem) {
        await updateItem(editingItem.id, itemPayload);
      } else {
        await createItem(itemPayload);
      }

      await fetchAndProcessData();

      setDialogItemData(getInitialItemState());
      setEditingItem(null);
      setShowAddItemDialog(false);
    } catch (e) {
      setError(`Error saving item: ${e.message}`);
    }
  };

  const initiateDelete = (itemId, itemName) => {
    setConfirmDelete({
      show: true,
      itemId,
      itemName,
    });
  };

  const executeDelete = async () => {
    setError(null);
    const { itemId } = confirmDelete;
    setConfirmDelete({ show: false, itemId: null, itemName: "" });

    if (itemId === null) return;
    try {
      await deleteItem(itemId);
      await fetchAndProcessData();
    } catch (e) {
      setError(`Error deleting item: ${e.message}`);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) =>
        setDialogItemData({ ...dialogItemData, img: ev.target.result });
      reader.readAsDataURL(file);
    }
  };

  const startEditItem = (item) => {
    setEditingItem(item);
    setDialogItemData(getInitialItemState(item));
    setShowAddItemDialog(true);
  };

  const closeDialog = () => {
    setShowAddItemDialog(false);
    setEditingItem(null);
    setDialogItemData(getInitialItemState());
  };

  const itemsToDisplay = items.filter(
    (item) => item.category_id === selectedCategoryId
  );

  // --- Render ---
  return (
    <div>
      <h2 className="text-xl font-bold mb-4">Items Management</h2>
      {error && (
        <div className="bg-red-100 text-red-700 p-2 mb-4 rounded">{error}</div>
      )}

      {/* Add category input/button */}
      <div className="mb-4 flex space-x-2 items-center">
        <input
          type="text"
          value={newCategoryName}
          onChange={(e) => setNewCategoryName(e.target.value)}
          className="border px-2 py-1 rounded"
          placeholder="New category name"
        />
        <button
          onClick={handleAddCategory}
          className="px-3 py-1 bg-green-500 text-white rounded hover:bg-green-600"
        >
          Add Category
        </button>
      </div>

      {/* Category buttons */}
      <div className="flex space-x-2 mb-4">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategoryId(cat.id)}
            className={`px-3 py-1 rounded ${
              selectedCategoryId === cat.id
                ? "bg-blue-500 text-white"
                : "bg-gray-200"
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Items grid + Add Item button */}
      {selectedCategory && (
        <div>
          <div className="flex justify-between items-center mb-2">
            <button
              onClick={() => {
                setEditingItem(null);
                setDialogItemData(getInitialItemState());
                setShowAddItemDialog(true);
              }}
              className="px-3 py-1 bg-green-500 text-white rounded hover:bg-green-600"
            >
              Add Item
            </button>
            <h3 className="font-bold">
              {selectedCategoryName} Items ({itemsToDisplay.length})
            </h3>
          </div>

          <div className="grid grid-cols-4 gap-4">
            {itemsToDisplay.map((item) => (
              <div
                key={item.id}
                className="bg-white p-2 rounded shadow flex flex-col items-center"
              >
                {item.image_url && (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="w-16 h-16 object-cover mb-1"
                  />
                )}
                <p className="font-semibold text-sm">{item.name}</p>
                <p className="text-xs">${item.price}</p>
                <p className="text-xs text-gray-500">
                  {item.item_type_name || "No type"}
                </p>

                <div className="flex space-x-2 mt-2">
                  <button
                    onClick={() => startEditItem(item)}
                    className="text-xs px-2 py-1 bg-yellow-500 text-white rounded hover:bg-yellow-600"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => initiateDelete(item.id, item.name)}
                    className="text-xs px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
            {itemsToDisplay.length === 0 && (
              <p className="text-gray-500 col-span-4">
                No items found in this category. Click 'Add Item' to create one.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Add/Edit Item Dialog */}
      {showAddItemDialog && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded w-96">
            <h3 className="text-lg font-bold mb-4">
              {editingItem
                ? `Edit Item: ${editingItem.name}`
                : `Add New Item to ${selectedCategoryName}`}
            </h3>

            {/* Input fields */}
            <input
              type="text"
              placeholder="Item name"
              className="w-full border px-3 py-2 rounded mb-2"
              value={dialogItemData.name}
              onChange={(e) =>
                setDialogItemData({ ...dialogItemData, name: e.target.value })
              }
            />
            <input
              type="number"
              placeholder="Price (e.g., 5.99)"
              className="w-full border px-3 py-2 rounded mb-2"
              value={dialogItemData.price}
              onChange={(e) =>
                setDialogItemData({ ...dialogItemData, price: e.target.value })
              }
            />

            {/* Item Type Dropdown */}
            <select
              className="w-full border px-3 py-2 rounded mb-2"
              value={dialogItemData.item_type_id || ""}
              onChange={(e) =>
                setDialogItemData({
                  ...dialogItemData,
                  item_type_id: parseInt(e.target.value),
                })
              }
            >
              <option value="">Select Item Type</option>
              {itemTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.type_name}
                </option>
              ))}
            </select>

            <input
              type="file"
              accept="image/*"
              className="w-full border px-3 py-2 rounded mb-2"
              onChange={handleFileChange}
            />

            {dialogItemData.img && (
              <img
                src={dialogItemData.img}
                alt="preview"
                className="w-20 h-20 mb-2 object-cover"
              />
            )}

            <div className="flex justify-end space-x-2 mt-2">
              <button
                onClick={closeDialog}
                className="px-3 py-1 bg-gray-300 rounded hover:bg-gray-400"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveItem}
                className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600"
              >
                {editingItem ? "Save Changes" : "Add Item"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmDelete.show && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded shadow-lg w-80">
            <h3 className="text-lg font-bold mb-3 text-red-600">
              Confirm Deletion
            </h3>
            <p className="mb-4">
              Are you sure you want to delete the item:
              <span className="font-semibold"> "{confirmDelete.itemName}"</span>
              ? This action cannot be undone.
            </p>
            <div className="flex justify-end space-x-3">
              <button
                onClick={() =>
                  setConfirmDelete({ show: false, itemId: null, itemName: "" })
                }
                className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
              >
                Cancel
              </button>
              <button
                onClick={executeDelete}
                className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
