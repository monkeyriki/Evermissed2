"use client";

import { createContext, useContext, type ReactNode } from "react";
import {
  DEFAULT_MEMORIAL_CATEGORY_LABELS,
  type MemorialCategoryLabels
} from "@/lib/memorialTypeLabels";

const MemorialCategoryLabelsContext = createContext<MemorialCategoryLabels>(
  DEFAULT_MEMORIAL_CATEGORY_LABELS
);

export function MemorialCategoryLabelsProvider({
  value,
  children
}: {
  value: MemorialCategoryLabels;
  children: ReactNode;
}) {
  return (
    <MemorialCategoryLabelsContext.Provider value={value}>
      {children}
    </MemorialCategoryLabelsContext.Provider>
  );
}

export function useMemorialCategoryLabels(): MemorialCategoryLabels {
  return useContext(MemorialCategoryLabelsContext);
}
