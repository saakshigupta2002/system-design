"use client";

import { useEffect, useState } from "react";

const MOBILE_MAX = 1023; // matches Tailwind's `lg` breakpoint

/**
 * Returns `true` when the viewport is narrower than the `lg` breakpoint (1024px).
 * Below this the three-pane desktop layout is too cramped, so we use the mobile
 * drawer layout. SSR-safe: returns `false` on the server; updates after mount.
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${MOBILE_MAX}px)`);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return isMobile;
}
