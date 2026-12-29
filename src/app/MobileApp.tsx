import "./app.css";
import { lazy, Suspense, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { OfflineBanner } from "@/components/native/NativeShell";
import { PageBoundary } from "@/components/PageBoundary";
import { Toaster } from "@/components/ui/sonner";
import { AppShell } from "./AppShell";
import { Elsewhere } from "./Door";
import { BASE, HostBridge, InstallPrompt, PushBridge } from "./host";
import Home from "./pages/Home";
import Market from "./pages/Market";
import Learn, { GuidePage } from "./pages/Learn";
import Account, { DeleteAccount, Notifications, Privacy, Risk, Terms } from "./pages/Account";
import { Members, ResetPassword, SignInPage } from "./pages/SignIn";
import { SessionProvider } from "./session";
import { Loading, Screen } from "./ui";

const StopAlerts = lazy(() => import("./pages/StopAlerts"));
const Signals = lazy(() => import("./pages/Signals"));
const CryptoCoin = lazy(() => import("@/alerts/CryptoCoin"));
const CryptoAlertSettings = lazy(() => import("@/alerts/CryptoAlertSettings"));
const Reports = lazy(() => import("./pages/Reports"));

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, gcTime: 30 * 60_000, refetchOnReconnect: true, retry: 1 } } });
const Private = ({ children }: { children: ReactNode }) => <Members><Suspense fallback={<Screen><Loading /></Screen>}>{children}</Suspense></Members>;
/** Links in older notifications and emails use the website's addresses. */
const Old = ({ to }: { to: string }) => <Navigate to={to + useLocation().search} replace />;

/** FlowPulse for members, on every device. The older website's remaining pages (see addresses.ts) are deliberately not part of it. */
export default function MobileApp() {
  return (
    <QueryClientProvider client={client}>
      <BrowserRouter basename={BASE}>
        <SessionProvider>
          <Toaster theme="dark" position="top-center" />
          <OfflineBanner />
          <PushBridge />
          <HostBridge />
          <InstallPrompt />
          <PageBoundary>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/" element={<Home />} />
                <Route path="/market/:id" element={<Market />} />
                <Route path="/sign-in" element={<SignInPage />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/investor/crypto-alerts" element={<Private><Signals /></Private>} />
                <Route path="/investor/crypto-alerts/settings" element={<Private><CryptoAlertSettings /></Private>} />
                <Route path="/investor/crypto-alerts/:asset" element={<Private><CryptoCoin /></Private>} />
                <Route path="/investor/crypto-research" element={<Private><Reports /></Private>} />
                <Route path="/investor/stock-research" element={<Old to="/investor/crypto-research" />} />
                <Route path="/investor/research" element={<Old to="/investor/crypto-research" />} />
                <Route path="/investor/notifications" element={<Private><Notifications /></Private>} />
                <Route path="/stop-alerts" element={<StopAlerts />} />
                <Route path="/learn" element={<Learn />} />
                <Route path="/learn/:id" element={<GuidePage />} />
                <Route path="/account" element={<Account />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/risk" element={<Risk />} />
                <Route path="/delete-account" element={<DeleteAccount />} />
                <Route path="*" element={<Elsewhere />} />
              </Route>
            </Routes>
          </PageBoundary>
        </SessionProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
