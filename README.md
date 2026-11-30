# 暮らしの棚（kurashi-no-tana）

器・ガラス・生活道具・お土産などの大切な持ち物を写真とともに記録し、「いつ・どんな場面で使ったか」を振り返るための Web アプリケーションです。  
**Next.js 16 (App Router / TypeScript)** で構築されており、**Notion データベースとのリアルタイム双方向連携**（または Vercel Blob / ローカル保存）に対応しています。

## Notion データベース連携の対応プロパティ

元の Notion データベース（`00ead7a1c0c24277bfbaf76ede619118`）の列構成にそのまま対応しています：

| Notion 列名 | Notion 型 | アプリ内の扱い |
| --- | --- | --- |
| 名前 / Name | `title` | アイテム名 |
| 種類 | `multi_select` / `select` | メインカテゴリ＋複数タグ絞り込み |
| 販売地 | `select` / `rich_text` | 販売地（例: 北海道、沖縄県） |
| 値段 | `number` | 値段（円） |
| 窯元 | `rich_text` / `select` | 窯元・作り手・店舗（例: 函館オルゴール堂） |
| Date | `date` | 日付・購入日 |
| Files & media | `files`（＋ページカバー） | 写真（1時間期限切れしない認証付きプロキシ配信＆直接アップロード対応） |
| セレクトショップ | `checkbox` | セレクトショップ購入バッジ |
| プレゼント | `rich_text` / `select` 等 | プレゼント情報 |
| 関連リンク | `url` / `rich_text` | 外部リンク表示 |
| メモ / 使用回数 / 使用履歴 | `rich_text` / `number` | 初回接続時に不足していれば自動追加し、使用シーン・回数を Notion 側に記録 |

## Vercel で Notion 連携を有効にする手順（約2分）

1. **[Notion インテグレーション作成ページ](https://www.notion.so/profile/integrations)** を開き、**「新しいインテグレーション」** を作成します（種類: 内部 / コンテンツの読み取り・更新・挿入をオン）。
2. 発行された **内部インテグレーションシークレット（`ntn_...`）** をコピーします。
3. Notion で [器のデータベースページ](https://app.notion.com/p/00ead7a1c0c24277bfbaf76ede619118?v=9a6d6b8f46d84ef7bd85fe2326e33ee5) を開き、右上の **`•••` → `接続（Connections）`** から、手順1で作ったインテグレーションを追加します。
4. Vercel ダッシュボード（`kurashi-no-tana` → **Settings** → **Environment Variables**）に以下を追加して **Redeploy** します：
   - `NOTION_API_KEY`: 手順2のトークン（`ntn_...`）
   - （既に設定済み）`NOTION_DATABASE_ID`: `00ead7a1c0c24277bfbaf76ede619118`
   - （任意・自分専用ログインにする場合）`APP_LOGIN_EMAIL` と `APP_LOGIN_PASSWORD`

## ローカル開発での起動手順

```bash
npm install
npm run dev
```

## テスト・ビルド

```bash
npm run typecheck
npm test
npm run build
```
