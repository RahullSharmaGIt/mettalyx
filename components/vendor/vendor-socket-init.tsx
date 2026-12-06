"use client";

import { useEffect } from "react";
import { getSocket } from "@/lib/socket";

interface VendorSocketInitProps {
  userId: string;
}

export function VendorSocketInit({ userId }: VendorSocketInitProps) {
  useEffect(() => {
    const socket = getSocket({ userId, role: "VENDOR" });

    const onConnect = () => {
      console.log("[Socket] Connected:", socket.id);
    };

    const onConnectError = (err: Error) => {
      console.error("[Socket] Connection error:", err.message);
    };

    socket.on("connect", onConnect);
    socket.on("connect_error", onConnectError);

    if (!socket.connected) {
      socket.connect();
    }

    return () => {
      socket.off("connect", onConnect);
      socket.off("connect_error", onConnectError);
      // Disconnect when vendor leaves the vendor layout
      if (socket.connected) {
        socket.disconnect();
      }
    };
  }, [userId]);

  return null;
}