"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { apiHeaders } from "@/lib/client-image";
import type { StorageMode } from "@/lib/storage";

interface LoginFormProps {
  registered?: boolean;
  loggedOut?: boolean;
  storageMode?: StorageMode;
  showDemoShortcut?: boolean;
}

export function LoginForm({
  registered,
  loggedOut,
  storageMode,
  showDemoShortcut = true,
}: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ email, password }),
      });

      if (res.ok) {
        router.push("/");
        router.refresh();
      } else {
        const body = await res.json().catch(() => ({}));
        setError(
          body.error || "メールアドレスまたはパスワードが正しくありません。"
        );
        setLoading(false);
      }
    } catch {
      setError("通信エラーが発生しました");
      setLoading(false);
    }
  }

  function fillDemoCredentials() {
    setEmail("demo@example.com");
    setPassword("password123");
  }

  const isNotion = storageMode === "notion";

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "4px",
          }}
        >
          <span
            style={{
              color: "var(--primary)",
              fontWeight: 700,
              fontSize: "14px",
            }}
          >
            暮らしの棚
          </span>
          {isNotion && (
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
              Notion DB 連携
            </span>
          )}
        </div>
        <h1>ログイン</h1>

        {registered && (
          <div className="alert-info">
            登録が完了しました。ログインしてください。
          </div>
        )}
        {loggedOut && <div className="alert-info">ログアウトしました。</div>}
        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">メールアドレス</label>
            <input
              type="email"
              className="form-input"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">パスワード</label>
            <input
              type="password"
              className="form-input"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%" }}
            disabled={loading}
          >
            {loading ? "ログイン中..." : "ログイン"}
          </button>
        </form>

        {(showDemoShortcut || !isNotion) && (
          <div
            style={{
              marginTop: "16px",
              paddingTop: "16px",
              borderTop: "1px solid var(--border)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              fontSize: "14px",
            }}
          >
            {showDemoShortcut && (
              <button
                type="button"
                className="btn btn-outline"
                style={{ width: "100%", fontSize: "13px" }}
                onClick={fillDemoCredentials}
              >
                {isNotion
                  ? "初期ログイン情報を入力"
                  : "デモアカウント（84件データ入り）を入力"}
              </button>
            )}
            {!isNotion && (
              <p
                style={{ textAlign: "center", color: "var(--text-secondary)" }}
              >
                アカウントをお持ちでない方は{" "}
                <Link
                  href="/register"
                  style={{ color: "var(--primary)", fontWeight: 600 }}
                >
                  新規登録はこちら
                </Link>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
