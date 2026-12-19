import { Component, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

const OUT_OF_DATE = /dynamically imported module|module script failed|preload CSS/i, KEY = "page-reload-at";

/** After a new version is published, a page left open asks for files that no longer exist. Reloading once fetches the new version. */
function reloadOnce(error: unknown): boolean {
  if (!OUT_OF_DATE.test(String((error as Error)?.message ?? error))) return false;
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 60_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch { return false; }
  window.location.reload();
  return true;
}

class Boundary extends Component<{ page: string; children: ReactNode }, { failed: string | null }> {
  state = { failed: null as string | null };
  static getDerivedStateFromError() { return { failed: "" }; }
  componentDidCatch(error: unknown) {
    console.error("This page failed:", error);
    if (!reloadOnce(error)) this.setState({ failed: this.props.page });
  }
  componentDidUpdate(before: { page: string }) {
    // Going to another page clears the failure, so one broken page can't take the rest of the site with it.
    if (this.state.failed !== null && before.page !== this.props.page) this.setState({ failed: null });
  }
  render() {
    if (this.state.failed === null) return this.props.children;
    return (
      <div role="alert" className="mx-auto max-w-md px-4 py-32 text-center">
        <p className="text-lg font-semibold">This page couldn't be shown.</p>
        <p className="mt-2 text-sm opacity-75">Try again, or choose another page.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-5 rounded-lg border px-4 py-2 text-sm font-medium">Try again</button>
      </div>
    );
  }
}

/** Keeps a page that fails from taking everything around it down too. */
export function PageBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Boundary page={pathname}>{children}</Boundary>;
}
