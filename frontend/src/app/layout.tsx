import Monitoring from "@/shared/Monitoring";
import { LanguageProvider } from "@/shared/language";
import { vietnamese } from "@/lib/language";
import { ToastProvider } from "@/shared/ui/toast";
import NavigationProgress from "@/shared/ui/navigation-progress";
import { Suspense } from "react";
import { getSession } from "@/modules/auth/session";
import { MotionProvider } from "@/shared/ui/motion-provider";
import "@fontsource-variable/inter";
import "./globals.css";
import Header from "./header";
export const metadata = {
  title: "FebSpace — Digital documents",
  description: "Study notes, resumes, planners and UI kits.",
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const lang = await vietnamese() ? "vi" : "en";
  const signedIn = Boolean(await getSession());
  return (
    <html lang={lang}>
      <body>
        <LanguageProvider value={lang}>
          <Monitoring />
          <Suspense fallback={null}><NavigationProgress /></Suspense>
          <ToastProvider signedIn={signedIn}>
            <MotionProvider>
              <div className="max-w-[1320px] mx-auto px-5 pb-24 has-[[data-standalone]]:pb-0">
                <Header signedIn={signedIn} />
                <main>{children}</main>
              </div>
            </MotionProvider>
          </ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
