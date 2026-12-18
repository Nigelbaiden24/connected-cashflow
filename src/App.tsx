// FlowPulse has no public pages or customer log-in (removed 2026-12-18). What runs here is the owner's admin, opened on its own
// or inside RecRoute at /app/flowpulse. Every other address sends visitors to the opportunities on the Stanford Berkswell site.
import { lazy, Suspense, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { EmbedBridge } from "@/components/EmbedBridge";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PARENT_URL } from "@/lib/brand";
import { isEmbedded, isLovablePreview } from "@/lib/embed";
import { isNativeApp } from "@/lib/native";

const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminNews = lazy(() => import("./pages/admin/News"));

const PageLoader = () => (
  <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label="Loading">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
  </div>
);

const OPPORTUNITIES_URL = `${PARENT_URL}/opportunities`;

/** Any address that is not the admin. Visitors go to Stanford Berkswell; RecRoute, the editor preview and the app open the admin. */
function Elsewhere() {
  const toAdmin = isEmbedded || isLovablePreview || isNativeApp;
  useEffect(() => { if (!toAdmin) window.location.replace(OPPORTUNITIES_URL); }, [toAdmin]);
  if (toAdmin) return <Navigate to="/admin" replace />;
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <p>Opportunities are now on the Stanford Berkswell site. <a className="underline" href={OPPORTUNITIES_URL}>Go to opportunities</a></p>
    </main>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
      refetchOnMount: false,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <TooltipProvider>
        <EmbedBridge />
        <Toaster />
        <Sonner />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/news" element={<AdminNews />} />
            <Route path="*" element={<Elsewhere />} />
          </Routes>
        </Suspense>
      </TooltipProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
