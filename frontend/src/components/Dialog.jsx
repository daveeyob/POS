// src/components/Dialog.jsx
export default function Dialog({
  isOpen,
  title,
  message,
  onConfirm,
  onCancel,
  confirmText = "Confirm",
  cancelText = "Cancel",
  type = "default", // 'confirm', 'error', 'info', etc.
  children, // allow custom JSX inside dialog body
}) {
  if (!isOpen) return null;

  const headerClass =
    type === "error"
      ? "text-red-700 bg-red-100"
      : "text-indigo-700 bg-indigo-50";
  const confirmButtonClass =
    type === "error"
      ? "bg-red-600 hover:bg-red-700"
      : "bg-cyan-600 hover:bg-cyan-700";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900 bg-opacity-70 backdrop-blur-sm transition-opacity duration-300">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 p-0 transform transition-all duration-300 scale-100">
        <div className={`px-6 py-4 rounded-t-xl ${headerClass}`}>
          <h3 className="text-xl font-bold">{title}</h3>
        </div>

        <div className="p-6">
          {message && (
            <p className="text-gray-700 whitespace-pre-wrap">{message}</p>
          )}
          {children}
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex justify-end space-x-3 rounded-b-xl">
          {onCancel && (
            <button
              onClick={onCancel}
              className="px-4 py-2 text-gray-700 font-semibold rounded-lg border border-gray-300 hover:bg-gray-100 transition duration-150"
            >
              {cancelText}
            </button>
          )}
          {onConfirm && (
            <button
              onClick={onConfirm}
              className={`px-4 py-2 text-white font-bold rounded-lg transition duration-150 shadow-md ${confirmButtonClass}`}
            >
              {confirmText}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
