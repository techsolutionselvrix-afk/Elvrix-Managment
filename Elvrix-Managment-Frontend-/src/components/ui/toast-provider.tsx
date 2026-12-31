"use client";
import { createContext, useContext, useState, useEffect } from "react";
import { X } from "lucide-react";
const Context = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(Context);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, set] = useState<{ message: string } | null>(null);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => set(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  return (
    <Context.Provider value={(message) => set({ message })}>
      {children}
      <div
        role="status"
        className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] lg:bottom-5 right-5 left-5 sm:left-auto z-50"
      >
        {toast && (
          <div className="flex items-center gap-4 rounded-control border border-cyan/40 bg-surface shadow-xl pl-4">
            {toast.message}
            <button
              aria-label="Dismiss"
              className="grid size-11 place-items-center"
              onClick={() => set(null)}
            >
              <X size={18} />
            </button>
          </div>
        )}
      </div>
    </Context.Provider>
  );
}
