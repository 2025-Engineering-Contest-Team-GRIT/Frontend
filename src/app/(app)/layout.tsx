import { ReactNode } from "react";
import { CSRNavigation } from "@/components/client/Navigation";
import "../globals.css";
import { HeaderClientWrapper } from "@/components/client/wrapper/HeaderClientWrapper";

export default function AppLayout({ children }: { children: ReactNode }) {
  // 실제 서비스에서는 SSR에서 유저 fetch

  return (
    <div className="flex flex-col h-dvh bg-slate-50 print:block print:h-auto print:bg-white">
      <div className="print:hidden">
        <HeaderClientWrapper />
      </div>
      <div className="flex flex-1 flex-col md:flex-row overflow-hidden print:block print:overflow-visible">
        <aside className="md:w-56 bg-white/60 backdrop-blur-sm border-r border-slate-200/80 p-2 md:p-4 shrink-0 print:hidden">
          <CSRNavigation />
        </aside>
        <main className="min-w-0 flex-1 overflow-y-auto print:overflow-visible">{children}</main>
      </div>
    </div>
  );
}
