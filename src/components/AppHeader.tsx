"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { apiHeaders } from "@/lib/client-image";
import type { StorageMode } from "@/lib/storage";
import type { SessionUser } from "@/lib/types";

interface AppHeaderProps {
  user: SessionUser;
  storageMode: StorageMode;
}

export function AppHeader({ user, storageMode }: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: apiHeaders(),
      });
      router.push("/login?logout=1");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      {storageMode === "vercel-ephemeral" && (
        <div className="storage-banner">
          <div className="container">
            <strong>データ永続化のご案内:</strong> 現在一時モードで動作中です。Vercel
            ダッシュボードの <strong>Storage → Create Database → Blob</strong>{" "}
            を作成してこのプロジェクトに接続すると、データと画像が Vercel Blob
            に永続保存されます。
          </div>
        </div>
      )}
      <header className="site-header">
        <div className="container header-content">
          <Link href="/" className="logo">
            暮らしの棚
          </Link>
          <nav className="nav-links">
            <Link
              href="/"
              className={
                pathname === "/" || pathname.startsWith("/category/")
                  ? "active"
                  : ""
              }
            >
              ホーム
            </Link>
            <Link
              href="/items/new"
              className={pathname === "/items/new" ? "active" : ""}
            >
              アイテム登録
            </Link>
            <Link
              href="/discovery"
              className={pathname === "/discovery" ? "active" : ""}
            >
              発見
            </Link>
            <span className="user-pill">{user.name}</span>
            <button
              type="button"
              className="logout-btn"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              ログアウト
            </button>
          </nav>
        </div>
      </header>
    </>
  );
}
