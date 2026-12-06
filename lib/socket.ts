import { io, Socket } from "socket.io-client";

export interface JobNewPayload {
  jobId: string;
}

export interface ServerToClientEvents {
  "job:new": (payload: JobNewPayload) => void;
}

export type TypedClientSocket = Socket<ServerToClientEvents>;

let socket: TypedClientSocket | null = null;

interface SocketAuth {
  userId: string;
  role: "VENDOR" | "OEM" | "ADMIN";
}

export function getSocket(authPayload?: SocketAuth): TypedClientSocket {
  if (!socket) {
    socket = io(process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000", {
      autoConnect: false,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      auth: authPayload,
    });
  } else if (authPayload && !socket.connected) {
    socket.auth = authPayload;
  }

  return socket;
}
