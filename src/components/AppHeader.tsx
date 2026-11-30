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
            <strong>Notion / ストレージ連携のご案内:</strong>{" "}
            Vercel の環境変数に <code>NOTION_API_KEY</code>{" "}
            を設定して再デプロイすると、お使いの Notion
            データベースとリアルタイムに双方向連携します（または Vercel Blob
            を接続して保存することも可能です）。
          </div>
        </div>
      )}
      <header className="site-header">
        <div className="container header-content">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <Link href="/" className="logo">
              暮らしの棚
            </Link>
            {storageMode === "notion" && (
              <span
                style={{
                  fontSize: "11px",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  padding: "2px 8px",
                  borderRadius: "999px",
                  color: "var(--text-secondary)",
                }}
              >
                Notion DB 連携中
              </span>
            )}
          </div>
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
