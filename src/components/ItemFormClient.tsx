"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type DragEvent, type FormEvent, useRef, useState } from "react";
import { apiHeaders, prepareImageForUpload } from "@/lib/client-image";
import type { Item } from "@/lib/types";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

interface PendingPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

interface ItemFormClientProps {
  mode: "create" | "edit";
  categories: string[];
  initialItem?: Item;
}

export function ItemFormClient({
  mode,
  categories,
  initialItem,
}: ItemFormClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(initialItem?.name ?? "");
  const [category, setCategory] = useState(initialItem?.category ?? "");
  const [extraTags, setExtraTags] = useState(
    initialItem?.tags && initialItem.tags.length > 1
      ? initialItem.tags.slice(1).join("、")
      : ""
  );
  const [salesLocation, setSalesLocation] = useState(
    initialItem?.salesLocation ?? ""
  );
  const [price, setPrice] = useState(
    initialItem?.price !== null && initialItem?.price !== undefined
      ? String(initialItem.price)
      : ""
  );
  const [maker, setMaker] = useState(initialItem?.maker ?? "");
  const [purchaseDate, setPurchaseDate] = useState(
    initialItem?.purchaseDate ?? ""
  );
  const [isSelectShop, setIsSelectShop] = useState(
    Boolean(initialItem?.isSelectShop)
  );
  const [giftInfo, setGiftInfo] = useState(initialItem?.giftInfo ?? "");
  const [relatedUrl, setRelatedUrl] = useState(initialItem?.relatedUrl ?? "");
  const [memo, setMemo] = useState(initialItem?.memo ?? "");
  const [existingPhotos, setExistingPhotos] = useState<string[]>(
    initialItem?.photoUrls ?? []
  );
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addFiles(fileList: FileList | null) {
    if (!fileList) return;
    setError(null);
    const next: PendingPhoto[] = [];

    for (const file of Array.from(fileList)) {
      if (file.size > MAX_FILE_SIZE) {
        setError(`${file.name} は10MBを超えています`);
        continue;
      }
      if (!ALLOWED_TYPES.has(file.type)) {
        setError(
          `${file.name} は対応していない形式です（JPG, PNG, GIF, WebPのみ対応）`
        );
        continue;
      }
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (next.length > 0) {
      setPendingPhotos((prev) => [...prev, ...next]);
    }
  }

  function removePending(id: string) {
    setPendingPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  }

  function removeExisting(url: string) {
    setExistingPhotos((prev) => prev.filter((u) => u !== url));
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const uploadedUrls: string[] = [];

      for (const pending of pendingPhotos) {
        const prepared = await prepareImageForUpload(pending.file);
        const formData = new FormData();
        formData.append("file", prepared);

        const uploadRes = await fetch("/api/items/upload-image", {
          method: "POST",
          headers: apiHeaders(),
          body: formData,
        });

        if (!uploadRes.ok) {
          const errBody = await uploadRes.json().catch(() => ({}));
          setError(
            errBody.error || `${pending.file.name} のアップロードに失敗しました`
          );
          setSubmitting(false);
          return;
        }

        const uploadData = (await uploadRes.json()) as {
          photoUrl?: string;
          url?: string;
        };
        const resolvedUrl = uploadData.photoUrl || uploadData.url;
        if (resolvedUrl) {
          uploadedUrls.push(resolvedUrl);
        }
      }

      const trimmedPrice = price.trim();
      const parsedPrice =
        trimmedPrice !== "" ? Number.parseInt(trimmedPrice, 10) : null;

      const parsedExtraTags = extraTags
        .split(/[、,・/]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      const tags = Array.from(
        new Set([category.trim(), ...parsedExtraTags].filter(Boolean))
      );

      const payload = {
        name,
        category,
        tags,
        salesLocation: salesLocation.trim() || null,
        price: parsedPrice,
        maker: maker.trim() || null,
        purchaseDate: purchaseDate.trim() || null,
        isSelectShop,
        giftInfo: giftInfo.trim() || null,
        relatedUrl: relatedUrl.trim() || null,
        memo: memo.trim() || null,
        photoUrls: [...existingPhotos, ...uploadedUrls],
      };

      const endpoint =
        mode === "create" ? "/api/items" : `/api/items/${initialItem!.id}`;
      const method = mode === "create" ? "POST" : "PUT";

      const res = await fetch(endpoint, {
        method,
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        setError(
          errBody.error ||
            (mode === "create" ? "登録に失敗しました" : "更新に失敗しました")
        );
        setSubmitting(false);
        return;
      }

      const saved = (await res.json()) as Item;
      router.push(mode === "create" ? "/" : `/items/${saved.id}`);
      router.refresh();
    } catch {
      setError("通信エラーが発生しました");
      setSubmitting(false);
    }
  }

  return (
    <div className="form-container">
      {mode === "edit" && initialItem && (
        <Link href={`/items/${initialItem.id}`} className="back-link">
          ← 詳細に戻る
        </Link>
      )}
      <h1 className="page-title" style={{ marginBottom: "24px" }}>
        {mode === "create" ? "アイテム登録" : "アイテム編集"}
      </h1>

      {error && <div className="alert-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label">
            名前<span className="required">*</span>
          </label>
          <input
            type="text"
            className="form-input"
            required
            maxLength={255}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例: もののけ姫 / 波佐見焼 湯呑"
          />
        </div>

        <div className="form-group">
          <label className="form-label">
            種類（メインカテゴリ）<span className="required">*</span>
          </label>
          <input
            type="text"
            list="categoryOptions"
            className="form-input"
            required
            maxLength={100}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="候補から選択または自由入力（例: 小皿、湯呑、オルゴール）"
          />
          <datalist id="categoryOptions">
            {categories.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
          <div className="category-suggestions">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className="category-chip-btn"
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">追加の種類タグ（任意・読点「、」区切り）</label>
          <input
            type="text"
            className="form-input"
            maxLength={200}
            value={extraTags}
            onChange={(e) => setExtraTags(e.target.value)}
            placeholder="例: ガラス、インテリア"
          />
        </div>

        <div className="form-group">
          <label className="form-label">販売地</label>
          <input
            type="text"
            className="form-input"
            maxLength={100}
            value={salesLocation}
            onChange={(e) => setSalesLocation(e.target.value)}
            placeholder="例: 北海道、長崎県、デンマーク"
          />
        </div>

        <div className="form-group">
          <label className="form-label">値段（円）</label>
          <input
            type="number"
            className="form-input"
            min={0}
            step={1}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="例: 2530"
          />
        </div>

        <div className="form-group">
          <label className="form-label">窯元・作り手・店舗</label>
          <input
            type="text"
            className="form-input"
            maxLength={255}
            value={maker}
            onChange={(e) => setMaker(e.target.value)}
            placeholder="例: 函館オルゴール堂 / 翁明窯元"
          />
        </div>

        <div className="form-group">
          <label className="form-label">日付（Date / 購入日）</label>
          <input
            type="date"
            className="form-input"
            value={purchaseDate}
            onChange={(e) => setPurchaseDate(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              cursor: "pointer",
              fontWeight: 500,
              fontSize: "14px",
            }}
          >
            <input
              type="checkbox"
              checked={isSelectShop}
              onChange={(e) => setIsSelectShop(e.target.checked)}
              style={{ width: "16px", height: "16px" }}
            />
            セレクトショップで購入
          </label>
        </div>

        <div className="form-group">
          <label className="form-label">プレゼント</label>
          <input
            type="text"
            className="form-input"
            maxLength={255}
            value={giftInfo}
            onChange={(e) => setGiftInfo(e.target.value)}
            placeholder="例: 友人からの贈り物（空欄可）"
          />
        </div>

        <div className="form-group">
          <label className="form-label">関連リンク</label>
          <input
            type="url"
            className="form-input"
            value={relatedUrl}
            onChange={(e) => setRelatedUrl(e.target.value)}
            placeholder="https://example.com"
          />
        </div>

        <div className="form-group">
          <label className="form-label">メモ</label>
          <textarea
            className="form-textarea"
            maxLength={5000}
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="旅の思い出や使い心地など自由に記入できます"
          />
        </div>

        <div className="form-group">
          <label className="form-label">写真（Files &amp; media）</label>
          <div
            className={`photo-upload-section ${dragging ? "dragging" : ""}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            <div>クリックまたはドラッグ＆ドロップで画像を追加</div>
            <div
              style={{
                color: "var(--text-secondary)",
                fontSize: "13px",
                marginTop: "6px",
              }}
            >
              対応形式: JPG, PNG, GIF, WebP｜最大10MB（大きな写真は自動で最適化されます）
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            style={{ display: "none" }}
            accept="image/jpeg,image/png,image/gif,image/webp"
            multiple
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />

          {(existingPhotos.length > 0 || pendingPhotos.length > 0) && (
            <div className="photo-preview">
              {existingPhotos.map((url) => (
                <div key={url} className="photo-item">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="登録済み画像" />
                  <button
                    type="button"
                    className="remove-btn"
                    onClick={() => removeExisting(url)}
                    aria-label="画像を削除"
                  >
                    ×
                  </button>
                </div>
              ))}
              {pendingPhotos.map((p) => (
                <div key={p.id} className="photo-item">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.previewUrl} alt={p.file.name} />
                  <button
                    type="button"
                    className="remove-btn"
                    onClick={() => removePending(p.id)}
                    aria-label="画像を削除"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: "flex", gap: "14px", marginTop: "32px" }}>
          <Link
            href={mode === "create" ? "/" : `/items/${initialItem!.id}`}
            className="btn btn-outline"
          >
            キャンセル
          </Link>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
          >
            {submitting
              ? "保存中..."
              : mode === "create"
                ? "登録する"
                : "更新する"}
          </button>
        </div>
      </form>
    </div>
  );
}
