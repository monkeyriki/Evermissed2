"use client";

import { useEffect, useRef } from "react";

type AdSenseSlotProps = {
  html: string;
  className?: string;
};

function injectMarkupAndScripts(container: HTMLDivElement, trimmed: string) {
  container.innerHTML = "";
  const tpl = document.createElement("template");
  tpl.innerHTML = trimmed;
  const scripts = Array.from(tpl.content.querySelectorAll("script"));
  for (const s of scripts) {
    s.remove();
  }
  container.appendChild(tpl.content.cloneNode(true));
  for (const old of scripts) {
    const s = document.createElement("script");
    for (const attr of old.attributes) {
      s.setAttribute(attr.name, attr.value);
    }
    if (old.textContent) {
      if (old.hasAttribute("src")) {
        s.textContent = old.textContent;
      } else {
        s.textContent = `try {\n${old.textContent}\n} catch (e) {\n  console.warn("[AdSenseSlot]", e);\n}`;
      }
    }
    container.appendChild(s);
  }
}

/**
 * Injects admin-pasted AdSense (or similar) markup and runs inline/external scripts.
 * Defers injection until the container has a non-zero width to avoid
 * TagError: No slot size for availableWidth=0 (layout / loading / flex).
 */
export function AdSenseSlot({ html, className = "" }: AdSenseSlotProps) {
  const ref = useRef<HTMLDivElement>(null);
  const injectedHtmlRef = useRef<string | null>(null);

  useEffect(() => {
    const trimmed = html.trim();
    if (!trimmed) {
      injectedHtmlRef.current = null;
      const node = ref.current;
      if (node) node.innerHTML = "";
      return;
    }

    injectedHtmlRef.current = null;

    const el = ref.current;
    if (!el) return;

    let cancelled = false;

    const tryInject = () => {
      if (cancelled) return;
      const node = ref.current;
      if (!node) return;

      const w = node.clientWidth;
      if (w <= 0) return;

      if (injectedHtmlRef.current === trimmed) return;

      try {
        injectMarkupAndScripts(node, trimmed);
        injectedHtmlRef.current = trimmed;
      } catch (e) {
        console.warn("[AdSenseSlot] inject failed", e);
      }
    };

    const scheduleTry = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => tryInject());
      });
    };

    const ro = new ResizeObserver(() => {
      scheduleTry();
    });

    ro.observe(el);
    scheduleTry();

    const t = window.setTimeout(scheduleTry, 100);

    return () => {
      cancelled = true;
      ro.disconnect();
      window.clearTimeout(t);
    };
  }, [html]);

  if (!html.trim()) return null;

  return (
    <div
      ref={ref}
      className={`flex min-h-[100px] w-full min-w-[min(100%,320px)] max-w-full justify-center overflow-x-auto ${className}`.trim()}
      data-ad-slot="1"
      aria-label="Advertisement"
    />
  );
}
