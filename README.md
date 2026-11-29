# 暮らしの棚（kurashi-no-tana）

器・ガラス・生活道具などの大切な持ち物を写真とともに記録し、「いつ・どんな場面で使ったか」を振り返るための Web アプリケーションです。

## 主な機能

- **マイ棚（アイテム管理）**: 名前・カテゴリ（既存候補＋自由入力）・販売地・値段・窯元・メモ・複数画像の登録・編集・削除
- **使用履歴の記録**: 「朝食・昼食・夕食・来客・飾り」などのシーンを選んでワンクリックで使用回数をカウント・履歴保存
- **カテゴリ絞り込み & 発見ページ**: カテゴリ別一覧、人気カテゴリ集計、最近登録したアイテムの振り返り
- **ユーザー認証・分離**: Spring Security による会員登録・ログイン・ログアウト、CSRF 保護、ユーザーごとのデータ分離

## 技術スタック

- **Java 17** / **Spring Boot 3.3.5**
- **Spring MVC + Thymeleaf**（サーバーサイドレンダリング + Fetch API）
- **Spring Security 6**（フォーム認証・BCrypt・CSRF 保護）
- **Spring Data JPA / Hibernate**
- **H2 Database**（ローカル開発・テスト用インメモリ DB）/ **PostgreSQL**（本番運用）

## クイックスタート（ローカル開発環境）

### 前提条件
- JDK 17 以上

### 起動手順

デフォルトで `dev` プロファイル（H2 インメモリ DB）が有効なため、PostgreSQL の準備なしでそのまま起動できます。

```bash
./mvnw spring-boot:run
```

ブラウザで `http://localhost:8080` にアクセスしてください。

- **開発用デモアカウント**（`dev` プロファイル起動時のみ自動作成）
  - メールアドレス: `demo@example.com`
  - パスワード: `password123`
- **H2 コンソール**（`dev` プロファイルのみ有効）
  - URL: `http://localhost:8080/h2-console`
  - JDBC URL: `jdbc:h2:mem:devdb` / User Name: `sa` / Password: （空欄）

## 本番・PostgreSQL 環境での起動

`.env.example` を参考に環境変数を設定し、`prod` プロファイルで起動します。

```bash
cp .env.example .env
export $(grep -v '^#' .env | xargs)
./mvnw spring-boot:run
```

初期データを PostgreSQL に投入する場合は `scripts/import_items.sql` を利用できます。

```bash
psql -U "$DB_USERNAME" -d kurashi -f scripts/import_items.sql
```

## テストの実行

JUnit 5・Mockito・MockMvc によるユニットテストおよび統合テストを実行します。

```bash
./mvnw test
```

## 主なエンドポイント

### Web 画面
| メソッド | パス | 説明 |
| --- | --- | --- |
| `GET` | `/` | マイ棚（アイテム一覧） |
| `GET` | `/category/{category}` | カテゴリ別一覧 |
| `GET` | `/items/new` | アイテム新規登録画面 |
| `GET` | `/items/{id}` | アイテム詳細・使用記録画面 |
| `GET` | `/items/{id}/edit` | アイテム編集画面 |
| `GET` | `/discovery` | 発見ページ（人気カテゴリ・新着） |
| `GET/POST` | `/login`, `/register`, `/logout` | 認証画面・処理 |

### REST API（要ログイン・変更系は CSRF トークン必須）
| メソッド | パス | 説明 |
| --- | --- | --- |
| `GET` | `/api/items` | ログインユーザーのアイテム一覧取得 |
| `POST` | `/api/items` | アイテム新規作成 |
| `GET` | `/api/items/{id}` | アイテム詳細取得 |
| `PUT` | `/api/items/{id}` | アイテム更新 |
| `DELETE` | `/api/items/{id}` | アイテム削除（関連使用ログ・アップロード画像も削除） |
| `POST` | `/api/items/upload-image` | 画像アップロード（JPG/PNG/GIF/WebP、最大10MB） |
| `GET` | `/api/usage-logs/item/{itemId}` | アイテム別使用履歴取得 |
| `POST` | `/api/usage-logs` | 使用履歴の記録・使用回数のアトミック加算 |
| `GET` | `/api/discovery/recent` | 最近登録されたアイテム取得 |
| `GET` | `/api/discovery/popular-categories` | 人気カテゴリ集計取得 |
