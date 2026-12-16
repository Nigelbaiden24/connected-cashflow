import { PARENT_BRAND } from "@/lib/brand";
import { NavLink, useLocation } from "react-router-dom";
import { memo } from "react";
import { TranslatedText } from "./TranslatedText";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  LayoutDashboard,
  MessageSquare,
  Users,
  Shield,
  Settings,
  LogOut,
  Briefcase,
  BarChart3,
  Calendar,
  FolderKanban,
  ClipboardList,
  TrendingUp,
  UserPlus,
  Calculator,
  Activity,
  Globe,
} from "lucide-react";
import { useUserProfile } from "@/hooks/useUserProfile";

interface BusinessSidebarProps {
  userEmail: string;
  onLogout: () => void;
}

const businessToolsItems = [
  {
    title: "Dashboard",
    url: "/business/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Projects",
    url: "/business/projects",
    icon: FolderKanban,
  },
  {
    title: "Tasks",
    url: "/business/tasks",
    icon: ClipboardList,
  },
  {
    title: "AI Chatbot",
    url: "/business/chat",
    icon: MessageSquare,
  },
  {
    title: "Calendar",
    url: "/business/calendar",
    icon: Calendar,
  },
  {
    title: "Document Generator",
    url: "/business/ai-generator",
    icon: Briefcase,
  },
];

const businessManagementItems = [
  {
    title: "Analytics",
    url: "/business/analytics",
    icon: BarChart3,
  },
  {
    title: "Revenue Tracking",
    url: "/business/revenue",
    icon: TrendingUp,
  },
  {
    title: "CRM",
    url: "/business/crm",
    icon: Users,
  },
  {
    title: "Team Management",
    url: "/business/team",
    icon: UserPlus,
  },
];

const operationsItems = [
  {
    title: "HR & Payroll",
    url: "/business/payroll",
    icon: Calculator,
  },
  {
    title: "Security",
    url: "/business/security",
    icon: Shield,
  },
  {
    title: "Automation Center",
    url: "/business/automation-center",
    icon: Activity,
  },
];


export const BusinessSidebar = memo(function BusinessSidebar({ userEmail, onLogout }: BusinessSidebarProps) {
  const { state } = useSidebar();
  const location = useLocation();
  const isCollapsed = state === "collapsed";
  const { profile } = useUserProfile();

  const isActive = (path: string) => {
    if (path.includes("?tab=")) {
      const [pathname, query] = path.split("?");
      return location.pathname === pathname && location.search.includes(query);
    }
    return location.pathname === path;
  };

  const getNavClassName = (path: string) => {
    return isActive(path)
      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
      : "hover:bg-sidebar-accent/50";
  };

  const getUserInitials = (value: string) => {
    return value
      .split("@")[0]
      .split(/[.\s_-]+/)
      .filter(Boolean)
      .map((name) => name[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const displayName = profile.full_name || profile.first_name || userEmail;
  return (
    <Sidebar className={`${isCollapsed ? "w-16" : "w-64"} border-r`} collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className={`flex items-center gap-2 px-4 py-2 ${isCollapsed ? 'justify-center px-0' : ''}`}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground flex-shrink-0">
            <Briefcase className="h-4 w-4" />
          </div>
          {!isCollapsed && (
            <div className="flex flex-col overflow-hidden">
              <TranslatedText as="span" className="text-sm font-semibold truncate">FlowPulse</TranslatedText>
              <span className="truncate text-[11px] text-sidebar-foreground/80">by {PARENT_BRAND}</span>
              <TranslatedText as="span" className="text-xs text-sidebar-foreground/70 truncate">Business Platform</TranslatedText>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <TooltipProvider>
          <SidebarGroup>
            {!isCollapsed && <SidebarGroupLabel><TranslatedText>Workspace</TranslatedText></SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {businessToolsItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    {isCollapsed ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <SidebarMenuButton asChild className="justify-center">
                            <NavLink to={item.url} className={getNavClassName(item.url)}>
                              <item.icon className="h-4 w-4 flex-shrink-0" />
                            </NavLink>
                          </SidebarMenuButton>
                        </TooltipTrigger>
                        <TooltipContent side="right">
                          <TranslatedText as="p">{item.title}</TranslatedText>
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      <SidebarMenuButton asChild>
                        <NavLink to={item.url} className={`${getNavClassName(item.url)} flex items-center gap-3 w-full`}>
                          <item.icon className="h-4 w-4 flex-shrink-0 min-w-[1rem]" />
                          <TranslatedText as="span" className="flex-1 truncate min-w-0">{item.title}</TranslatedText>
                        </NavLink>
                      </SidebarMenuButton>
                    )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup>
            {!isCollapsed && <SidebarGroupLabel><TranslatedText>Business Management</TranslatedText></SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {businessManagementItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    {isCollapsed ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <SidebarMenuButton asChild className="justify-center">
                            <NavLink to={item.url} className={getNavClassName(item.url)}>
                              <item.icon className="h-4 w-4 flex-shrink-0" />
                            </NavLink>
                          </SidebarMenuButton>
                        </TooltipTrigger>
                        <TooltipContent side="right">
                          <TranslatedText as="p">{item.title}</TranslatedText>
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      <SidebarMenuButton asChild>
                        <NavLink to={item.url} className={`${getNavClassName(item.url)} flex items-center gap-3 w-full`}>
                          <item.icon className="h-4 w-4 flex-shrink-0 min-w-[1rem]" />
                          <TranslatedText as="span" className="flex-1 truncate min-w-0">{item.title}</TranslatedText>
                        </NavLink>
                      </SidebarMenuButton>
                    )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup>
            {!isCollapsed && <SidebarGroupLabel><TranslatedText>Operations</TranslatedText></SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {operationsItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    {isCollapsed ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <SidebarMenuButton asChild className="justify-center">
                            <NavLink to={item.url} className={getNavClassName(item.url)}>
                              <item.icon className="h-4 w-4 flex-shrink-0" />
                            </NavLink>
                          </SidebarMenuButton>
                        </TooltipTrigger>
                        <TooltipContent side="right">
                          <TranslatedText as="p">{item.title}</TranslatedText>
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      <SidebarMenuButton asChild>
                        <NavLink to={item.url} className={`${getNavClassName(item.url)} flex items-center gap-3 w-full`}>
                          <item.icon className="h-4 w-4 flex-shrink-0 min-w-[1rem]" />
                          <TranslatedText as="span" className="flex-1 truncate min-w-0">{item.title}</TranslatedText>
                        </NavLink>
                      </SidebarMenuButton>
                    )}
                  </SidebarMenuItem>
                ))}
                
                {/* Languages */}
                <SidebarMenuItem>
                  {isCollapsed ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <SidebarMenuButton asChild className="justify-center">
                          <NavLink to="/business/languages" className={getNavClassName("/business/languages")}>
                            <Globe className="h-4 w-4 flex-shrink-0" />
                          </NavLink>
                        </SidebarMenuButton>
                      </TooltipTrigger>
                      <TooltipContent side="right">
                        <TranslatedText as="p">Languages</TranslatedText>
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    <SidebarMenuButton asChild>
                      <NavLink to="/business/languages" className={`${getNavClassName("/business/languages")} flex items-center gap-3 w-full`}>
                        <Globe className="h-4 w-4 flex-shrink-0 min-w-[1rem]" />
                        <TranslatedText as="span" className="flex-1 truncate min-w-0">Languages</TranslatedText>
                      </NavLink>
                    </SidebarMenuButton>
                  )}
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </TooltipProvider>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <div className={`p-4 space-y-3 ${isCollapsed ? 'px-2' : ''}`}>
          <div className={`flex items-center gap-3 ${isCollapsed ? 'justify-center' : ''}`}>
            <Avatar className="h-8 w-8 flex-shrink-0">
              <AvatarImage src={profile.avatar_url || undefined} alt={displayName} />
              <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                {getUserInitials(displayName)}
              </AvatarFallback>
            </Avatar>
            {!isCollapsed && (
              <div className="flex flex-col min-w-0 overflow-hidden">
                <span className="text-sm font-medium truncate">{displayName}</span>
                <span className="text-xs text-sidebar-foreground/70 truncate">{userEmail}</span>
              </div>
            )}
          </div>
          <div className={`flex gap-2 ${isCollapsed ? 'flex-col' : ''}`}>
            <Button asChild variant="ghost" size="sm" className={`w-full ${isCollapsed ? 'justify-center px-0' : 'justify-start'}`}>
              <NavLink to="/business/settings">
                <Settings className="h-4 w-4 flex-shrink-0" />
                {!isCollapsed && <TranslatedText as="span" className="ml-2">Settings</TranslatedText>}
              </NavLink>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={`w-full ${isCollapsed ? 'justify-center px-0' : 'justify-start'}`}
              onClick={onLogout}
            >
              <LogOut className="h-4 w-4 flex-shrink-0" />
              {!isCollapsed && <TranslatedText as="span" className="ml-2">Sign Out</TranslatedText>}
            </Button>
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
});
