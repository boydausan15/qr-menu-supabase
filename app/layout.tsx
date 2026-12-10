import type { Metadata } from "next";
import "./globals.css";

const restaurantName = process.env.NEXT_PUBLIC_RESTAURANT_NAME || "Your Restaurant";

export const metadata: Metadata = {
  title: `${restaurantName} | Digital Menu`,
  description: "Scan. Browse. Enjoy. The digital menu for our restaurant.",
  applicationName: "QR Menu Manager",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
