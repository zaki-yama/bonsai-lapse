# Cloudflare Access トラブルシューティング

「通信に失敗しました。ログインが必要かもしれません」「ログインセッションが切れています」が
出て機能が使えないときの調査手順。

## 0. ログインしても直らない場合は Service Worker を疑う

Access のログイン完了後、ブラウザは `https://<アプリ>/cdn-cgi/access/authorized?...` に
戻され、ここで Access のエッジが `CF_Authorization` Cookie をセットする。Service Worker の
`navigateFallback` がこのナビゲーションを横取りしてキャッシュ済みの `index.html` を返すと、
リクエストがエッジに届かず Cookie がセットされないため、何度ログインしても失敗し続ける。

`vite.config.ts` の `navigateFallbackDenylist` に `/^\/cdn-cgi\//` を入れて対策済み。
ただし修正前の Service Worker が入っている端末では、新しい `sw.js` の取得自体が Access に
弾かれて更新されないため、一度だけサイトデータ(Service Worker)を削除する必要がある。
ログイン後に URL が `/cdn-cgi/access/authorized` のままアプリ画面が出ていたらこのケース。

## 1. まずアプリの「詳細を見る」で切り分ける

エラー通知の「詳細を見る」を開くと、ステータスコード・Content-Type・レスポンス本文の
先頭が表示される([src/lib/api.ts](../src/lib/api.ts) の `ApiError.detail`)。

- `通信に失敗しました` → `fetch` 自体が失敗している(ネットワーク断、クロスオリジン
  リダイレクトなど)。Access のログインセッションが無い状態でこのメッセージが出るのは想定内。
- `ログインセッションが切れています` → レスポンスが JSON でない(Access のログイン画面や
  Access Denied ページが返ってきている)。
- それ以外 → API 自体がエラーを返している。Access ではなくアプリ側の問題の可能性が高い。

## 2. Zero Trust ダッシュボードのアクセスログを見る

`Zero Trust` → `Logs` → `Access` で、該当リクエストが `Allow` か `Block` かを確認できる。
`Block` の場合は理由(ポリシーのメールアドレス不一致など)も表示される。原因特定に一番確実。

## 3. ポリシーのメールアドレスを確認

`Access` → `Applications` → 対象アプリ → `Policies` の `Include: Emails` が、実際に
Google でログインしたアカウントと完全一致しているか確認する(タイポ・別アカウントで
ログインしてしまうケースを見落としがち)。

## 4. Cookie を確認する

開発者ツール(iPhone なら Mac に接続して Web Inspector)の `Application/Storage` →
Cookies で、対象ドメイン(例: `bonsai-lapse.<account>.workers.dev`)に `CF_Authorization`
が存在するか、有効期限が切れていないかを確認する。

## 5. Session Duration を確認・延長する

`Access` → `Applications` → 対象アプリの設定で `Session Duration` を確認する。短いと
頻繁に再ログインが必要になる(README では 1 ヶ月程度への延長を推奨)。

## 6. curl で手動確認する

```sh
# 未認証だと 302 で cloudflareaccess.com へ飛ぶ(これは正常な挙動)
curl -I https://bonsai-lapse.<account>.workers.dev/api/status

# ブラウザから CF_Authorization の値をコピーして試すと、
# Access 越しに Worker まで届くか確認できる
curl -I https://bonsai-lapse.<account>.workers.dev/api/status \
  -H "Cookie: CF_Authorization=<ブラウザから取得した値>"
```

## 7. `wrangler tail` で Worker まで到達しているか確認する

```sh
npx wrangler tail
```

リクエストがログに出てこない場合、Access のエッジ側でブロックされていてそもそも Worker
まで届いていない(＝ Access 側の問題)。ログに出ているのに正常に動かない場合はアプリ側の
問題。

## 8. PWA(ホーム画面アイコン)特有の注意

ホーム画面に追加したアイコン(standalone 表示)からログインで別ドメイン(Access の
ログイン画面・Google の認証画面)に遷移すると、通常の Safari に切り替わることがある。
ログイン完了後は必ずホーム画面アイコンに戻ってから使う(Safari のタブに残ったままだと
別インスタンス扱いになる)。

ただし PWA だけでなく通常の Safari タブでも同様の症状が再現したケースがあり、原因が
Access 側の一時的な状態(セッションの反映タイミングなど)にあった可能性もある。再試行で
解消することもあるため、上記の手順で原因が特定できない場合は時間を置いて再試行するのも
一つの手。
