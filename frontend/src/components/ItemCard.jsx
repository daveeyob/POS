// src/components/ItemCard.jsx (Animation Added, Quantity Check Removed)

export default function ItemCard({ item, onAddToCart }) {
  // Item quantity check is removed, all items are treated as available.
  const isAvailable = true;

  return (
    <div
      onClick={() => onAddToCart(item)} // Card Styling: Added active:scale and active:shadow-inner for click animation
      className={`
    bg-white rounded-xl shadow-lg border border-gray-100
    overflow-hidden cursor-pointer 
    transition-all duration-150 ease-out 
    hover:shadow-xl hover:scale-[1.03] hover:border-cyan-400
        active:scale-[0.98] active:shadow-inner active:bg-cyan-50 
   `}
    >
      {/* Item Image Placeholder */}{" "}
      <div className="h-28 w-full bg-gray-200 flex items-center justify-center">
        {" "}
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-gray-400 text-6xl">🛍️</span>
        )}{" "}
      </div>
      {/* Item Details */}{" "}
      <div className="p-3">
        {" "}
        <h3 className="text-md font-extrabold text-indigo-800 truncate mb-1">
          {item.name}{" "}
        </h3>
        {/* Price Tag - High Visibility */}{" "}
        <p className="text-2xl font-black text-cyan-600">
          ${parseFloat(item.price).toFixed(2)}{" "}
        </p>{" "}
        {/* Status Indicator (Simplified - shows 'In Stock' since we removed the check) */}{" "}
        <div className="mt-2 text-xs font-semibold">
          {" "}
          {isAvailable ? (
            <span className="text-green-600"></span>
          ) : (
            // This is fallback, but with isAvailable=true, it won't show
            <span className="text-red-600 font-bold">Error Check</span>
          )}{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
