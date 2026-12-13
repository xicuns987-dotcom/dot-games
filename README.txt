GitHub Pages + Firebase で動かす手順
1. Firebase コンソールでプロジェクトを作り、「Realtime Database」を作成する。
2. Realtime Database の「ルール」に database.rules.json の中身を貼って公開する。
3. プロジェクトの設定 > マイアプリ > ウェブアプリ を追加し、表示される firebaseConfig を
   firebase-config.js の window.FIREBASE_CONFIG に貼る（databaseURL が必須）。
4. このフォルダの中身をそのまま GitHub リポジトリに置き、Settings > Pages で公開する。
5. 公開したURLを2台で開き、「オンライン対戦」でルームを作る/入る。
注意: ルールは誰でも rooms を読み書きできる簡易版です。5桁の番号を知っている人が入れます。
