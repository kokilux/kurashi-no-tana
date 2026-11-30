export interface SeedItemInput {
  name: string;
  category: string;
  salesLocation: string | null;
  price: number | null;
  maker: string | null;
  memo: string | null;
  createdAt: string;
}

export const DEFAULT_CATEGORIES = ["皿", "カップ", "花器", "雑貨"] as const;

export const SEED_ITEMS: readonly SeedItemInput[] = [
  {
    "name": "君をのせて",
    "category": "オルゴール",
    "salesLocation": "北海道",
    "price": null,
    "maker": "小樽オルゴール堂",
    "memo": null,
    "createdAt": "2020-11-14T00:00:00.000Z"
  },
  {
    "name": "琉球ガラス",
    "category": "コップ",
    "salesLocation": "沖縄県",
    "price": 200,
    "maker": null,
    "memo": null,
    "createdAt": "2021-10-15T00:00:00.000Z"
  },
  {
    "name": "小田原焼",
    "category": "縁高皿",
    "salesLocation": "福岡県",
    "price": 1800,
    "maker": "翁明窯元",
    "memo": null,
    "createdAt": "2022-03-03T00:00:00.000Z"
  },
  {
    "name": "伊万里焼",
    "category": "小皿",
    "salesLocation": "佐賀県",
    "price": 1750,
    "maker": "杏土窯",
    "memo": null,
    "createdAt": "2022-03-22T00:00:00.000Z"
  },
  {
    "name": "波佐見焼",
    "category": "湯呑",
    "salesLocation": "長崎県",
    "price": 700,
    "maker": null,
    "memo": null,
    "createdAt": "2022-03-22T00:00:00.000Z"
  },
  {
    "name": "ビードロ",
    "category": "コップ",
    "salesLocation": "長崎県",
    "price": 100,
    "maker": null,
    "memo": null,
    "createdAt": "2022-03-23T00:00:00.000Z"
  },
  {
    "name": "小代焼",
    "category": "小皿",
    "salesLocation": "長崎県",
    "price": 770,
    "maker": "一先窯",
    "memo": null,
    "createdAt": "2022-03-24T00:00:00.000Z"
  },
  {
    "name": "小鹿田焼",
    "category": "丸皿",
    "salesLocation": "大分県",
    "price": 1200,
    "maker": "民窯",
    "memo": null,
    "createdAt": "2022-03-25T00:00:00.000Z"
  },
  {
    "name": "備前焼",
    "category": "ぐい呑み",
    "salesLocation": "岡山県",
    "price": 4000,
    "maker": "素美庵",
    "memo": null,
    "createdAt": "2022-03-26T00:00:00.000Z"
  },
  {
    "name": "荻焼",
    "category": "湯呑",
    "salesLocation": "山口県",
    "price": 1100,
    "maker": null,
    "memo": null,
    "createdAt": "2022-03-29T00:00:00.000Z"
  },
  {
    "name": "砥部焼",
    "category": "小皿",
    "salesLocation": "愛媛県",
    "price": 1650,
    "maker": "Mustakivi",
    "memo": null,
    "createdAt": "2022-08-09T00:00:00.000Z"
  },
  {
    "name": "大谷焼",
    "category": "大鉢",
    "salesLocation": "徳島県",
    "price": 1650,
    "maker": "佳実窯",
    "memo": null,
    "createdAt": "2022-08-10T00:00:00.000Z"
  },
  {
    "name": "タイ食器",
    "category": "小物入れ",
    "salesLocation": "タイ",
    "price": null,
    "maker": null,
    "memo": "プレゼント: 碧未",
    "createdAt": "2022-08-31T00:00:00.000Z"
  },
  {
    "name": "ヒノキスプーン",
    "category": "スプーン",
    "salesLocation": "長野県",
    "price": 300,
    "maker": "道の駅",
    "memo": null,
    "createdAt": "2022-11-14T00:00:00.000Z"
  },
  {
    "name": "清水焼",
    "category": "ぐい呑み",
    "salesLocation": "京都府",
    "price": 2200,
    "maker": "陶谷窯",
    "memo": null,
    "createdAt": "2022-11-18T00:00:00.000Z"
  },
  {
    "name": "信楽焼",
    "category": "変形皿",
    "salesLocation": "滋賀県",
    "price": 1100,
    "maker": "長島アウトレット",
    "memo": "セレクトショップ",
    "createdAt": "2023-01-02T00:00:00.000Z"
  },
  {
    "name": "有田焼",
    "category": "角皿",
    "salesLocation": "佐賀県",
    "price": 1800,
    "maker": "東急ハンズ",
    "memo": "セレクトショップ",
    "createdAt": "2023-01-30T00:00:00.000Z"
  },
  {
    "name": "美濃焼",
    "category": "変形皿",
    "salesLocation": "岐阜県",
    "price": 465,
    "maker": "東急ハンズ",
    "memo": "セレクトショップ",
    "createdAt": "2023-01-30T00:00:00.000Z"
  },
  {
    "name": "輪島塗",
    "category": "箸",
    "salesLocation": "石川県",
    "price": 1450,
    "maker": null,
    "memo": null,
    "createdAt": "2023-02-10T00:00:00.000Z"
  },
  {
    "name": "九谷焼",
    "category": "箸置き",
    "salesLocation": "石川県",
    "price": 1440,
    "maker": "青郊窯",
    "memo": null,
    "createdAt": "2023-02-10T00:00:00.000Z"
  },
  {
    "name": "龍門司焼",
    "category": "縁高皿",
    "salesLocation": "鹿児島県",
    "price": 1800,
    "maker": "次郎太窯",
    "memo": null,
    "createdAt": "2023-02-14T00:00:00.000Z"
  },
  {
    "name": "桜島焼／薩摩焼",
    "category": "おちょこ",
    "salesLocation": "宮崎県",
    "price": 1000,
    "maker": "桜岳陶芸",
    "memo": null,
    "createdAt": "2023-02-15T00:00:00.000Z"
  },
  {
    "name": "溶岩焼",
    "category": "カップ＆ソーサー",
    "salesLocation": "宮崎県",
    "price": 1760,
    "maker": "村山陶芸",
    "memo": null,
    "createdAt": "2023-02-15T00:00:00.000Z"
  },
  {
    "name": "白川焼き",
    "category": "湯呑",
    "salesLocation": "熊本県",
    "price": 180,
    "maker": "白川水源",
    "memo": null,
    "createdAt": "2023-02-16T00:00:00.000Z"
  },
  {
    "name": "高千穂焼",
    "category": "湯呑",
    "salesLocation": "宮崎県",
    "price": 1600,
    "maker": "五峰窯",
    "memo": null,
    "createdAt": "2023-02-16T00:00:00.000Z"
  },
  {
    "name": "杉コースター",
    "category": "コースター",
    "salesLocation": "熊本県",
    "price": 1540,
    "maker": "道の駅",
    "memo": null,
    "createdAt": "2023-02-16T00:00:00.000Z"
  },
  {
    "name": "小鹿田焼 湯呑",
    "category": "湯呑",
    "salesLocation": "大分県",
    "price": 600,
    "maker": "柳瀬朝夫窯",
    "memo": null,
    "createdAt": "2023-02-18T00:00:00.000Z"
  },
  {
    "name": "出西焼",
    "category": "縁付き皿",
    "salesLocation": "島根県",
    "price": 2546,
    "maker": "出西窯",
    "memo": null,
    "createdAt": "2023-02-22T00:00:00.000Z"
  },
  {
    "name": "丹波焼",
    "category": "縁高皿",
    "salesLocation": "兵庫県",
    "price": 1540,
    "maker": "陶幸窯",
    "memo": null,
    "createdAt": "2023-02-26T00:00:00.000Z"
  },
  {
    "name": "流紋焼",
    "category": "おちょこ",
    "salesLocation": "福島県",
    "price": 410,
    "maker": null,
    "memo": null,
    "createdAt": "2023-03-29T00:00:00.000Z"
  },
  {
    "name": "会津塗",
    "category": "小皿",
    "salesLocation": "福島県",
    "price": 800,
    "maker": null,
    "memo": null,
    "createdAt": "2023-03-29T00:00:00.000Z"
  },
  {
    "name": "大堀相馬焼",
    "category": "湯呑",
    "salesLocation": "福島県",
    "price": 1760,
    "maker": null,
    "memo": null,
    "createdAt": "2023-03-29T00:00:00.000Z"
  },
  {
    "name": "美濃焼 お茶碗",
    "category": "お茶碗",
    "salesLocation": "岐阜県",
    "price": null,
    "maker": null,
    "memo": "プレゼント: 大河内",
    "createdAt": "2023-04-04T00:00:00.000Z"
  },
  {
    "name": "今治タオル",
    "category": "タオル",
    "salesLocation": "愛媛県",
    "price": 4950,
    "maker": "夢心地タオル",
    "memo": null,
    "createdAt": "2023-10-12T00:00:00.000Z"
  },
  {
    "name": "香港食器",
    "category": "コップ",
    "salesLocation": "香港",
    "price": 300,
    "maker": null,
    "memo": null,
    "createdAt": "2023-10-20T00:00:00.000Z"
  },
  {
    "name": "温泉タオル",
    "category": "バスタオル",
    "salesLocation": "愛知県",
    "price": 700,
    "maker": "ジブリパーク",
    "memo": null,
    "createdAt": "2023-10-23T00:00:00.000Z"
  },
  {
    "name": "コアウッド おぼん",
    "category": "おぼん",
    "salesLocation": "ハワイ",
    "price": null,
    "maker": "Reol",
    "memo": "プレゼント: 親",
    "createdAt": "2023-12-24T00:00:00.000Z"
  },
  {
    "name": "コアウッド 小皿",
    "category": "小皿",
    "salesLocation": "ハワイ",
    "price": null,
    "maker": "ABCストア",
    "memo": "プレゼント: 親",
    "createdAt": "2023-12-24T00:00:00.000Z"
  },
  {
    "name": "ロイヤル・コペンハーゲン ウォータリリー",
    "category": "ウォータリリー＆ペタル",
    "salesLocation": "デンマーク",
    "price": 1848,
    "maker": "アウトレット",
    "memo": "セレクトショップ",
    "createdAt": "2024-01-01T00:00:00.000Z"
  },
  {
    "name": "ロイヤル・コペンハーゲン カップ",
    "category": "カップ＆ソーサー",
    "salesLocation": "デンマーク",
    "price": 3273,
    "maker": "アウトレット",
    "memo": "セレクトショップ",
    "createdAt": "2024-01-01T00:00:00.000Z"
  },
  {
    "name": "トルコ食器",
    "category": "縁高皿",
    "salesLocation": "トルコ",
    "price": null,
    "maker": null,
    "memo": "プレゼント: 碧未",
    "createdAt": "2024-02-09T00:00:00.000Z"
  },
  {
    "name": "はちみつマドラー",
    "category": "スプーン",
    "salesLocation": "秋田県",
    "price": 253,
    "maker": "山のはちみつ屋",
    "memo": null,
    "createdAt": "2024-02-21T00:00:00.000Z"
  },
  {
    "name": "楢岡焼",
    "category": "ぐい呑み",
    "salesLocation": "秋田県",
    "price": 660,
    "maker": null,
    "memo": null,
    "createdAt": "2024-02-21T00:00:00.000Z"
  },
  {
    "name": "津軽焼き",
    "category": "お茶碗",
    "salesLocation": "青森県",
    "price": 2200,
    "maker": "津軽藩ねぶた村",
    "memo": null,
    "createdAt": "2024-02-23T00:00:00.000Z"
  },
  {
    "name": "津軽びいどろ",
    "category": "ぐい呑み",
    "salesLocation": "青森県",
    "price": 1221,
    "maker": "北洋硝子株式会社",
    "memo": null,
    "createdAt": "2024-02-23T00:00:00.000Z"
  },
  {
    "name": "ディズニー マグカップ",
    "category": "マグカップ",
    "salesLocation": "カリフォルニア",
    "price": 3000,
    "maker": "ディズニー",
    "memo": null,
    "createdAt": "2024-03-02T00:00:00.000Z"
  },
  {
    "name": "グランドキャニオン",
    "category": "ショットグラス",
    "salesLocation": "アリゾナ",
    "price": null,
    "maker": null,
    "memo": "プレゼント: 碧未",
    "createdAt": "2024-03-03T00:00:00.000Z"
  },
  {
    "name": "サンディエゴ海軍博物館",
    "category": "ショットグラス",
    "salesLocation": "カリフォルニア",
    "price": 1500,
    "maker": null,
    "memo": null,
    "createdAt": "2024-03-04T00:00:00.000Z"
  },
  {
    "name": "Warner Bros Studio",
    "category": "ショットグラス",
    "salesLocation": "カリフォルニア",
    "price": 1200,
    "maker": null,
    "memo": null,
    "createdAt": "2024-03-06T00:00:00.000Z"
  },
  {
    "name": "メキシコタイル",
    "category": "タイル",
    "salesLocation": "カリフォルニア",
    "price": null,
    "maker": null,
    "memo": null,
    "createdAt": "2024-03-06T00:00:00.000Z"
  },
  {
    "name": "松代焼",
    "category": "おちょこ",
    "salesLocation": "長野県",
    "price": 1600,
    "maker": null,
    "memo": null,
    "createdAt": "2024-03-18T00:00:00.000Z"
  },
  {
    "name": "Peter Rabbit",
    "category": "カップ＆ソーサー",
    "salesLocation": "イギリス",
    "price": null,
    "maker": null,
    "memo": "プレゼント: ゆうと",
    "createdAt": "2024-03-31T00:00:00.000Z"
  },
  {
    "name": "内原野焼",
    "category": "おちょこ",
    "salesLocation": "高知県",
    "price": null,
    "maker": null,
    "memo": "プレゼント: 横山",
    "createdAt": "2024-04-04T00:00:00.000Z"
  },
  {
    "name": "tetote",
    "category": "コップ",
    "salesLocation": "岐阜県",
    "price": null,
    "maker": null,
    "memo": "プレゼント: 野中",
    "createdAt": "2024-04-04T00:00:00.000Z"
  },
  {
    "name": "あわび焼き",
    "category": "丸皿",
    "salesLocation": "兵庫県",
    "price": 4950,
    "maker": "あわびウェア",
    "memo": null,
    "createdAt": "2024-04-28T00:00:00.000Z"
  },
  {
    "name": "いのちの名前 オルゴール",
    "category": "オルゴール",
    "salesLocation": "静岡県",
    "price": 2530,
    "maker": "浜名湖オルゴールミュージアム",
    "memo": null,
    "createdAt": "2024-05-30T00:00:00.000Z"
  },
  {
    "name": "人生のメリーゴーランド オルゴール",
    "category": "オルゴール",
    "salesLocation": "滋賀県",
    "price": 2860,
    "maker": "黒壁オルゴール館",
    "memo": null,
    "createdAt": "2024-07-13T00:00:00.000Z"
  },
  {
    "name": "水茎焼",
    "category": "おちょこ",
    "salesLocation": "滋賀県",
    "price": 600,
    "maker": "黒壁24号館・陶芸工房ほっこくがま",
    "memo": null,
    "createdAt": "2024-07-13T00:00:00.000Z"
  },
  {
    "name": "黒壁ガラス",
    "category": "スプーン",
    "salesLocation": "滋賀県",
    "price": 605,
    "maker": "黒壁ガラス館",
    "memo": null,
    "createdAt": "2024-07-13T00:00:00.000Z"
  },
  {
    "name": "布引焼",
    "category": "小皿",
    "salesLocation": "滋賀県",
    "price": 1320,
    "maker": "彦根みやげ本陣",
    "memo": null,
    "createdAt": "2024-07-15T00:00:00.000Z"
  },
  {
    "name": "信楽焼 おちょこ",
    "category": "おちょこ",
    "salesLocation": "滋賀県",
    "price": 1200,
    "maker": "彦根みやげ本陣",
    "memo": null,
    "createdAt": "2024-07-15T00:00:00.000Z"
  },
  {
    "name": "杓子",
    "category": "料理ベラ",
    "salesLocation": "広島県",
    "price": 450,
    "maker": "お土産の店ほしで",
    "memo": null,
    "createdAt": "2024-08-27T00:00:00.000Z"
  },
  {
    "name": "萩焼 おちょこ",
    "category": "おちょこ",
    "salesLocation": "山口県",
    "price": 1850,
    "maker": "泉流山",
    "memo": null,
    "createdAt": "2024-09-01T00:00:00.000Z"
  },
  {
    "name": "軽井沢彫",
    "category": "黒文字",
    "salesLocation": "長野県",
    "price": 1650,
    "maker": "一彫堂",
    "memo": null,
    "createdAt": "2024-09-15T00:00:00.000Z"
  },
  {
    "name": "笠間焼 徳利",
    "category": "徳利",
    "salesLocation": "茨城県",
    "price": 4620,
    "maker": "小林哲也",
    "memo": null,
    "createdAt": "2024-11-17T00:00:00.000Z"
  },
  {
    "name": "笠間焼 おちょこ",
    "category": "おちょこ",
    "salesLocation": "茨城県",
    "price": 1000,
    "maker": null,
    "memo": null,
    "createdAt": "2024-11-17T00:00:00.000Z"
  },
  {
    "name": "阿波藍",
    "category": "メガネケース",
    "salesLocation": "徳島県",
    "price": 660,
    "maker": null,
    "memo": null,
    "createdAt": "2024-11-19T00:00:00.000Z"
  },
  {
    "name": "大谷焼 おちょこ",
    "category": "おちょこ",
    "salesLocation": "徳島県",
    "price": 1320,
    "maker": "森陶器",
    "memo": null,
    "createdAt": "2024-11-19T00:00:00.000Z"
  },
  {
    "name": "スミソニアン",
    "category": "ショットグラス",
    "salesLocation": "ワシントンDC",
    "price": 1500,
    "maker": null,
    "memo": null,
    "createdAt": "2024-12-17T00:00:00.000Z"
  },
  {
    "name": "NASA",
    "category": "ショットグラス",
    "salesLocation": "テキサス",
    "price": 1500,
    "maker": null,
    "memo": null,
    "createdAt": "2024-12-19T00:00:00.000Z"
  },
  {
    "name": "萬古焼",
    "category": "おちょこ",
    "salesLocation": "三重県",
    "price": null,
    "maker": "他抜きだんらん亭",
    "memo": "プレゼント: 碧未",
    "createdAt": "2025-03-01T00:00:00.000Z"
  },
  {
    "name": "Ernst",
    "category": "縁付き皿",
    "salesLocation": "スエーデン",
    "price": 2200,
    "maker": "VERA design & interior",
    "memo": null,
    "createdAt": "2025-07-22T00:00:00.000Z"
  },
  {
    "name": "Sagaform",
    "category": "コップ",
    "salesLocation": "スエーデン",
    "price": 550,
    "maker": "Spiralen",
    "memo": "セレクトショップ",
    "createdAt": "2025-07-22T00:00:00.000Z"
  },
  {
    "name": "中古皿",
    "category": "丸皿",
    "salesLocation": "スエーデン",
    "price": 550,
    "maker": "Spiralen",
    "memo": "セレクトショップ",
    "createdAt": "2025-07-22T00:00:00.000Z"
  },
  {
    "name": "Aida",
    "category": "丸皿",
    "salesLocation": "デンマーク",
    "price": 950,
    "maker": "Cervera",
    "memo": "セレクトショップ",
    "createdAt": "2025-07-23T00:00:00.000Z"
  },
  {
    "name": "モンゴルボール",
    "category": "大鉢",
    "salesLocation": "モンゴル",
    "price": null,
    "maker": null,
    "memo": "セレクトショップ",
    "createdAt": "2025-09-06T00:00:00.000Z"
  },
  {
    "name": "バッチャン焼き",
    "category": "小物入れ",
    "salesLocation": "ベトナム",
    "price": null,
    "maker": null,
    "memo": "プレゼント: 碧未",
    "createdAt": "2025-09-21T00:00:00.000Z"
  },
  {
    "name": "台湾小皿",
    "category": "小皿",
    "salesLocation": "台湾",
    "price": 2000,
    "maker": "未来市",
    "memo": null,
    "createdAt": "2025-11-02T00:00:00.000Z"
  },
  {
    "name": "コップ オーストラリア",
    "category": "コップ",
    "salesLocation": "オーストラリア",
    "price": 700,
    "maker": "low head",
    "memo": null,
    "createdAt": "2025-12-29T00:00:00.000Z"
  },
  {
    "name": "コアラ ショットグラス",
    "category": "ショットグラス",
    "salesLocation": "オーストラリア",
    "price": 200,
    "maker": "Paddy's market",
    "memo": null,
    "createdAt": "2026-01-04T00:00:00.000Z"
  },
  {
    "name": "ブーメラン",
    "category": "雑貨",
    "salesLocation": "オーストラリア",
    "price": 700,
    "maker": "Paddy's markets",
    "memo": null,
    "createdAt": "2026-01-04T00:00:00.000Z"
  },
  {
    "name": "ワインスタンド",
    "category": "雑貨",
    "salesLocation": "オーストラリア",
    "price": 1500,
    "maker": "Paddy's markets",
    "memo": null,
    "createdAt": "2026-01-04T00:00:00.000Z"
  },
  {
    "name": "アデリアグラス",
    "category": "ぐい呑み",
    "salesLocation": "愛知県",
    "price": null,
    "maker": null,
    "memo": null,
    "createdAt": "2026-03-01T00:00:00.000Z"
  },
  {
    "name": "萩焼 湯呑",
    "category": "湯呑",
    "salesLocation": "山口県",
    "price": null,
    "maker": "ケユカ？",
    "memo": null,
    "createdAt": "2026-03-01T00:00:00.000Z"
  }
];
