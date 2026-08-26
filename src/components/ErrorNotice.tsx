import { ApiError } from "../lib/api";

/**
 * エラー表示。Cloudflare Access のログイン切れらしい場合は、
 * Service Worker を経由しない /login への遷移ボタンを出して再認証させる。
 * 個人用途アプリのため、詳細(ステータスコードやレスポンス本文など)も
 * 折りたたみで表示し、原因調査をしやすくする。
 */
export default function ErrorNotice({ error }: { error: unknown }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : String(error);
  const authLikely = error instanceof ApiError && error.authLikely;
  const detail = error instanceof ApiError ? error.detail : undefined;
  return (
    <div className="notice notice--error">
      <p>{message}</p>
      {authLikely && (
        <button
          className="btn btn--accent"
          onClick={() => window.location.assign("/login")}
        >
          ログイン
        </button>
      )}
      {detail && (
        <details className="notice__detail">
          <summary>詳細を見る</summary>
          <pre>{detail}</pre>
        </details>
      )}
    </div>
  );
}
