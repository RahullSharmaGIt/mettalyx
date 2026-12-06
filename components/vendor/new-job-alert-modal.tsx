"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useVendorSocket } from "@/components/vendor/vendor-socket-provider";
import {
  Bell,
  Calendar,
  Loader2,
  MapPin,
  Package,
  ArrowRight,
  AlertCircle,
} from "lucide-react";

interface RealtimeJobDetails {
  id: string;
  title: string;
  description: string | null;
  material: string;
  materialGrade: string | null;
  quantity: number;
  tolerance: string | null;
  surfaceFinish: string | null;
  deadline: string;
  location: string;
  status: string;
  createdAt: string;
}

export function NewJobAlertModal() {
  const router = useRouter();
  const { incomingJobId, clearIncomingJob, markAsRead } = useVendorSocket();

  const [job, setJob] = useState<RealtimeJobDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!incomingJobId) {
      setJob(null);
      setError(null);
      return;
    }

    const controller = new AbortController();

    async function fetchJob(jobId: string) {
      setIsLoading(true);
      setError(null);

      try {
        const res = await fetch(`/api/vendor/jobs/${encodeURIComponent(jobId)}`, {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || `Failed to load job (${res.status})`);
        }

        const data = (await res.json()) as { job: RealtimeJobDetails };
        setJob(data.job);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Unable to load job details");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchJob(incomingJobId);

    return () => {
      controller.abort();
    };
  }, [incomingJobId]);

  const handleDismiss = () => {
    if (incomingJobId) {
      markAsRead(incomingJobId);
    }
    clearIncomingJob();
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      handleDismiss();
    }
  };

  const handleViewJob = () => {
    if (!job) return;
    markAsRead(job.id);
    clearIncomingJob();
    router.push("/vendor/jobs");
  };

  return (
    <Dialog open={Boolean(incomingJobId)} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2 text-emerald-700">
            <Bell className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              New RFQ Available
            </span>
          </div>
          <DialogTitle className="text-xl font-bold text-slate-900">
            {isLoading ? "Loading job details..." : job?.title || "New Manufacturing Job"}
          </DialogTitle>
          <DialogDescription>
            A new job was just posted. Review the specifications below.
          </DialogDescription>
        </DialogHeader>

        {isLoading && (
          <div className="flex items-center justify-center py-8 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin mr-2" />
            Fetching latest job data...
          </div>
        )}

        {!isLoading && error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!isLoading && !error && job && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">
                {job.material}
                {job.materialGrade ? ` (${job.materialGrade})` : ""}
              </Badge>
              {job.tolerance && <Badge variant="outline">Tol: {job.tolerance}</Badge>}
              {job.surfaceFinish && (
                <Badge variant="outline">{job.surfaceFinish}</Badge>
              )}
            </div>

            {job.description && (
              <p className="text-sm text-slate-600 line-clamp-3">
                {job.description}
              </p>
            )}

            <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="flex items-center gap-2 text-slate-700">
                <Package className="h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <div className="text-slate-400">Quantity</div>
                  <div className="font-semibold text-slate-900">
                    {job.quantity.toLocaleString()} pcs
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-slate-700">
                <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <div className="text-slate-400">Location</div>
                  <div className="font-semibold text-slate-900 truncate">
                    {job.location}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-slate-700">
                <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <div className="text-slate-400">Deadline</div>
                  <div className="font-semibold text-slate-900">
                    {new Date(job.deadline).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={handleDismiss}>
            Dismiss
          </Button>
          <Button onClick={handleViewJob} disabled={!job || isLoading}>
            View & Bid
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
