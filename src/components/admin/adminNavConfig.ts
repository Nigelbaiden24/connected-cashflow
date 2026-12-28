import { Gem, Library } from "lucide-react";
import { Activity, Bell, Bitcoin, Bot, Briefcase, Code2, Gauge, Inbox, LineChart, MessageSquare, MessagesSquare, Newspaper, PackageOpen, Settings, ShoppingBag, Users, type LucideIcon } from "lucide-react";

export interface AdminNavItem { id: string; label: string; icon: LucideIcon }
export interface AdminNavGroup { label: string; icon: LucideIcon; items: AdminNavItem[] }

/** The admin menu. A group with one item opens it directly. Scraping, its review queue and past results live in the agent. */
export const adminNav: AdminNavGroup[] = [
  { label: "Agent", icon: Bot, items: [{ id: "agent", label: "Agent and deals", icon: Bot }] },
  { label: "Opportunities", icon: ShoppingBag, items: [
    { id: "opportunities", label: "Manage opportunities", icon: ShoppingBag },
    { id: "seller-submissions", label: "Items to sell", icon: PackageOpen },
  ] },
  { label: "Research", icon: LineChart, items: [
    { id: "stock-report-scraper", label: "Stock reports", icon: LineChart },
    { id: "crypto-report-scraper", label: "Crypto reports", icon: Bitcoin },
    { id: "crypto-alerts", label: "Crypto alerts", icon: Bell },
    { id: "report-library", label: "Reports on show", icon: Library },
    { id: "premium-reports", label: "Premium reports", icon: Gem },
    { id: "market-pulse", label: "Market Pulse", icon: Activity },
    { id: "newsletters", label: "Newsletters", icon: Newspaper },
  ] },
  { label: "People", icon: Users, items: [
    { id: "users", label: "Users", icon: Users },
    { id: "site-chats", label: "Website chats", icon: MessagesSquare },
    { id: "enquiries", label: "Enquiries", icon: Inbox },
    { id: "demo-requests", label: "Demo requests", icon: MessageSquare },
    { id: "portfolio-reviews", label: "Portfolio reviews", icon: Briefcase },
  ] },
  { label: "Platform", icon: Settings, items: [
    { id: "ai-usage", label: "AI usage and budget", icon: Gauge },
    { id: "push-notifications", label: "Push notifications", icon: Bell },
    { id: "api-management", label: "API management", icon: Code2 },
    { id: "settings", label: "Settings", icon: Settings },
  ] },
];
/** Pages kept out of the menu but still reachable through "Find a page". */
export const morePages: [id: string, label: string][] = [
  ["opportunity-engine", "Opportunity engine"], ["insights-requests", "Insights access requests"], ["purchasable-reports", "Lead magnet reports"],
  ["crm", "CRM"], ["document-generator", "Document generator"], ["dm-finder", "Decision maker finder"], ["company-finder", "Company finder"],
  ["featured-picks", "Featured picks"], ["reports", "Manual reports"], ["portfolios", "Portfolios"], ["commentary", "Commentary"], ["learning", "Learning"],
  ["watchlists", "Watchlists"], ["market-trends", "Market trends"], ["fund-scoring", "Fund scoring"], ["fund-analyst", "Fund analyst"],
];
export const navItem = (id: string) => adminNav.flatMap((g) => g.items).find((i) => i.id === id);
/** Older addresses for things that are now part of the agent. */
export const AGENT_TABS: Record<string, "chat" | "sources"> = { agent: "chat", "data-pipeline": "sources", "saved-scrapes": "sources" };
