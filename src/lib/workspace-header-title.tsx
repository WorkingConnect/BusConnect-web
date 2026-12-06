"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

interface HeaderTitle {
  title: string;
  subtitle?: string;
}

interface Ctx {
  value: HeaderTitle | null;
  setValue: (v: HeaderTitle | null) => void;
}

const WorkspaceHeaderTitleContext = createContext<Ctx | null>(null);

/** Wraps the whole app (root layout) — the shared WorkspaceHeader and any
 *  individual page can both be mounted far apart in the tree, so a page
 *  publishing a title into the header needs a channel that isn't prop
 *  drilling through ConditionalHeader/children. */
export function WorkspaceHeaderTitleProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<HeaderTitle | null>(null);
  return (
    <WorkspaceHeaderTitleContext.Provider value={{ value, setValue }}>
      {children}
    </WorkspaceHeaderTitleContext.Provider>
  );
}

export function useWorkspaceHeaderTitle(): HeaderTitle | null {
  const ctx = useContext(WorkspaceHeaderTitleContext);
  return ctx?.value ?? null;
}

/**
 * Render this from a page to show its own title/subtitle on the left side
 * of the shared workspace header while mounted — clears itself on unmount,
 * so navigating to a page that doesn't render this one leaves the header
 * blank again rather than stuck on the last page's title.
 */
export function SetWorkspaceHeaderTitle({ title, subtitle }: HeaderTitle) {
  const ctx = useContext(WorkspaceHeaderTitleContext);
  useEffect(() => {
    if (!ctx) return;
    ctx.setValue({ title, subtitle });
    return () => ctx.setValue(null);
  }, [ctx, title, subtitle]);
  return null;
}
