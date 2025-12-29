// src/components/ItemGrid.jsx

import React from "react";
import ItemCard from "./ItemCard";

/**
 * Renders a grid of item cards.
 * @param {object[]} props.items - Array of item objects (filtered by category).
 * @param {function} props.addItemToCart - Function to add the clicked item to the cart.
 */
export default function ItemGrid({ items, addItemToCart }) {
  if (!items || items.length === 0) {
    return (
      // High-contrast message area
      <div className="p-12 text-center text-xl text-gray-500 bg-white rounded-xl border-4 border-dashed border-indigo-200 mt-4 shadow-inner">
        <span className="block text-4xl mb-2">🤷‍♂️</span> No items found for this
        category.{" "}
      </div>
    );
  }

  return (
    // Adjusted to 5 columns for a typical POS feel, increased gap, added defined scroll style
    <div className="grid grid-cols-5 gap-5 p-2 mt-4 max-h-[75vh] overflow-y-auto scrollbar-thin">
      {" "}
      {items.map((item) => (
        <ItemCard key={item.id} item={item} onAddToCart={addItemToCart} />
      ))}{" "}
    </div>
  );
}
