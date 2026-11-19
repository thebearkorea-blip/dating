/**
 * 앱 UI 문구(일본어) 전부. 같은 뜻의 문구가 src/product/strings.ja.ts 에 있으면 그 표현을 그대로 썼다.
 * 캐릭터 이름 등 값은 {name} 대신 함수 인자로 받는다.
 */
export const s = {
  appName: "ONDAY",
  charName: "チュ・ヨヌ",
  charShort: "ヨヌ",
  charInitial: "ヨ",

  tab: { chat: "トーク", him: "ヨヌ", memories: "思い出", settings: "設定" },

  common: {
    back: "戻る",
    close: "閉じる",
    cancel: "やめる",
    next: "次へ",
    save: "保存",
    retry: "もう一度試す",
    loading: "読み込み中",
    error: "うまくいきませんでした。もう一度お試しください。",
    search: "検索",
    menu: "メニュー",
  },

  // ログイン
  login: {
    title: "ようこそ",
    lead: "ヨヌとのトークを始めるには、ログインしてください。",
    apple: "Appleでサインイン",
    line: "LINEでログイン",
    google: "Googleでログイン",
    mockNote: "開発用の仮ログインです。",
  },

  // 通知
  push: {
    title: "通知について",
    body: "ヨヌからのメッセージを通知でお知らせします。",
    allow: "通知をオンにする",
    later: "あとで",
    settingsRow: "通知",
    settingsOn: "オン",
    settingsEnable: "通知をオンにする",
    settingsDenied: "iPhoneの設定アプリで通知を許可してください。",
    settingsOpen: "設定を開く",
  },

  // 온보딩
  onboarding: {
    title: "はじめまして",
    lead: "ヨヌにあなたのことを教えてください。",
    name: "彼になんて呼んでほしいですか?",
    birthYear: "生まれ年",
    birthYearPlaceholder: "例：1995",
    city: "お住まいの都市",
    aiTitle: "ヨヌはAIキャラクターです",
    aiBody: "ヨヌは実在の人物ではなく、AIキャラクターです。メッセージはすべてAIが書いています。聞かれれば、いつでもそう答えます。",
    aiCheck: "ヨヌがAIキャラクターであることを理解しました",
    sendTitle: "会話の送信について",
    sendBody: "ヨヌの返信を作るため、あなたのメッセージは外部のAIサービス(言語モデル提供事業者)に送信されます。",
    sendCheck: "会話が外部のAIサービスに送信されることに同意します",
    termsCheck: "利用規約とプライバシーポリシーに同意します",
    terms: "利用規約",
    privacy: "プライバシーポリシー",
    start: "はじめる",
    errInvalid: "すべての項目を入力し、同意にチェックしてください。",
    errYear: "生まれ年は4桁の西暦で入力してください。",
    errGeneric: "うまくいきませんでした。もう一度お試しください。",
  },

  // 18歳未満
  blocked: {
    title: "ご利用いただけません",
    body: "申し訳ありませんが、このアプリは18歳以上の方のみご利用いただけます。",
  },

  // 強制アップデート
  update: {
    title: "アップデートが必要です",
    body: "このバージョンはご利用いただけなくなりました。App Storeから最新版にアップデートしてください。",
    button: "App Storeを開く",
  },

  // トーク一覧
  talk: {
    title: "トーク",
    searchPlaceholder: "検索",
    noMessage: "まだメッセージはありません",
    photoPreview: "写真",
    unread: (n: number) => `未読${n}件`,
  },

  // トーク画面(대화방)
  room: {
    openProfile: "ヨヌのプロフィールを見る",
    search: "検索",
    menu: "メニュー",
    placeholder: "メッセージ",
    send: "送信",
    plus: "追加",
    photo: "写真",
    sticker: "スタンプ",
    mic: "音声",
    read: "既読",
    delivered: "配信済み",
    sending: "送信中",
    failed: "送信できませんでした · タップして再送",
    offline: "オフラインです。つながったら送信されます。",
    typing: "ヨヌが入力中",
    today: "今日",
    yesterday: "昨日",
    emptyTitle: "まもなくヨヌから最初のメッセージが届きます",
    emptyBody: "彼のほうから最初にメッセージが届きます。このアプリを開いたままにしておいてね。",
    replyingTo: (name: string) => `${name}に返信`,
    replyingToYourself: "自分に返信",
    cancelReply: "返信をやめる",
    you: "あなた",
    photoAlt: "ヨヌからの写真",
    quotePhoto: "写真",
    jumpToQuote: "元のメッセージへ移動",
    reactionBy: (emoji: string) => `${emoji}でリアクションしました`,
    loadFailed: "メッセージを読み込めませんでした。",
  },
  menu: {
    title: "メッセージの操作",
    react: "リアクション",
    reply: "返信",
    copy: "コピー",
    copied: "コピーしました",
    close: "メニューを閉じる",
  },
  photo: { close: "閉じる", reply: "返信" },

  // プロフィール
  him: {
    aiTag: "AIキャラクター",
    meta: "34歳・俳優・ソウル",
    debutIn: (days: number) => `放送開始まであと${days}日`,
    debutTomorrow: "放送開始は明日",
    debutToday: "放送開始当日",
    today: "今日",
    openChat: "トークへ",
    about: "ヨヌについて",
    aboutBody: "ヨヌはAIキャラクターです。実在の人物ではありません。",
  },

  // 思い出
  memories: {
    title: "あなたについて覚えていること",
    empty: "まだ何もありません。あなたのこと、もっと聞かせてください。",
    forget: "忘れる",
    confirmTitle: "この思い出を忘れますか?",
    confirmBody: "忘れると、ヨヌはこのことを覚えていません。",
    confirmYes: "忘れる",
  },

  // 設定
  settings: {
    title: "設定",
    profileSection: "プロフィール",
    name: "お名前",
    city: "都市",
    receiveSection: "メッセージ",
    timeZone: "タイムゾーン",
    messagesFrom: "メッセージを受け取る時間",
    from: "から",
    until: "まで",
    less: "減らす",
    more: "増やす",
    maxPerDay: "彼からの1日のメッセージ上限",
    maxPerDayUnit: (n: number) => `${n}通`,
    save: "保存",
    saved: "保存しました",
    planSection: "プラン",
    planFree: "プラン：無料",
    planPaid: "プラン：有料",
    planPaidEnds: (date: string) => `プラン：有料 · ${date}に終了`,
    planPaidRenews: (date: string) => `プラン：有料 · ${date}に更新`,
    quota: (limit: number, left: number) => `1日${limit}回まで · 今日はあと${left}回`,
    price: "月額500円",
    features: "1日100メッセージ · 写真",
    noGrowth: "お支払いが彼の成長に影響することはありません。",
    subscribe: "登録する",
    dataSection: "データ",
    dataNote: "あなたのデータはあなたのものです。会話を削除しても関係は残りますが、最初からやり直しになります。",
    deleteConversations: "すべての会話を削除",
    deleteConversationsConfirm: "本当に会話を削除する",
    deleteAccount: "アカウントを削除",
    deleteAccountConfirm: "本当にアカウントを削除する",
    deleteAccountBody: "アカウントを削除すると、保存している情報はすべて消えます。この操作は取り消せません。",
    deleteAccountWarn: "削除を続けると、会話・思い出・設定がすべて消去されます。",
    keep: "やめる",
    signOut: "ログアウト",
    legalSection: "規約・ご案内",
    terms: "利用規約",
    privacy: "プライバシーポリシー",
    tokushoho: "特定商取引法に基づく表記",
    safety: "安全について",
    support: "サポート",
  },

} as const;
