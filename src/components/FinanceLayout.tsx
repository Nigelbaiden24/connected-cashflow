import { BRAND_FULL } from "@/lib/brand";
import { Fragment, ReactNode, useState, memo } from "react";
import { Outlet } from "react-router-dom";
import { AppSidebar } from "./AppSidebar";
import { SidebarProvider } from "./ui/sidebar";
import { MobileHeader, MobileBottomNav } from "./mobile";
import { FinanceNotificationsDropdown } from "@/components/notifications";
import { PushNotificationBanner } from "@/components/notifications/PushNotificationBanner";
import { useUserProfile } from "@/hooks/useUserProfile";
import {
  LayoutDashboard,
  Users,
  Calculator,
  FileText,
  MessageSquare,
} from "lucide-react";
import { AppSearchOverlay } from "./mobile/AppSearch";
import { PullToRefresh, useRememberAppPath } from "./native/NativeShell";

interface FinanceLayoutProps {
  children?: ReactNode;
  userEmail: string;
  onLogout: () => void;
  hideHeader?: boolean;
}

const mobileNavItems = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "Clients", path: "/clients", icon: Users },
  { label: "Planning", path: "/financial-planning", icon: Calculator },
  { label: "Analyst Reports", path: "/finance/reports", icon: FileText },
  { label: "Chat", path: "/theodore", icon: MessageSquare },
];

export const FinanceLayout = memo(function FinanceLayout({ children, userEmail, onLogout, hideHeader = false }: FinanceLayoutProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const { profile } = useUserProfile();
  useRememberAppPath();

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex h-[100dvh] w-full bg-background overflow-hidden">
        <AppSidebar userEmail={userEmail} onLogout={onLogout} />

        <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
          {/* Enterprise Mobile Header */}
          {!hideHeader && (
            <MobileHeader
              title={profile.first_name ? `Welcome back, ${profile.first_name}` : "FlowPulse Finance"}
              subtitle={BRAND_FULL}
              userEmail={userEmail}
              userName={profile.full_name || profile.first_name || undefined}
              avatarUrl={profile.avatar_url || undefined}
              settingsPath="/settings"
              onLogout={onLogout}
              variant="finance"
              showSearch={true}
              onSearchClick={() => setSearchOpen(true)}
              notificationCount={0}
              rightContent={<FinanceNotificationsDropdown variant="finance" />}
            />
          )}

          {/* Desktop notification bell */}
          <div className="hidden md:flex items-center justify-end px-4 py-1">
            <FinanceNotificationsDropdown variant="finance" className="text-foreground hover:bg-muted" />
          </div>

          <main className="flex-1 overflow-auto pb-20 md:pb-0">
            <PullToRefresh>{(refreshKey) => <Fragment key={refreshKey}>{children || <Outlet />}</Fragment>}</PullToRefresh>
          </main>
          <PushNotificationBanner />

          {/* Mobile Bottom Navigation */}
          <MobileBottomNav items={mobileNavItems} variant="finance" />
        </div>
      </div>

      {/* Mobile Search Overlay */}

      <AppSearchOverlay

        area="finance"

        isOpen={searchOpen}

        onClose={() => setSearchOpen(false)}

        placeholder="Search clients, funds, reports..."

      />
    </SidebarProvider>
  );
});
