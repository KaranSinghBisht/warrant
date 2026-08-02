import type { ComponentType } from "react";
import { LayoutDashboard, ShieldCheck, Inbox, ShieldAlert, Receipt } from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
};

/** The console lives under /console; `/` is the landing page. */
export const NAV_ITEMS: NavItem[] = [
  { href: "/console", label: "Overview", description: "Mission control", icon: LayoutDashboard },
  { href: "/console/mandates", label: "Mandates", description: "Permissions & budget envelopes", icon: ShieldCheck },
  { href: "/console/inbox", label: "Inbox", description: "Escalations awaiting a human", icon: Inbox },
  { href: "/console/incidents", label: "Incidents", description: "Blocked attacks, forensic detail", icon: ShieldAlert },
  { href: "/console/ledger", label: "Ledger", description: "Completed purchases", icon: Receipt },
];

/** "/console/incidents" is active for its detail pages too; "/console" only when exact. */
export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/console") return pathname === "/console";
  return pathname === href || pathname.startsWith(`${href}/`);
}
