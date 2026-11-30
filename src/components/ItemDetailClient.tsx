"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiHeaders } from "@/lib/client-image";
import type { Item, UsageLog } from "@/lib/types";

const SCENES = ["朝食", "昼食", "夕食", "来客", "飾り"] as const;

function formatJapaneseDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Tokyo",
  }).format(d);
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Tokyo",
  }).format(d);
}

interface ItemDetailClientProps {
  item: Item;
  usageLogs: UsageLog[];
}

export function ItemDetailClient({ item, usageLogs }: ItemDetailClientProps) {
  const router = useRouter();
  const [activePhoto, setActivePhoto] = useState<string | null>(
    item.photoUrls[0] ?? null
  );
  const [selectedScene, setSelectedScene] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const displayTags =
    item.tags && item.tags.length > 0 ? item.tags : [item.category];

  async function handleRecordUsage() {
    setRecording(true);
    try {
      const res = await fetch("/api/usage-logs", {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          itemId: item.id,
          usageScene: selectedScene,
        }),
      });
      if (res.ok) {
        setSelectedScene(null);
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "使用履歴の記録に失敗しました");
      }
    } catch {
      alert("通信エラーが発生しました");
    } finally {
      setRecording(false);
    }
  }

  async function handleDelete() {
    if (
      !confirm(
        item.notionUrl
          ? "このアイテムを削除（Notion側ではゴミ箱へ移動）しますか？"
          : "このアイテムを削除しますか？（使用履歴と画像も削除されます）"
      )
    ) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(`/api/items/${item.id}`, {
        method: "DELETE",
        headers: apiHeaders(),
      });
      if (res.ok) {
        router.push("/");
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "削除に失敗しました");
        setDeleting(false);
      }
    } catch {
      alert("通信エラーが発生しました");
      setDeleting(false);
    }
  }

  return (
    <div className="detail-container">
      <Link href="/" className="back-link">
        ← ホームに戻る
      </Link>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "16px",
          marginBottom: "24px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ fontSize: "30px", marginBottom: "8px" }}>{item.name}</h1>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {displayTags.map((tag) => (
              <Link
                key={tag}
                href={`/category/${encodeURIComponent(tag)}`}
                style={{
                  background: "var(--surface)",
                  padding: "5px 12px",
                  borderRadius: "6px",
                  color: "var(--text-secondary)",
                  textDecoration: "none",
                  fontSize: "14px",
                }}
              >
                {tag}
              </Link>
            ))}
            {item.isSelectShop && (
              <span
                style={{
                  background: "rgba(139, 94, 60, 0.12)",
                  color: "var(--primary)",
                  padding: "5px 12px",
                  borderRadius: "6px",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                セレクトショップ
              </span>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {item.notionUrl && (
            <a
              href={item.notionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline"
            >
              Notionで開く ↗
            </a>
          )}
          <Link href={`/items/${item.id}/edit`} className="btn btn-secondary">
            編集
          </Link>
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? "削除中..." : "削除"}
          </button>
        </div>
      </div>

      {activePhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={activePhoto} alt={item.name} className="main-image" />
      ) : (
        <div className="no-image-large">No Image</div>
      )}

      {item.photoUrls.length > 1 && (
        <div className="image-gallery">
          {item.photoUrls.map((url) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={url}
              src={url}
              alt={item.name}
              className={`gallery-image ${activePhoto === url ? "active" : ""}`}
              onClick={() => setActivePhoto(url)}
            />
          ))}
        </div>
      )}

      <div className="info-section">
        {item.salesLocation && (
          <div className="info-row">
            <div className="info-label">販売地</div>
            <div className="info-value">
              <Link
                href={`/?location=${encodeURIComponent(item.salesLocation)}`}
                style={{ color: "var(--primary)", textDecoration: "underline" }}
              >
                {item.salesLocation}
              </Link>
            </div>
          </div>
        )}
        {item.price !== null && (
          <div className="info-row">
            <div className="info-label">値段</div>
            <div className="info-value">
              {item.price.toLocaleString("ja-JP")}円
            </div>
          </div>
        )}
        {item.maker && (
          <div className="info-row">
            <div className="info-label">窯元・作り手</div>
            <div className="info-value">{item.maker}</div>
          </div>
        )}
        {item.purchaseDate && (
          <div className="info-row">
            <div className="info-label">日付（Date）</div>
            <div className="info-value">
              <Link
                href={`/?year=${encodeURIComponent(item.purchaseDate.slice(0, 4))}`}
                style={{ color: "var(--primary)", textDecoration: "underline" }}
              >
                {formatJapaneseDate(item.purchaseDate)}
              </Link>
            </div>
          </div>
        )}
        {item.giftInfo && (
          <div className="info-row">
            <div className="info-label">プレゼント</div>
            <div className="info-value">{item.giftInfo}</div>
          </div>
        )}
        {item.relatedUrl && (
          <div className="info-row">
            <div className="info-label">関連リンク</div>
            <div className="info-value">
              <a
                href={item.relatedUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "var(--primary)", wordBreak: "break-all" }}
              >
                {item.relatedUrl} ↗
              </a>
            </div>
          </div>
        )}
        {item.memo && (
          <div className="info-row">
            <div className="info-label">メモ</div>
            <div className="info-value" style={{ whiteSpace: "pre-wrap" }}>
              {item.memo}
            </div>
          </div>
        )}
        <div className="info-row">
          <div className="info-label">登録日</div>
          <div className="info-value">{formatJapaneseDate(item.createdAt)}</div>
        </div>
      </div>

      <div className="usage-section">
        <h2 style={{ fontSize: "20px", marginBottom: "16px" }}>使用履歴</h2>
        <div style={{ marginBottom: "20px" }}>
          <div
            style={{
              fontSize: "32px",
              fontWeight: 700,
              color: "var(--primary)",
            }}
          >
            {item.usageCount}
          </div>
          <div style={{ color: "var(--text-secondary)", fontSize: "13px" }}>
            合計使用回数
          </div>
        </div>

        <p style={{ color: "var(--text-secondary)", fontSize: "14px" }}>
          使用シーンを選択（任意）:
        </p>
        <div className="scene-options">
          {SCENES.map((scene) => (
            <button
              key={scene}
              type="button"
              className={`scene-option ${selectedScene === scene ? "selected" : ""}`}
              onClick={() =>
                setSelectedScene((prev) => (prev === scene ? null : scene))
              }
            >
              {scene}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn btn-success"
          onClick={handleRecordUsage}
          disabled={recording}
        >
          {recording ? "記録中..." : "今日使った"}
        </button>

        {usageLogs.length > 0 ? (
          <div
            style={{
              marginTop: "24px",
              borderTop: "1px solid var(--border)",
              paddingTop: "12px",
            }}
          >
            {usageLogs.map((log) => (
              <div key={log.id} className="usage-log-item">
                {log.usageScene ? (
                  <span className="usage-scene">{log.usageScene}</span>
                ) : (
                  <span
                    style={{
                      color: "var(--text-secondary)",
                      fontSize: "13px",
                    }}
                  >
                    使用記録
                  </span>
                )}
                <span
                  style={{
                    color: "var(--text-secondary)",
                    fontSize: "13px",
                  }}
                >
                  {formatDateTime(log.usedAt)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div
            style={{
              textAlign: "center",
              padding: "24px 0 8px",
              color: "var(--text-secondary)",
              fontSize: "14px",
            }}
          >
            使用履歴はまだありません
          </div>
        )}
      </div>
    </div>
  );
}
