import type { ReactNode } from "react";
import { ConsoleSidebar } from "@/components/console/ConsoleSidebar";
import { ConsoleTopBar } from "@/components/console/ConsoleTopBar";
import { LiveRail } from "@/components/console/LiveRail";

/**
 * Three-column shell: left nav rail (ConsoleSidebar, lg+) | center workspace | persistent
 * right live rail (LiveRail, xl+). Both rails are `fixed`, so the center column is offset
 * with padding rather than a flex/grid track — this is what lets each rail collapse at its
 * own breakpoint independently instead of the whole shell reflowing.
 */
export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return (
    <div className="console-shell min-h-screen">
      <ConsoleSidebar />
      <div className="lg:pl-64 xl:pr-80">
        <ConsoleTopBar />
        <main className="mx-auto max-w-[1440px] px-6 py-8">{children}</main>
      </div>
      <LiveRail />
    </div>
  );
}
