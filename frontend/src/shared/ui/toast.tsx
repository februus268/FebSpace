"use client";

import { Toast } from "radix-ui";
import { CircleCheck, CircleAlert, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type Notice = { message: string; kind: "success" | "error"; id: number };
const Notifications = createContext<(message: string, kind?: Notice["kind"]) => void>(() => {});
export const useToast = () => useContext(Notifications);

export function ToastProvider({ children, signedIn }: { children: React.ReactNode; signedIn: boolean }) {
  const [notice, setNotice] = useState<Notice>();
  const next = useRef(0);
  const previous = useRef(signedIn);
  const notify = useCallback((message: string, kind: Notice["kind"] = "success") => {
    setNotice({ message, kind, id: ++next.current });
  }, []);
  useEffect(() => {
    if (previous.current !== signedIn) notify(signedIn ? "Signed in successfully." : "Signed out.");
    previous.current = signedIn;
  }, [signedIn, notify]);

  return (
    <Notifications.Provider value={notify}>
      <Toast.Provider duration={3500} swipeDirection="right">
        {children}
        {notice && (
          <Toast.Root key={notice.id} className="notice row rounded-2xl border bg-white p-4 shadow-lg"
            onOpenChange={open => { if (!open) setNotice(current => current?.id === notice.id ? undefined : current); }}>
            {notice.kind === "success"
              ? <CircleCheck className="size-5 shrink-0 text-emerald-600" />
              : <CircleAlert className="size-5 shrink-0 text-red-600" />}
            <Toast.Description className="min-w-0 break-words font-medium">{notice.message}</Toast.Description>
            <Toast.Close aria-label="Dismiss notification" className="ml-auto p-1"><X size={16} /></Toast.Close>
          </Toast.Root>
        )}
        <Toast.Viewport className="fixed top-4 right-4 z-[110] w-[min(360px,calc(100%-2rem))] outline-none" />
      </Toast.Provider>
    </Notifications.Provider>
  );
}

export function NoticeOnMount({ message }: { message: string }) {
  const notify = useToast();
  useEffect(() => notify(message), [message, notify]);
  return null;
}
