import { useEffect, useState, type ReactNode } from "react";
import { ExternalLink, LogOut, Menu, Search } from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import logo from "@/assets/flowpulse-logo.png";
import { PARENT_BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { adminNav, morePages, navItem } from "./adminNavConfig";
import "@/styles/admin.css";

interface Props { tab: string; onTab: (id: string) => void; onLogout: () => void; email?: string; skin?: "midnight" | "daylight"; children: ReactNode }

/** The admin frame, laid out like RecRoute: one navy bar, grouped menus, and the page below. */
export function AdminShell({ tab, onTab, onLogout, email, skin, children }: Props) {
  const [menu, setMenu] = useState(false), [palette, setPalette] = useState(false);
  useEffect(() => { document.documentElement.classList.add("fp-admin-ui"); return () => document.documentElement.classList.remove("fp-admin-ui"); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((v) => !v); } };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);
  const go = (id: string) => { setMenu(false); setPalette(false); onTab(id); };
  const initials = (email ?? "A").slice(0, 2).toUpperCase();
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="fp-chrome">
        <div className="flex h-14 items-center gap-2 px-3 lg:gap-4 lg:px-6">
          <Sheet open={menu} onOpenChange={setMenu}>
            <SheetTrigger asChild><button type="button" className="fp-chrome-btn !h-11 !px-3 lg:hidden" aria-label="Open menu"><Menu className="h-5 w-5" /></button></SheetTrigger>
            <SheetContent side="left" className="w-[85vw] max-w-xs overflow-y-auto p-4">
              <SheetTitle className="mb-4">Menu</SheetTitle>
              {adminNav.map((g) => (
                <div key={g.label} className="mb-4">
                  {g.items.length > 1 && <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">{g.label}</p>}
                  {g.items.map((i) => <button key={i.id} type="button" onClick={() => go(i.id)} aria-current={tab === i.id ? "page" : undefined} className={cn("flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-left text-sm", tab === i.id ? "bg-[hsl(var(--selected))] font-medium text-[hsl(var(--selected-foreground))]" : "hover:bg-muted")}><i.icon className="h-4 w-4" />{i.label}</button>)}
                </div>
              ))}
            </SheetContent>
          </Sheet>
          <button type="button" onClick={() => go("agent")} className="flex shrink-0 items-center gap-2.5 rounded-md text-left">
            <img src={logo} alt="" className="h-8 w-8 rounded-lg object-contain" />
            <span className="leading-tight"><span className="block text-sm font-bold text-white">FlowPulse</span><span className="block text-[11px] text-[hsl(var(--chrome-muted))]">by {PARENT_BRAND}</span></span>
          </button>
          <nav aria-label="Admin" className="hidden items-center gap-1 lg:flex">
            {adminNav.map((g) => {
              const on = g.items.some((i) => i.id === tab), cls = cn("fp-chrome-btn", on && "is-on"), face = <><g.icon className="h-4 w-4" />{g.label}</>;
              if (g.items.length === 1) return <button key={g.label} type="button" className={cls} aria-current={on ? "page" : undefined} onClick={() => go(g.items[0].id)}>{face}</button>;
              return (
                <DropdownMenu key={g.label} modal={false}>
                  <DropdownMenuTrigger asChild><button type="button" className={cls} aria-current={on ? "page" : undefined}>{face}</button></DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-60">
                    {g.items.map((i) => <DropdownMenuItem key={i.id} onSelect={() => go(i.id)} className={cn("gap-2.5 rounded-md py-2", tab === i.id && "bg-[hsl(var(--selected))] font-medium text-[hsl(var(--selected-foreground))]")}><i.icon className="h-4 w-4" />{i.label}</DropdownMenuItem>)}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            })}
          </nav>
          <span className="flex-1" />
          <button type="button" onClick={() => setPalette(true)} className="fp-chrome-btn" aria-label="Find a page"><Search className="h-4 w-4" /><span className="hidden xl:inline">Find a page</span><kbd className="hidden rounded border border-[hsl(var(--chrome-line))] px-1.5 font-mono text-[11px] xl:inline">Ctrl K</kbd></button>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild><button type="button" aria-label="Your account" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-white ring-2 ring-white/10">{initials}</button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {email && <><DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">{email}</DropdownMenuLabel><DropdownMenuSeparator /></>}
              <DropdownMenuItem onSelect={() => window.open("https://recroute.app/app/agent", "_blank", "noopener")}><ExternalLink className="mr-2 h-4 w-4" />Open RecRoute</DropdownMenuItem>
              <DropdownMenuItem onSelect={onLogout} className="text-destructive"><LogOut className="mr-2 h-4 w-4" />Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      <main data-skin={skin} className={cn("min-w-0 flex-1", skin ? "cal-skin cal-immersive !min-h-0 p-3 sm:p-4" : "fp-work")}>
        <h1 className="sr-only">{navItem(tab)?.label ?? morePages.find(([id]) => id === tab)?.[1] ?? "FlowPulse admin"}</h1>
        {skin && <div className="cal-orbs" aria-hidden><i /><i /><i /></div>}
        {children}
      </main>
      <CommandDialog open={palette} onOpenChange={setPalette}>
        <CommandInput placeholder="Find a page" />
        <CommandList><CommandEmpty>No page matches that.</CommandEmpty>
          {adminNav.map((g) => <CommandGroup key={g.label} heading={g.label}>{g.items.map((i) => <CommandItem key={i.id} value={`${g.label} ${i.label}`} onSelect={() => go(i.id)}><i.icon className="mr-2 h-4 w-4" />{i.label}</CommandItem>)}</CommandGroup>)}
          <CommandGroup heading="More pages">{morePages.map(([id, label]) => <CommandItem key={id} value={`More ${label}`} onSelect={() => go(id)}>{label}</CommandItem>)}</CommandGroup>
        </CommandList>
      </CommandDialog>
    </div>
  );
}
