import { getSession } from "@/modules/auth/session";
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
  return (
    <html lang="en">
      <body>
        <div className="max-w-[1320px] mx-auto px-5 pb-24 has-[[data-standalone]]:pb-0">
          <Header signedIn={Boolean(await getSession())} />
          <main>{children}</main>
        </div>
      </body>
    </html>
  );
}
