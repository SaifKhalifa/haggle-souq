import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type DesignMode = "classic" | "material";

const STORAGE_KEY = "haggle-souq:design-mode";

interface DesignModeContextValue {
  mode: DesignMode;
  setMode: (mode: DesignMode) => void;
  toggleMode: () => void;
}

const DesignModeContext = createContext<DesignModeContextValue | null>(null);

function loadStoredMode(): DesignMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === "material" ? "material" : "classic";
  } catch {
    return "classic";
  }
}

export function DesignModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<DesignMode>(loadStoredMode);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // localStorage can fail (private browsing, quota) — the choice just won't persist.
    }
  }, [mode]);

  function setMode(next: DesignMode) {
    setModeState(next);
  }

  function toggleMode() {
    setModeState((current) => (current === "classic" ? "material" : "classic"));
  }

  return (
    <DesignModeContext.Provider value={{ mode, setMode, toggleMode }}>
      {children}
    </DesignModeContext.Provider>
  );
}

export function useDesignMode(): DesignModeContextValue {
  const ctx = useContext(DesignModeContext);
  if (!ctx) {
    throw new Error("useDesignMode must be used within a DesignModeProvider");
  }
  return ctx;
}
