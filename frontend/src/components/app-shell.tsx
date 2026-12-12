"use client";

import { useEffect, useRef, useState } from "react";
import { sendVisit } from "@/lib/api";
import { Navbar } from "@/components/navbar";
import { Summariser, type SummariserHandle } from "@/components/summariser";

export function AppShell() {
  const ref = useRef<SummariserHandle>(null);
  const [activeUrl, setActiveUrl] = useState<string>();
  useEffect(() => { sendVisit(); }, []);
  return (
    <>
      <Navbar
        onNew={() => { ref.current?.reset(); window.scrollTo({ top: 0, behavior: "smooth" }); }}
        onOpen={(r) => ref.current?.show(r)}
        activeUrl={activeUrl}
      />
      <main className="flex-1 px-3 pb-16 pt-8 md:px-5 md:pt-10">
        <Summariser ref={ref} onActiveChange={setActiveUrl} />
      </main>
    </>
  );
}
