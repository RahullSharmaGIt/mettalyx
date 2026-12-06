"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getSocket, type JobNewPayload } from "@/lib/socket";
import { NewJobAlertModal } from "@/components/vendor/new-job-alert-modal";

export interface VendorNotification {
  jobId: string;
  title?: string;
  receivedAt: string;
  read: boolean;
}

interface VendorSocketContextValue {
  isConnected: boolean;
  incomingJobId: string | null;
  notifications: VendorNotification[];
  unreadCount: number;
  clearIncomingJob: () => void;
  markAsRead: (jobId: string) => void;
  markAllAsRead: () => void;
}

const VendorSocketContext = createContext<VendorSocketContextValue>({
  isConnected: false,
  incomingJobId: null,
  notifications: [],
  unreadCount: 0,
  clearIncomingJob: () => {},
  markAsRead: () => {},
  markAllAsRead: () => {},
});

interface VendorSocketProviderProps {
  userId: string;
  children: React.ReactNode;
}

export function VendorSocketProvider({
  userId,
  children,
}: VendorSocketProviderProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [incomingJobId, setIncomingJobId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<VendorNotification[]>([]);

  // Deduplicate identical job:new events within the session
  const seenJobIdsRef = useRef<Set<string>>(new Set());

  const syncNotificationsFromDb = useCallback(async () => {
    try {
      const res = await fetch("/api/vendor/notifications", {
        cache: "no-store",
      });
      if (!res.ok) return;

      const data = (await res.json()) as {
        notifications: VendorNotification[];
      };

      for (const n of data.notifications) {
        seenJobIdsRef.current.add(n.jobId);
      }

      setNotifications(data.notifications);
    } catch (error) {
      console.error("[Notifications] Failed to sync from DB:", error);
    }
  }, []);

  const clearIncomingJob = useCallback(() => {
    setIncomingJobId(null);
  }, []);

  const markAsRead = useCallback((jobId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.jobId === jobId ? { ...n, read: true } : n))
    );

    fetch("/api/vendor/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId }),
    }).catch((err) =>
      console.error("[Notifications] Failed to mark read:", err)
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));

    fetch("/api/vendor/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    }).catch((err) =>
      console.error("[Notifications] Failed to mark all read:", err)
    );
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  useEffect(() => {
    syncNotificationsFromDb();
  }, [syncNotificationsFromDb]);

  useEffect(() => {
    const socket = getSocket({ userId, role: "VENDOR" });

    const onConnect = () => {
      console.log("[Socket] Connected:", socket.id);
      setIsConnected(true);
    };

    const onDisconnect = (reason: string) => {
      console.log("[Socket] Disconnected:", reason);
      setIsConnected(false);
    };

    const onReconnect = (attempt: number) => {
      console.log(`[Socket] Reconnected after ${attempt} attempt(s)`);
      syncNotificationsFromDb();
    };

    const onConnectError = (err: Error) => {
      console.error("[Socket] Connection error:", err.message);
      setIsConnected(false);
    };

    const onJobNew = ({ jobId }: JobNewPayload) => {
      if (!jobId || seenJobIdsRef.current.has(jobId)) {
        console.log("[Socket] Ignored duplicate job:new:", jobId);
        return;
      }

      seenJobIdsRef.current.add(jobId);
      console.log("[Socket] Received job:new:", jobId);

      setNotifications((prev) => [
        { jobId, receivedAt: new Date().toISOString(), read: false },
        ...prev,
      ]);
      setIncomingJobId(jobId);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("job:new", onJobNew);
    socket.io.on("reconnect", onReconnect);

    if (!socket.connected) {
      socket.connect();
    } else {
      setIsConnected(true);
    }

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("job:new", onJobNew);
      socket.io.off("reconnect", onReconnect);

      if (socket.connected) {
        socket.disconnect();
      }
    };
  }, [userId, syncNotificationsFromDb]);

  return (
    <VendorSocketContext.Provider
      value={{
        isConnected,
        incomingJobId,
        notifications,
        unreadCount,
        clearIncomingJob,
        markAsRead,
        markAllAsRead,
      }}
    >
      {children}
      <NewJobAlertModal />
    </VendorSocketContext.Provider>
  );
}

export function useVendorSocket() {
  return useContext(VendorSocketContext);
}
