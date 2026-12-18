import { useEffect, useState } from "react";

/** The app router lives in App.jsx (history.pushState). Pages that need the
 *  query string subscribe here instead of reading window.location once. */
export const NAVIGATE_EVENT = "edura:navigate";

export function currentSearch() {
  try {
    return new URLSearchParams(window.location.search);
  } catch {
    return new URLSearchParams();
  }
}

export function useRouteSearch() {
  const [search, setSearch] = useState(() => currentSearch());
  useEffect(() => {
    const sync = () => setSearch(currentSearch());
    window.addEventListener(NAVIGATE_EVENT, sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener(NAVIGATE_EVENT, sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);
  return search;
}
