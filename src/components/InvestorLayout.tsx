import { BRAND_FULL } from "@/lib/brand";
import { Fragment, ReactNode, useState, memo } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { InvestorSidebar } from "./InvestorSidebar";
import { SidebarProvider } from "./ui/sidebar";
import { MobileHeader, MobileBottomNav } from "./mobile";
import { InvestorNotificationsDropdown } from "@/components/notifications";
import { PushNotificationBanner } from "@/components/notifications/PushNotificationBanner";
import { useUserProfile } from "@/hooks/useUserProfile";
import {
  LayoutDashboard,
  FileText,
  TrendingUp,
  Eye,
  Brain
} from "lucide-react";
import { AppSearchOverlay } from "./mobile/AppSearch";
import { PullToRefresh, useRememberAppPath } from "./native/NativeShell";
import { MarketPulseSidebar, MarketTicker } from "@/components/market-pulse/MarketPulse";
import { PushPermissionPrompt } from "@/components/notifications/PushBridge";

interface InvestorLayoutProps {
  children?: ReactNode;
  userEmail: string;
  onLogout: () => void;
}

const mobileNavItems = [
  { label: "Dashboard", path: "/investor/dashboard", icon: LayoutDashboard },
  { label: "Research", path: "/investor/research", icon: FileText },
  { label: "Markets", path: "/investor/commentary", icon: TrendingUp },
  { label: "Watchlists", path: "/investor/watchlists", icon: Eye },
  { label: "AI Analyst", path: "/investor/ai-analyst", icon: Brain },
];

export const InvestorLayout = memo(function InvestorLayout({ children, userEmail, onLogout }: InvestorLayoutProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const { profile } = useUserProfile();
  useRememberAppPath();
  const location = useLocation();
  const hideSidebar = location.pathname === "/investor/opportunities";

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex min-h-screen w-full investor-theme">
        {!hideSidebar && <InvestorSidebar userEmail={userEmail} onLogout={onLogout} />}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Enterprise Mobile Header */}
          <MobileHeader
            title={profile.first_name ? `Welcome back, ${profile.first_name}` : "FlowPulse Investor"}
            subtitle={BRAND_FULL}
            userEmail={userEmail}
            onLogout={onLogout}
            variant="investor"
            showSearch={true}
            onSearchClick={() => setSearchOpen(true)}
            notificationCount={0}
            rightContent={<InvestorNotificationsDropdown variant="investor" />}
          />

          {/* Desktop notification bell */}
          <div className="hidden md:flex items-center justify-end px-4 py-2">
            <InvestorNotificationsDropdown variant="investor" className="text-foreground hover:bg-muted" />
          </div>

          <div className="flex flex-1 min-w-0">
            <main className="flex-1 min-w-0 sidebar-layout-main pb-20 md:pb-10">
              <PullToRefresh>{(refreshKey) => <Fragment key={refreshKey}>{children || <Outlet />}</Fragment>}</PullToRefresh>
            </main>
            {!hideSidebar && <MarketPulseSidebar />}
          </div>
          <MarketTicker />
          <PushPermissionPrompt />
          <PushNotificationBanner />

          {/* Mobile Bottom Navigation */}
          <MobileBottomNav items={mobileNavItems} variant="investor" />
        </div>
      </div>

      {/* Mobile Search Overlay */}

      <AppSearchOverlay

        area="investor"

        isOpen={searchOpen}

        onClose={() => setSearchOpen(false)}

        placeholder="Search stocks, funds, research..."

      />
    </SidebarProvider>
  );
});
