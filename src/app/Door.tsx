import { useEffect, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { isNativeApp } from "@/lib/native";
import { isOldPage, newAddress } from "./addresses";

const Reopen = () => { useEffect(() => window.location.reload(), []); return null; };

/** In the app: an address it doesn't have. The older website's own pages are opened there; retired ones lead to the matching screen. */
export function Elsewhere() {
  const { pathname, search } = useLocation();
  return !isNativeApp && isOldPage(pathname, search) ? <Reopen /> : <Navigate to={newAddress(pathname, search)} replace />;
}
/** In the older website: any page that isn't one of its own belongs to the app. The address has already changed, so opening it again is enough. */
export function OldPagesOnly({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  return isOldPage(pathname, search) ? <>{children}</> : <Reopen />;
}
