# 松川村 火の見櫓 3D観察室

長野県北安曇郡松川村に残る火の見櫓（9基のうち1基）を、ブラウザで回して見られる3D参考模型です。
noteの記事「役目を終えていく、火の見櫓。― 松川村に残る9基の記録 ―」に埋め込むために作りました。

- `index.html` … ページ本体
- `app.js` … ビューア（three.js 0.187.0 を同梱してまとめたもの。元のコードは `app.src.js`）
- `tower_lite.glb` … 櫓の3Dモデル

草地・田畑・家並み・山並みはすべて雰囲気のための演出で、実際の地形や植生を再現したものではありません。
櫓の寸法や写っていない面も推定を含む参考再現です。


## 松川村の火の見やぐらめぐり

- [3Dマップ（公開版）](https://yoshiharumatsumoto-newtral.github.io/matsukawa-hinomi-3d/map/) — 9地区を北アルプスの地形とともにめぐる
- [写真でめぐる](https://yoshiharumatsumoto-newtral.github.io/matsukawa-hinomi-3d/map/?photos) — 3D非対応の端末でも閲覧可能
- [3D観察室](https://yoshiharumatsumoto-newtral.github.io/matsukawa-hinomi-3d/) — 共通の参考模型を回して観察
- [Google マイマップ](https://www.google.com/maps/d/viewer?mid=1sYpe8dNRpS52ptyjKFGAB7LAv4wxIjY) — 実際の位置を確認

スマートフォンではメニュー内から、写真版ではページ上部から作品を共有できます。
現地の姿は各地区の実写写真や「道から見る」で確認してください。3Dマップの模型は共通の参考模型であり、各櫓の形状・寸法を正確に再現したものではありません。

### 公開・展示時の確認

- 3D地図が読み込めないときは写真版に切り替わります。
- 公民館などで展示する場合は、対応するブラウザと端末で事前に3D描画・巡回・全画面表示をご確認ください。
- Google Maps APIの認証情報は必要なAPIとHTTPリファラーに制限し、予算通知・利用量を管理してください。予算通知のみでは課金は自動停止しません。
