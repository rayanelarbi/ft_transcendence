import { Outlet } from "react-router";
import { useEffect } from "react";
import { updatePresence } from "../services/userApi";
import AppHeader from "./AppHeader";
import ChatProvider from "./chat/ChatProvider";

function AppLayout() {
  useEffect(() => {
    const controller = new AbortController();

    const heartbeat = () => {
      if (document.visibilityState !== "visible") return;

      void updatePresence(controller.signal).catch(() => undefined);
    };

    heartbeat();
    const interval = window.setInterval(heartbeat, 60_000);
    document.addEventListener("visibilitychange", heartbeat);

    return () => {
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", heartbeat);
    };
  }, []);

  return (
    <ChatProvider>
      <AppHeader />
      <div className="pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">
        <Outlet />
      </div>
    </ChatProvider>
  );
}

export default AppLayout;
