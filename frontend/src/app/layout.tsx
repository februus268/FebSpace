import "@fontsource-variable/inter";
import "./globals.css";
import { CartProvider } from "@/modules/cart";
import Header from "./header";
export const metadata = {
  title: "FebSpace — Digital documents",
  description: "Study notes, resumes, planners and UI kits.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <CartProvider>
          <div className="max-w-[1320px] mx-auto px-5 pb-24">
            <Header />
            <main>{children}</main>
          </div>
        </CartProvider>
      </body>
    </html>
  );
}
