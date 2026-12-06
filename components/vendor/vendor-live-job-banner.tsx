"use client";

import { Bell, X } from "lucide-react";
import { useVendorSocket } from "@/components/vendor/vendor-socket-provider";
import { Button } from "@/components/ui/button";

export function VendorLiveJobBanner() {
  const { incomingJobId, clearIncomingJob } = useVendorSocket();

  if (!incomingJobId) return null;

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 shadow-sm">
      <div className="flex items-center gap-3">
        <Bell className="h-4 w-4 text-emerald-600 shrink-0" />
        <span>
          New RFQ received in real time:{" "}
          <span className="font-mono font-semibold">{incomingJobId}</span>
        </span>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={clearIncomingJob}
        className="h-7 w-7 text-emerald-700 hover:bg-emerald-100"
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
