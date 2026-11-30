import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "暮らしの棚",
  description: "器や暮らしの道具を記録・振り返るWebアプリケーション",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
