// src/components/CategoryTabs.jsx (READY)

export default function CategoryTabs({
  categories,
  selectedCategory,
  onCategorySelect,
}) {
  return (
    // Container for the scrollable tabs
    <div className="w-full overflow-x-auto whitespace-nowrap py-3 px-1 scrollbar-thin bg-white border-b border-gray-200 shadow-sm">
      {" "}
      <div className="flex space-x-3">
        {/* "All Items" Category Button - Selects NULL ID */}{" "}
        <button
          onClick={() => onCategorySelect(null)}
          className={`
      px-5 py-2 text-sm font-semibold rounded-full transition duration-150 whitespace-nowrap
      ${
        selectedCategory === null
          ? "bg-indigo-600 text-white shadow-lg transform scale-105"
          : "bg-gray-100 text-indigo-700 hover:bg-indigo-50"
      }
     `}
        >
          All Items{" "}
        </button>
        {/* Dynamic Category Buttons */}{" "}
        {categories.map((category) => (
          <button
            key={category.id} // Selects the category ID (integer)
            onClick={() => onCategorySelect(category.id)}
            className={`
       px-5 py-2 text-sm font-semibold rounded-full transition duration-150 whitespace-nowrap
       ${
         selectedCategory === category.id
           ? "bg-indigo-600 text-white shadow-lg transform scale-105"
           : "bg-gray-100 text-indigo-700 hover:bg-indigo-50"
       }
      `}
          >
            {category.name}{" "}
          </button>
        ))}{" "}
      </div>{" "}
    </div>
  );
}
