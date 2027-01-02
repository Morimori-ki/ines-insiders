/*
 * Instant, offline reading of a purchase description, e.g.
 *   "¥12,000 dinner in Osaka, Apple Pay"   "HK$800 Wellcome"   "Agoda hotel 2,400 HKD"
 * Returns only what it found; the page fills the rest with defaults or asks Claude.
 * Foreign amounts are converted with APPROX rates (HKD per unit) — rough, labelled as such.
 */
(function (root) {
  const APPROX = { date: "2026-12", JPY: 0.052, CNY: 1.08, KRW: 0.0056, TWD: 0.24, THB: 0.22, MOP: 0.97, SGD: 5.8, USD: 7.78, EUR: 8.4, GBP: 9.9, AUD: 5.1, CAD: 5.5, NZD: 4.4 };

  // currency tokens, checked in order (longer/more specific first)
  // Latin codes and names count only as whole words: "toothbrush" holds "thb", "Fleur" holds "eur", "Americano" holds "america".
  // "mop" and "CNY" are also a mop and Chinese New Year: in small letters, or for CNY always, they need the number beside them.
  const CUR = [
    [/hk\$|hkd|港幣|港元/i, "HKD"], [/(?<![a-z])nt\$|twd|(?<![a-z])ntd(?![a-z])|\d\s*(?:k|萬)?\s*台元(?!朗)|台幣|新台幣/i, "TWD"], [/us\$|(?<![a-z])usd(?![a-z])|美元|美金/i, "USD"], [/(?<![a-z])sg?\$|(?<![a-z])sgd(?![a-z])|\d\s*(?:k|萬)?\s*新元(?!朗)|新加坡元|新幣|坡元|坡幣|坡紙/i, "SGD"],
    [/(?<![a-z])au?\$|(?<![a-z])aud(?![a-z])|澳元|澳幣/i, "AUD"], [/(?<![a-z])ca?\$|(?<![a-z])cad(?![a-z])|加元(?![旦朗宵])|加幣/i, "CAD"], [/nz\$|(?<![a-z])nzd(?![a-z])|紐元|紐幣/i, "NZD"], [/(?<![a-z])rmb(?![a-z])|\d\s*(?:k|萬)?\s*cny(?![a-z])|(?<![a-z])cny\s*\d|人民幣|￥(?=\s*\d)/i, "CNY"], [/(?<![a-z])(?:jpy|yen)(?![a-z])|円|日圓|日元|日幣/i, "JPY"], [/¥/, "JPY?"],
    [/₩|(?<![a-z])krw(?![a-z])|(?:\d\s*(?:k|萬)?|korean)\s*won(?![a-z]|[ -]?ton)|韓圜|韓元|韓幣/i, "KRW"], [/฿|(?<![a-z])(?:thb|baht)(?![a-z])|泰銖|泰幣/i, "THB"], [/(?<![A-Za-z])MOP(?![A-Za-z])/, "MOP"], [/\d\s*(?:k|萬)?\s*mop(?![a-z])|(?<![a-z])mop\d|澳門幣|葡幣/i, "MOP"], [/€|(?<![a-z])(?:eur|euros?)(?![a-z])|歐元/i, "EUR"], [/£|(?<![a-z])gbp(?![a-z])|英鎊/i, "GBP"],
  ];
  const PLACES = [
    [/(?<![a-z])(?:japan|tokyo|osaka|kyoto|fukuoka|sapporo|okinawa)(?![a-z])|日本|東京|大阪|京都|福岡|北海道|沖繩/i, "JPY"],
    [/(?<![a-z])(?:korea|seoul|busan)(?![a-z])|韓國|首爾|釜山/i, "KRW"], [/(?<![a-z])(?:taiwan|taipei)(?![a-z])|台灣|台北|台中|高雄/i, "TWD"],
    [/(?<![a-z])(?:thailand|bangkok|phuket|chiang mai)(?![a-z])|泰國|曼谷|布吉|清邁/i, "THB"], [/(?<![a-z])(?:macau|macao)(?![a-z])|澳門/i, "MOP"],
    [/(?<![a-z])(?:china|shenzhen|shanghai|beijing|guangzhou)(?![a-z])|內地|大陸|深圳|上海|北京|廣州|珠海/i, "CNY"], [/(?<![a-z])(?:singapore)(?![a-z])|新加坡/i, "SGD"],
    [/(?<![a-z])(?:usa?|america|new york|los angeles|san francisco)(?![a-z])|美國|紐約/i, "USD"], [/(?<![a-z])(?:uk|london|britain)(?![a-z])|英國|倫敦/i, "GBP"],
    [/(?<![a-z])(?:paris|france|italy|rome|germany|spain|europe)(?![a-z])|法國|巴黎|意大利|德國|西班牙|歐洲/i, "EUR"], [/(?<![a-z])(?:australia|sydney|melbourne)(?![a-z])|澳洲|悉尼/i, "AUD"],
  ];
  // Food, goods and flights named after a place but bought in Hong Kong: "日本料理", "Korean bbq", "Tokyo flight".
  // A trip names the place on its own ("日本 晚飯", "Tokyo dinner"), or a currency is written.
  const FROM_THERE = /japanese|korean|taiwanese|japan home(?: centre| center)?|日本城|京都念慈|(日本|韓國|台灣|泰國|上海|北京|新加坡|法國|意大利|德國|西班牙|美國|英國|澳洲)(料理|菜|餐|燒肉|烤肉|炸雞|火鍋|放題|拉麵|壽司|刺身|牛|豬|雞|羊|海鮮|生蠔|水果|士多啤梨|米|麵|包|飲品|奶茶|咖啡|甜品|零食|小食|食品|酒莊|紅酒|白酒|清酒|護膚|化妝|家品|用品|貨|填鴨|小籠包)|(shanghai|singapore|taiwan|japan|korea|thailand|beijing) (restaurant|noodles?|cuisine|food|bbq|beef|beer|tea|snacks?|skincare|cosmetics)|(bone|fine) china|paris baguette|[^\s\d]*\s*(機票|航班)\s*[^\s\d]*|([a-z]+ )?(flights?|air ?tickets?)( to)?( [a-z]+)?/gi;
  // Merchants: [pattern, canonical name, category, channel?, overseas-registered (charges HKD from abroad)?]
  const MERCHANTS = [
    [/sushiro|壽司郎/i, "Sushiro", "dining"], [/tam ?jai|譚仔/i, "TamJai", "dining"], [/mcdonald|麥當勞/i, "McDonald's", "dining"], [/starbucks|星巴克/i, "Starbucks", "dining"],
    [/\bmaxim('?s)?\b|美心/i, "Maxim's", "dining"], [/foodpanda/i, "foodpanda", "dining", "online"], [/\bkeeta/i, "Keeta", "dining", "online"], [/deliveroo/i, "Deliveroo", "dining", "online"],
    [/wellcome|惠康/i, "Wellcome", "supermarket"], [/park ?n ?shop|百佳/i, "ParknShop", "supermarket"], [/\baeon|永旺/i, "AEON", "supermarket"], [/\byata\b|一田/i, "YATA", "supermarket"],
    [/3hreesixty|oliver'?s the deli|(?<!facebook )\bmarket place\b/i, "Market Place", "supermarket"], [/iherb/i, "iHerb", "shopping", "online"],
    [/city'?super/i, "city'super", "supermarket"], [/\bfusion\b|\btaste\b/i, "Fusion/Taste", "supermarket"], [/759 ?(store|阿信屋)|阿信屋|(?<![\d.,])759(?![\d.,]).*\d|\d.*\D759(?![\d.,])/i, "759 Store", "supermarket"], [/hktv ?mall/i, "HKTVmall", "shopping", "online"],
    [/uniqlo/i, "Uniqlo", "shopping"], [/\bzara\b/i, "Zara", "shopping"], [/\bh\s?&\s?m\b/i, "H&M", "shopping"], [/harvey nichols/i, "Harvey Nichols", "shopping"], [/massimo dutti/i, "Massimo Dutti", "shopping"], [/\bmuji|無印/i, "MUJI", "shopping"], [/\bikea/i, "IKEA", "shopping"], [/sephora/i, "Sephora", "shopping"], [/decathlon/i, "Decathlon", "shopping"],
    [/fortress|豐澤/i, "Fortress", "shopping"], [/broadway ?cinema|百老[滙匯]電影/i, "Broadway Cinema", "entertainment"], [/broadway|百老[滙匯]/i, "Broadway", "shopping"], [/mannings|萬寧/i, "Mannings", "shopping"], [/watson'?s wine|屈臣氏酒窖/i, "Watson's Wine", "shopping"], [/watsons|屈臣氏/i, "Watsons", "shopping"],
    [/3coins/i, "3COINS", "shopping"], [/log-?on/i, "Log-On", "shopping"], [/wing ?on travel|永安旅[遊游]/i, "Wing On Travel", "travel"], [/wing ?on|永安/i, "Wing On", "shopping"], [/go24 ?fitness|\bgo24\b/i, "Go24 Fitness", "shopping"],
    [/price\.com(?:\.hk)?/i, "Price.com", "shopping", "online"], [/japan home(?: centre| center)?|\bjhc\b|日本城/i, "Japan Home Centre", "shopping"],
    [/marathon ?sports|馬拉松|马拉松/i, "Marathon Sports", "shopping"], [/7-?eleven|\b7-?11\b|seven[- ]?eleven/i, "7-Eleven", "other"],
    [/apple store|apple\.com/i, "Apple Store", "shopping"], [/taobao|淘寶/i, "Taobao", "shopping", "online", true], [/amazon/i, "Amazon", "shopping", "online", true],
    [/familymart/i, "FamilyMart", "shopping"], [/olive ?young/i, "OLIVE YOUNG", "shopping"], [/\bsuica\b/i, "Suica", "travel"], [/t-?money/i, "Tmoney", "travel"],
    [/agoda/i, "Agoda", "travel", "online", true], [/booking\.com|\bbooking\b/i, "Booking.com", "travel", "online", true], [/airbnb/i, "Airbnb", "travel", "online", true],
    [/expedia/i, "Expedia", "travel", "online", true], [/hotels\.com/i, "Hotels.com", "travel", "online", true], [/kkday/i, "KKday", "travel", "online"],
    [/trip\.com|攜程/i, "Trip.com", "travel", "online"], [/klook/i, "Klook", "travel", "online"], [/cathay|國泰/i, "Cathay Pacific", "travel"], [/hk ?express|香港快運/i, "HK Express", "travel"],
    [/\buber/i, "Uber", "travel", "online", true], [/netflix/i, "Netflix", "shopping", "online", true], [/spotify/i, "Spotify", "shopping", "online", true],
    [/disney\+|disney ?plus/i, "Disney+", "shopping", "online", true], [/youtube ?(premium|music)/i, "YouTube Premium", "shopping", "online", true],
    [/icloud/i, "iCloud", "shopping", "online", true], [/chatgpt|openai/i, "ChatGPT", "shopping", "online", true], [/\bclaude\b|anthropic/i, "Claude", "shopping", "online", true], [/app ?store/i, "App Store", "shopping", "online", true],
    [/xiaomi|小米/i, "Xiaomi", "shopping"], [/sogo|崇光/i, "SOGO", "shopping"],
    [/k11 ?musea/i, "K11 MUSEA", "shopping"], [/k11 ?art ?mall/i, "K11 Art Mall", "shopping"], [/k11/i, "K11", "shopping"],
    [/sportshouse|運動家|运动家/i, "Sportshouse", "shopping"], [/24\/7 ?fitness/i, "24/7 Fitness", "shopping"],
    [/\b1[o0]1[o0]\b/i, "1O1O"], [/\b3hk\b|3香港|3supreme/i, "3HK"],
    [/citi ?payall|\bpayall\b/i, "Citi PayAll", "payall", "online"],
    [/\baia\b|友邦/i, "AIA", "insurance"], [/prudential|保誠/i, "Prudential", "insurance"], [/manulife|宏利/i, "Manulife", "insurance"],
    [/\bbupa\b|保柏/i, "Bupa", "insurance"], [/bowtie|保泰/i, "Bowtie", "insurance"], [/hsbc life|[滙匯]豐人壽/i, "HSBC Life", "insurance"],
    [/\baxa\b|安盛/i, "AXA", "insurance"], [/\bfwd\b|富衛/i, "FWD", "insurance"], [/sun ?life|永明/i, "Sun Life", "insurance"],
    [/chubb|安達/i, "Chubb", "insurance"], [/zurich|蘇黎世/i, "Zurich", "insurance"], [/blue ?cross|藍十字/i, "Blue Cross", "insurance"], [/cigna|信諾/i, "Cigna", "insurance"],
    // not a pet service (grooming, boarding…): DBS Eminent's 5% covers shops, food, supplies and vets only
    [/^(?!.*(groom|boarding|\bspas?\b|salon|training|sitt|day ?care|hotel|funeral|burial|cremat|memorial|insur|shop boys|美容|水[療疗]|寄[養养]|酒店|[訓训][練练]|日托|火化|殯|殡|[紀纪]念|善[終终後后]|沙[龍龙]|保[險险]|小精靈)).*(\bpets? ?(shop|store|suppl(y|ies)|clothes|toys?)s?\b|[寵宠]物(店|超市|用品))/i, "Pet shop", "shopping"],
    [/^(?!.*(groom|boarding|\bspas?\b|salon|training|sitt|day ?care|hotel|funeral|burial|cremat|memorial|insur|shop boys|美容|水[療疗]|寄[養养]|酒店|[訓训][練练]|日托|火化|殯|殡|[紀纪]念|善[終终後后]|沙[龍龙]|保[險险]|小精靈)).*(\b(pet|dog|cat) ?(food|treats?|litter)\b|[寵宠]物(糧|粮|食品)|[貓猫狗][糧粮砂])/i, "Pet food", "shopping"],
    [/\bclp\b|中電/i, "CLP", "bills"], [/hk ?electric|港燈/i, "HK Electric", "bills"], [/towngas|煤氣/i, "Towngas", "bills"],
  ];

  // Hong Kong restaurant chains (traditional and simplified spellings), all dining
  const DINING_CHAINS = [
    [/on[- ]?yasai|溫野菜|温野菜/i, "On-Yasai 溫野菜"], [/caf[eé] de coral|大家樂|大家乐/i, "Café de Coral"], [/fairwood|大快活/i, "Fairwood"],
    [/yoshinoya|吉野家/i, "Yoshinoya"], [/sukiya|すき家/i, "Sukiya"], [/tai ?hing|太興|太兴/i, "Tai Hing"], [/tsui ?wah|翠華|翠华/i, "Tsui Wah"],
    [/genki|元氣壽司|元气寿司/i, "Genki Sushi"], [/itamae|板長|板长/i, "Itamae Sushi"], [/sen-?ryo|千両|千兩|爭鮮|争鲜/i, "Sen-ryo"], [/kura sushi|藏壽司|藏寿司/i, "Kura Sushi"],
    [/gyu-?kaku|牛角/i, "Gyu-Kaku"], [/ichiran|一蘭|一兰/i, "Ichiran"], [/ippudo|一風堂|一风堂/i, "Ippudo"], [/din tai fung|鼎泰豐|鼎泰丰/i, "Din Tai Fung"],
    [/haidilao|海底撈|海底捞/i, "Haidilao"], [/tim ho wan|添好運|添好运/i, "Tim Ho Wan"], [/super star|稻香/i, "Super Star / Tao Heung"], [/敍福樓|敘福樓|叙福楼/i, "Chui Fook Lau"],
    [/saizeriya|薩莉亞|萨莉亚/i, "Saizeriya"], [/pizza ?hut|必勝客|必胜客/i, "Pizza Hut"], [/domino'?s/i, "Domino's"], [/\bkfc\b|肯德基/i, "KFC"], [/burger king/i, "Burger King"],
    [/mos burger/i, "MOS Burger"], [/shake ?shack/i, "Shake Shack"], [/\bsubway\b/i, "Subway"], [/pepper lunch/i, "Pepper Lunch"], [/pacific coffee/i, "Pacific Coffee"],
    [/%? ?arabica/i, "% Arabica"], [/blue bottle/i, "Blue Bottle"], [/tim hortons/i, "Tim Hortons"], [/lan fong yuen|蘭芳園|兰芳园/i, "Lan Fong Yuen"],
    [/australia dairy|澳洲牛奶公司/i, "Australia Dairy Company"], [/kam wah|金華冰廳/i, "Kam Wah Café"], [/honolulu|檀島/i, "Honolulu Café"], [/mak'?s noodle|麥奀/i, "Mak's Noodle"],
    [/ho hung kee|何洪記/i, "Ho Hung Kee"], [/maxim'?s palace|美心皇宮/i, "Maxim's Palace"], [/simply life/i, "Simply Life"], [/jade garden|翠園/i, "Jade Garden"],
    [/lady m\b/i, "Lady M"], [/mr\.? steak|steak ?house/i, "Steakhouse"], [/pret a manger|\bpret\b/i, "Pret A Manger"], [/watami|和民/i, "Watami"],
    [/nan ?tei|南亭/i, "Nantei"], [/little sheep|小肥羊/i, "Little Sheep"], [/coco ?ichibanya|壹番屋/i, "CoCo Ichibanya"], [/hutong|胡同/i, "Hutong"],
  ];
  // Restaurants inside hotels are their own category: HSBC's RYC dining (Visa Signature extra 3X) excludes them.
  const HOTEL = /st\.? ?regis|four seasons|mandarin oriental|landmark mandarin|peninsula|ritz[- ]?carlton|rosewood|grand hyatt|park hyatt|hyatt|conrad|shangri-?la|intercontinental|regent hong kong|\bregent\b|cordis|langham|marriott|\bw hong kong\b|upper house|the murray|hotel icon|eaton hk|harbour grand|sheraton|kerry hotel|the mira|hilton|半島|文華|四季|瑞吉|麗晶|香格里拉|萬豪|朗廷|君悅|酒店/i;
  const STAY = /\bstay\b|\brooms?\b|\bnights?\b|booking|booked|agoda|booking\.com|trip\.com|expedia|hotels\.com|check[- ]?in|住宿|訂房|房間/i;

  // Words that say a name is a place to eat ("中華小館", "XX Kitchen"), used only when nothing else set a category
  const EATERY = /小館|小馆|菜館|菜馆|酒家|酒樓|酒楼|茶樓|茶楼|茶居|茶室|飯店|饭店|食堂|冰室|冰廳|冰厅|燒臘|烧腊|燒味|烧味|麵家|麵館|面馆|面家|粉麵|粉面|粥|點心|点心|甜品|糖水|餐室|餐廳|餐厅|小廚|小厨|私房菜|火鍋|火锅|打邊爐|鍋物|串燒|串烧|燒鳥|烧鸟|烤肉|燒肉|烧肉|野菜|拉麵|拉面|丼|定食|壽司|寿司|鮨|和食|洋食|居酒屋|料理|食府|美食|咖啡|酒吧|bistro|grill|trattoria|osteria|pizzeria|pizza|steak|bbq|barbecue|noodle|dumpling|burger|bakery|patisserie|tea ?house|eatery|diner|canteen|brasserie|tavern|\bpub\b|omakase|yakiniku|yakitori|shabu|hot ?pot|\bthai\b|vietnam|\bpho\b|curry|tapas|taqueria/i;
  // What's left of the text once amounts, currencies, payment and time words are taken out: the name she typed
  const NOISE = /hk\$|nt\$|us\$|s\$|a\$|(?<![a-z])(?:hkd|rmb|cny|jpy|yen|krw|won|twd|ntd|thb|baht|sgd|aud|cad|nzd|usd|euros?|eur|gbp)(?=\s*\d)|(?<=\d\s*)(?:hkd|rmb|cny|jpy|yen|krw|won|twd|ntd|thb|baht|mop|sgd|aud|cad|nzd|usd|euros?|eur|gbp)(?![a-z])|[¥￥$€£₩฿]|\d[\d,.]*\s*(?:萬|k\b)?\s*(?:元|円|蚊)?|\b(?:online|in ?store|apple ?pay|google ?pay|samsung ?pay|card|credit card|octopus|alipay|wechat ?pay|wechat|payme|today|yesterday|paid|for|at|on|in|with|the|hk|hong kong)\b|琴日|昨日|今日|碌卡|信用卡|八達通|支付寶|微信|網購|網上|門市|[,.;:!?()\[\]\/+\-–—_·、，。；：！？「」]/gi;
  const CATS = [
    [/\btax(es)?\b|交稅|稅單|稅款/i, "tax"], [/tuition|學費|exam fee|考試費|course fee|cuhk fee/i, "tuition"],
    [/dinner|lunch|breakfast|brunch|restaurant|cafe|café|coffee|americano|cappuccino|\blattes?\b|flat white|(?<!(?:chocolate|candy|energy|protein|granola|cereal) )\bbar\b|食飯|晚飯|午餐|早餐|餐廳|茶餐廳|ramen|sushi|izakaya|居酒屋|拉麵|壽司|燒肉|火鍋|dim sum|飲茶|\bmeals?\b|dining|\bbuffets?\b|自助餐|(afternoon|high) tea/i, "dining"],
    [/supermarket|grocer|超市|買餸/i, "supermarket"],
    [/hotel|flight|air ?ticket|airline|機票|酒店|\btrains?\b|jr pass|taxi|的士|transport|交通/i, "travel"],
    [/insurance|保險|保費|(policy|life|medical) premium|^[\s\d.,$hk]*premiums?[\s\d.,$hk]*$/i, "insurance"],
    [/\bbills?\b|electricity|\bwater (bill|fees?|charges?)|gas bill|broadband|phone bill|電費|水費|差餉|管理費|\brent\b|租/i, "bills"],
    [/(?<!barber|photo|work|pawn)shop|clothes|shoes|trainers|sneakers|\b(hand|back)?bags?\b|cosmetic|skincare|phone|laptop|iphone|ipad|camera|electronics|買衫|購物|電器/i, "shopping"],
  ];

  // Brand names that are also ordinary words, people or buildings ("Claude lunch", "Manulife Place", "Bupa clinic"):
  // the brand gives way when the text says it is a meal, a clinic or a place.
  const SHARED_NAMES = new Set(["Claude", "Disney+", "App Store", "1O1O", "Wing On", "Marathon Sports", "AIA", "Prudential", "Manulife", "Bupa", "Bowtie", "HSBC Life", "AXA", "FWD", "Sun Life", "Chubb", "Zurich", "Blue Cross", "Cigna"]);
  const NOT_THE_BRAND = /clinic|hospital|doctor|dentist|dental|\bstreet\b|\bplace\b|\btower\b|\bbuilding\b|\bcentre\b|carnival|診所|醫院|醫生|牙醫|街|廣場|大廈|中心|嘉年華/i;
  const isShared = (name, t) => SHARED_NAMES.has(name) && (NOT_THE_BRAND.test(t) || EATERY.test(t) || CATS.some(([re, c]) => c === "dining" && re.test(t)));

  // Schools and exam bodies in Hang Seng's tuition offer (clause 6). The name decides the rate, so it is read from the whole text.
  // First match wins: places the offer leaves out, then its colleges, its exam bodies (exam fees only), then its universities.
  const NOT_LISTED = /hku ?space|\bspace\b|\bscope\b|\bspeed\b|\bacca\b|cpa australia|shenzhen|macau|macao|affiliated|kindergarten|primary school|secondary|clinic|hospital|診所|醫院|特許公認|澳洲|深圳|澳門|附屬|同學會|校友會|中學|小學|幼稚園|(香港大學|港大|城大|城市大學)(專業)?進修|(理大|理工大學)專業|lipace|李嘉誠專業|浙江|合肥|湖南|guangzhou|beijing|shanghai|manchester|london|北京|上海|廣州|武漢|南京|西安|大連|天津|華中|華南|華東|台中|台北|中國科|首都大|京都大|成都大|保良局|社區書院|社區學院|po leung kuk|紐約|倫敦|曼徹斯特|東莞|dongguan|附中|lingnan (college|school)|professional and continuing|(都大|都會大學)專業|school of professional|school of continuing (and|&) professional education/i;
  const COLLEGES = [
    [/cuscs|cuhk ?scs|school of continuing (and |& )?(professional )?studies|(中大|中文大學)(專業)?進修/i, "CUHK School of Continuing and Professional Studies"],
    [/\bcie\b|college of international education|浸(會大學|大)國際學院/i, "HKBU CIE"], [/hkbu ?sce|school of continuing education|浸(會大學|大)持續教育/i, "HKBU SCE"],
    [/lingnan (university )?institute of further( education)?|lingnan.*\blife\b|\blife\b.*lingnan|嶺(南大學|大)持續進修/i, "Lingnan Institute of Further Education"],
    [/hkcc|(hong kong|hk) community college|香港專上學院/i, "HKCC"],
  ];
  const EXAM_BODIES = [[/\bcfa\b|特許金融分析師/i, "CFA Institute exam"], [/hkicpa|(hong kong|hk) institute of certified public accountants|(?:香港|(?<![\u4e00-\u9fff]))會計師公會/i, "HKICPA exam"], [/\bhkma\b|(hong kong|hk) management association|管理專業協會/i, "HKMA exam"]];
  // The text with only the school's name left: no amounts, payment words or "交…學費".
  const nameOnly = (t) => t.replace(/hk\$|hkd|\$|\d[\d,.]*\s*(?:萬|k\b|元|蚊)?|(hang seng )?\b(online|e)[- ]?banking\b|hang seng$|恒生(網上|電子)|網上理財|網上銀行|電子銀行|理財|\b(bank )?bill payment\b|\b(school fees?|tuition|fees?|pay|paid|paying|today|yesterday|(apple|google|samsung) ?pay|enrol?lment|composition|programme|program|mba|msc|bsc|ma|ba|phd|master'?s?|bachelor'?s?|degree|undergraduate|postgraduate|autumn|spring|summer|fall|with|on|in|using|card|credit card|my|son|daughter|kid|for|to|at|by|via|through|the|my|semester|sem|term|year|instal?lment|deposit|first|second|1st|2nd)\b|'s\b|第[一二三四]|今日|琴日|昨日|用|碌卡|信用卡|碩士|學士|博士|課程|學費|費用|學期|上學期|下學期|繳交|繳付|交|繳|付|俾|畀|囡囡|囡|仔仔|仔|女兒|兒子|我|嘅|費|[,.;:()\-]/gi, " ").replace(/\s+/g, " ").trim();
  // Names shared with universities elsewhere count only in their Hong Kong form, or alone.
  const zh = (n) => "(?:香港|(?<![\\u4e00-\\u9fff]))" + n;
  const UNIVERSITIES = [
    [/cityu(hk)?(?![a-z])|^city u(niversity)?$|city u(niversity)? of (hong kong|hk)|城市大學|城大/i, "CityU"], [/cuhk|chinese u(niversity)?\b(?! of (?!hong kong|hk))|中文大學|中大/i, "CUHK"], [/hkbu|^baptist u(niversity)?$|(hong kong|hk) baptist u(niversity)?\b|浸會大學|浸大/i, "HKBU"],
    [/hsuhk|^hsu$|hang seng university|[恒恆]生大學|[恒恆]大/i, "HSUHK"], [new RegExp("hkust|^ust$|^university of science (and|&) technology$|(hong kong|hk) university of science|" + zh("科技大學") + "|科大", "i"), "HKUST"], [/poly ?u\b|^polytechnic university$|(hong kong|hk) polytechnic|理大/i, "PolyU"], [new RegExp(zh("理工大學")), "PolyU"],
    [new RegExp("hkmu|^metropolitan university$|(hong kong|hk) metropolitan university|" + zh("都會大學") + "|都大", "i"), "HKMU"], [new RegExp("eduhk|^education university$|(hong kong|hk) education university|education university of (hong kong|hk)|" + zh("教育大學") + "|教大", "i"), "EdUHK"], [/lingnan|嶺南大學|嶺大/i, "Lingnan University"],
    [/\bhku\b|university of (hong kong|hk)|(hong kong|hk) university\b(?! of)|^(hong kong|hk) u$|香港大學|港大/i, "HKU"], [/\bvtc\b|vocational training council|職業訓練局/i, "VTC"], [/chu hai( college)?|珠海(學|書)院/i, "Chu Hai College"],
  ];
  function schoolIn(t) {
    if (NOT_LISTED.test(t)) return null;
    const hit = (list) => { const m = list.find(([re]) => re.test(t)); return m ? m[1] : null; };
    // alone: nothing but the name and fee words, so "CUHK fee" is tuition and "CUHK medical centre fee" is not
    const alone = (list) => !list.reduce((x, [re]) => x.replace(new RegExp(re.source, "gi"), " "), nameOnly(t)).replace(NOISE, " ").replace(/\b(hong kong|hk|of|and|school|course|technology|higher education|university|u|bank|bill|payment)\b|學院|香港|[&\s]/gi, "");
    const college = hit(COLLEGES); if (college) return { name: college, alone: alone([...COLLEGES, ...UNIVERSITIES]) };
    const body = hit(EXAM_BODIES); if (body) return /exam|考試|試費/i.test(t) && !/course|class|prep|review|books?\b|notes?\b|tutor|training|bootcamp|lesson|seminar|mock|workshop|\bpack\b|material|教材|(?<!專業資格)課程|補習|溫習|班|書|筆記|講座/i.test(t) ? { name: body, exam: true } : null;
    t = nameOnly(t);
    const uni = hit(UNIVERSITIES); return uni ? { name: uni, alone: alone(UNIVERSITIES) } : null;
  }

  function amountIn(text) {
    const clean = text.replace(/\b24\/7\b|\b7-?11\b|\b3coins\b|\bgo24\b|\b3hk\b|3香港|3supreme/gi, " ");
    // 1.2萬 / 12k / 12,000.50
    let m = clean.match(/(\d+(?:\.\d+)?)\s*萬/);
    if (m) return parseFloat(m[1]) * 10000;
    m = clean.match(/(\d+(?:\.\d+)?)\s*k\b/i);
    if (m) return parseFloat(m[1]) * 1000;
    const nums = [...clean.matchAll(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g)].map((x) => parseFloat(x[0].replace(/,/g, "")));
    const big = nums.filter((n) => n !== 759 && !(n === 1010 && /\b1010\b/i.test(clean) && nums.length > 1)); // store/telecom names
    if (big.length) return Math.max(...big);
    if (nums.length && nums.includes(1010) && !/\b1010\b/i.test(clean.replace(/1010/i, ""))) return 1010;
    return nums.length && !/759 ?(store|阿信屋)/i.test(clean) ? 759 : null; // "lunch 759" is an amount
  }


  // A date in the text: "12/8" (month first, as Ines writes it: 8 Dec; "25/12" is read day first), "12/8/2026", "12 Dec", "Dec 12", "12月12日".
  // Without a year, a date later than today is last year's. Returns { date: "YYYY-MM-DD", rest: text without it } or null.
  // Whole month names only: "bus 12 octopus" is not 12 Oct, "market 30" is not 30 Mar.
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const pad2 = (n) => String(n).padStart(2, "0");
  function localToday() { const x = new Date(); return x.getFullYear() + "-" + pad2(x.getMonth() + 1) + "-" + pad2(x.getDate()); }
  function dateIn(text, todayStr) {
    const t = String(text || ""), base = todayStr || localToday();
    let m, d, mo, y;
    if ((m = t.match(/(?<![\d\/.$-])(20\d\d)[-\/](\d{1,2})[-\/](\d{1,2})(?![\d\/-])/))) { y = m[1]; mo = +m[2]; d = +m[3]; } // 2026-12-24
    else if ((m = t.match(/(?<![\d\/.$])(?!24\/7(?![\d\/]))(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\d\/])/))) { const a = +m[1], b = +m[2]; if (a > 12) { d = a; mo = b; } else { mo = a; d = b; } y = m[3]; }
    else if ((m = t.match(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})[日號号]?/))) { y = m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?![a-z])\.?(?:\s+(\d{4}))?(?![a-z])/i))) { d = +m[1]; mo = MON[m[2].slice(0, 3).toLowerCase()]; y = m[3]; }
    else if ((m = t.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?![a-z])\.?\s*(\d{1,2})(?:st|nd|rd|th)?(?!\d)(?:,?\s+(\d{4}))?/i))) { mo = MON[m[1].slice(0, 3).toLowerCase()]; d = +m[2]; y = m[3]; }
    if (!m || !(mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return null;
    const yr = y ? (+y < 100 ? 2000 + +y : +y) : +base.slice(0, 4);
    let iso = yr + "-" + pad2(mo) + "-" + pad2(d);
    if (new Date(iso + "T12:00:00Z").getUTCDate() !== d) return null; // 31/11
    if (!y) {
      const diff = Math.round((Date.parse(iso + "T00:00:00Z") - Date.parse(base + "T00:00:00Z")) / 86400000);
      if (diff > 180) iso = yr - 1 + iso.slice(4);
      else if (diff < -180) iso = yr + 1 + iso.slice(4);
    }
    return { date: iso, rest: (t.slice(0, m.index) + " " + t.slice(m.index + m[0].length)).replace(/\s+/g, " ").trim() };
  }

  // A shop name with a slip in it ("Uniqlue"): the known name it is closest to, or null. The page asks; it never changes the name by itself.
  // One slip in short names, two from seven letters when the first three agree. Names of four letters or fewer are too easy to mix up.
  const NAMES = [...MERCHANTS, ...DINING_CHAINS].filter(([re, name]) => !SHARED_NAMES.has(name) && !/[/]|^Pet /.test(name)).map(([re, name]) => ({ re, name: name.replace(/[^\x00-\u024f]+/g, "").trim() }))
    .filter((x) => x.re.test(x.name)).map((x) => Object.assign(x, { key: plainName(x.name) })).filter((x) => x.key.length > 4);
  function plainName(s) { return s.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function slips(a, b) { // letters added, dropped, changed or swapped with the next one
    const d = [...Array(a.length + 1)].map((x, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  function nearName(typed) {
    const words = String(typed || "").split(/\s+/), k = plainName(words.join(""));
    if (k.length < 5 || words.length > 3) return null;
    let best = null;
    for (const x of NAMES) {
      const n = slips(k, x.key), most = Math.max(k.length, x.key.length) > 6 && k.slice(0, 3) === x.key.slice(0, 3) ? 2 : 1;
      if (n && n <= most && k[0] === x.key[0] && (!best || n < best.n)) best = { n, name: x.name };
    }
    return best && best.name;
  }

  function quickParse(text) {
    let t = String(text || "");
    const out = { found: [] };
    if (!t.trim()) return out;
    const dt = dateIn(t);
    if (dt) { out.date = dt.date; out.found.push("date"); t = dt.rest; }

    // currency + place
    let cur = null;
    for (const [re, c] of CUR) if (re.test(t)) { cur = c; break; }
    let placeCur = null;
    const placeText = t.replace(/cpa australia|澳洲會計師公會|(chinese|city) university of hong kong|珠海(學|書)院/gi, " ") // names, not places
      .replace(FROM_THERE, " ");
    for (const [re, c] of PLACES) if (re.test(placeText)) { placeCur = c; break; }
    if (cur === "JPY?") cur = placeCur === "CNY" || /taobao|淘寶|天貓|tmall|京東|jd\.com|拼多多/i.test(t) ? "CNY" : placeCur === "TWD" ? "TWD" : "JPY";
    // Hong Kong people write 元 for dollars: it is yuan only on a mainland shopping site. In a named place it is that place's money.
    if (!cur && !placeCur && /\d\s*元/.test(t) && /taobao|淘寶|天貓|tmall|京東|\bjd\b(?! ?sports)|jd\.com|唯品會|拼多多/i.test(t)) cur = "CNY";
    const overseas = !!placeCur;

    // merchant
    let merch = null;
    for (const m of MERCHANTS) if (m[0].test(t) && !isShared(m[1], t)) { merch = m; break; }
    if (!merch) for (const [re, name] of DINING_CHAINS) if (re.test(t)) { merch = [re, name, "dining"]; break; }
    if (merch) { out.merchant = merch[1]; out.category = merch[2]; if (merch[3]) out.channel = merch[3]; out.found.push("merchant"); }

    // channel / payment
    if (/online|網購|網上|\bapp\b|website|\.com\b|e-?shop/i.test(t)) out.channel = "online";
    if (/in ?store|門市|實體/i.test(t)) out.channel = "instore";
    if (/\bfps\b|轉數快|转数快/i.test(t)) out.payment = "fps";
    else if (/top[- ]?up|add[- ]?value|\breload|增值|充值|加錢/i.test(t) && /\bpayme\b|alipay|支付寶|wechat|微信|octopus|八達通|wallet/i.test(t)) out.payment = /octopus|八達通/i.test(t) && (/\bauto(matic(ally)?)?\b|自動/i.test(t) || !/(apple|google|samsung) ?pay/i.test(t)) ? "octopus" : "ewallet_topup"; // topping up Octopus through Apple Pay is e-wallet spending, not auto top-up
    else if (/alipay|支付寶|wechat ?pay|微信支付|\bpayme\b/i.test(t)) out.payment = "ewallet";
    else if (/octopus|八達通/i.test(t) && /auto|自動/i.test(t)) out.payment = "octopus";
    else if (/(online|e)[- ]?banking|網上理財|網上銀行|電子銀行|bill ?pay|繳費靈|\bpps\b/i.test(t)) out.payment = "billpay";
    if (out.payment === "ewallet_topup" && !/octopus|八達通/i.test(t)) { const w = /\bpayme\b/i.test(t) ? "payme" : /alipay|支付寶/i.test(t) ? "alipay" : /wechat|微信/i.test(t) ? "wechat" : ""; if (w) out.wallet = w; }
    if (/apple ?pay|google ?pay|samsung ?pay/i.test(t)) out.mobile = true;
    if (!out.payment && /apple ?pay|google ?pay|samsung ?pay|card|碌卡|信用卡/i.test(t)) out.payment = "card";

    // category (merchant wins unless a stronger word appears)
    const mealAtHotel = /\bhotels?\b/i.test(t) && (EATERY.test(t) || (CATS.find(([, c]) => c === "dining") || [/$^/])[0].test(t)); // "hotel buffet 800": a meal, not a room
    if ((HOTEL.test(t) || mealAtHotel) && !STAY.test(t) && !overseas && !/flight|機票/i.test(t)) { out.category = "hoteldining"; out.found.push("category"); }
    else if (/\bhotels?\b|酒店/i.test(t) && STAY.test(t) && (!out.category || out.category === "dining")) out.category = "travel"; // "hotel 2 nights with breakfast": a room
    else for (const [re, c] of CATS) if (re.test(t)) { if (!out.category || c === "tax" || c === "tuition" || (c === "dining" && out.category !== "supermarket")) out.category = c; break; }
    const school = schoolIn(t);
    if (school && !merch && (out.category === "tuition" || (!out.category && school.exam) || ((!out.category || out.category === "bills") && school.alone && /semester|學期|\bfees?\b|費/i.test(t)))) { out.category = "tuition"; out.merchant = school.name; }
    if (out.category === "tuition" && /繳費靈|\bpps\b/i.test(t)) delete out.payment; // PPS isn't Hang Seng e-Banking
    // a name nothing above knows: keep it as the merchant, and call it dining if it reads like a restaurant
    if (!out.merchant) {
      const rest = t.replace(NOISE, " ").replace(/\s+/g, " ").trim();
      if (rest.length >= 2 && !out.category) { out.merchant = rest.slice(0, 40); out.merchantGuess = true; const near = nearName(rest); if (near) out.near = near; }
    }
    if (!out.merchant && school && out.payment === "billpay") out.merchant = school.name; // a school's bill that may be tuition: the card's note asks
    // the school's name decides the Hang Seng tuition rate, so keep it
    if (!out.merchant && out.category === "tuition") {
      const school = t.replace(NOISE, " ").replace(/tuition|學費|考試費|^\s*(交|繳)(?=\s|$)|理財|網上銀行|電子銀行|\b(e[- ]?banking|banking|bank bill payment|bill payment|exams?|courses?|fees?|at|for|to|by|via|through|hang seng)\b/gi, " ").replace(/\s+/g, " ").trim();
      if (school.length >= 2) { out.merchant = school.slice(0, 90); out.merchantGuess = true; }
    }
    if (!out.category && EATERY.test(t)) { out.category = "dining"; out.categoryGuess = true; out.found.push("category"); }
    if (out.category === "tax" && !out.payment) out.payment = "billpay";

    // amount + currency mode
    const amt = amountIn(t);
    const dcc = /\bdcc\b|charged? (me )?in hkd|pay in hkd|選港幣|港幣結算/i.test(t);
    if (dcc || (cur === "HKD" && overseas && out.channel !== "online")) {
      out.currency = "dcc"; out.region = "overseas";
      if (amt != null) out.amount = amt;
    } else if (cur && cur !== "HKD") {
      out.currency = "fx"; out.region = "overseas"; out.fxCurrency = cur;
      if (amt != null) { out.fxAmount = amt; out.amount = Math.round(amt * APPROX[cur] * 100) / 100; out.approx = true; }
    } else if (!cur && placeCur && amt != null && out.channel !== "online") {
      // "dinner in Osaka 12000" → assume local currency
      out.currency = "fx"; out.region = "overseas"; out.fxCurrency = placeCur; out.fxAmount = amt;
      out.amount = Math.round(amt * APPROX[placeCur] * 100) / 100; out.approx = true; out.assumedCurrency = true;
    } else {
      out.currency = "hkd";
      if (amt != null) out.amount = amt;
      // Agoda, Booking.com, Amazon …: the country on the statement line decides ("AGODA.COM … HK" is local spend).
      // Without "hk" we assume the usual overseas billing and say so (regionGuess).
      const hkCoded = /\bhk\b(?!\s*\$)|hong kong|香港/i.test(t);
      out.region = merch && merch[4] ? (hkCoded ? "hk" : "overseas") : overseas ? "overseas" : "hk";
      if (merch && merch[4] && !hkCoded) out.regionGuess = true;
    }
    if (amt != null) out.found.push("amount");
    if (cur || placeCur) out.found.push("currency");
    return out;
  }

  // ---------- whose spending is it (Agnes, 27 Dec 2026) ----------
  // "dinner 800 split 3", "family dinner 7000 my share 2500", "not mine": how much of a payment is her own spending.
  // shareIn returns { share, rest }: share is { of: ways }, { part: 0 to 1 }, { amount, cur } (cur only if a currency was typed),
  // { none: true } or null; rest is the text without it. Cards, caps and offers always use the full amount.
  // A wrong guess here quietly lowers her spending, so a phrase counts only when nothing unexplained follows it:
  // "split 3" but not "split 3 way adaptor" or "split 12 months". endOk(text) says if what follows is only a payment or a date.
  const WAYS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, 二: 2, 兩: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
  const SHARE_CUR = { hk$: "HKD", hkd: "HKD", us$: "USD", usd: "USD", yen: "JPY", jpy: "JPY", 円: "JPY", won: "KRW", krw: "KRW", baht: "THB", thb: "THB", twd: "TWD", ntd: "TWD", nt$: "TWD", rmb: "CNY", cny: "CNY", eur: "EUR", euro: "EUR", euros: "EUR", gbp: "GBP", pounds: "GBP", aud: "AUD", sgd: "SGD", mop: "MOP", cad: "CAD", nzd: "NZD" };
  const CUR_RE = "(?:hk\\$|us\\$|nt\\$|\\$|円|(?:hkd|usd|yen|jpy|won|krw|baht|thb|twd|ntd|rmb|cny|euros?|eur|gbp|pounds|aud|sgd|mop|cad|nzd)(?![a-z]))";
  const VALUE = "(?:(?<pc>\\d{1,3}(?:\\.\\d+)?)\\s*[%％]|(?<a>\\d{1,2})\\/(?<b>\\d{1,2})(?![\\d/])|(?<w>half|(?:a |one )?third|(?:a |one )?quarter|一半)|(?<c1>" + CUR_RE + ")?\\s*(?<n>(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d{1,2})?)(?![\\d.,]*\\d|\\s*[%％/])\\s*(?<k>k(?![a-z])|萬|万)?\\s*(?<c2>" + CUR_RE + "|蚊|元)?)";
  const EN_N = "(?<ways>\\d{1,2}|two|three|four|five|six|seven|eight|nine|ten)(?![\\d.,/]*\\d|[a-z%])", ZH_N = "(?<ways>(?<!\\d)\\d{1,2}|[二兩两三四五六七八九十])", FOLK = "(?:others?|other people|friends?|people|colleagues?)";
  const rx = (t) => new RegExp(t, "i"), split = (g) => ({ of: WAYS[g.ways.toLowerCase()] || Number(g.ways) }), plusMe = (g) => ({ of: split(g).of + 1 });
  function value(g) {
    if (g.pc) return { part: Number(g.pc) / 100 };
    if (g.b) return { part: Number(g.a) / Number(g.b) };
    if (g.w) return { of: /third/i.test(g.w) ? 3 : /quarter/i.test(g.w) ? 4 : 2 };
    const cur = SHARE_CUR[(g.c1 || g.c2 || "").toLowerCase()], amount = Math.round(parseFloat(g.n.replace(/,/g, "")) * (!g.k ? 1 : /k/i.test(g.k) ? 1000 : 10000) * 100) / 100;
    return cur ? { amount, cur } : { amount };
  }
  const SHARE_SAYS = [
    [rx("\\b(?:not mine|none (?:of it )?(?:is )?mine|not my (?:spending|expense|money))\\b|(?:唔係|不是)我[嘅的]"), () => ({ none: true })],
    [rx("(?:\\bmy (?:share|part|portion)|(?<!\\bof )\\bmine|\\bi (?:only )?(?:pay|owe)|我(?:嗰|個|的)?份|我(?:只)?出)\\s*(?:is|was|係|是)?\\s*[:=]?\\s*" + VALUE), value],
    [rx("(?<![\\d.,/:$-])" + VALUE + "\\s*(?:is |was )?(?:mine|my (?:share|part|portion))\\b"), value],
    [rx("\\b(?:split (?:it )?(?:in half|50\\/50)|50\\/50(?: split)?|split halves|my half)(?![\\w/])|一人一半"), () => ({ of: 2 })],
    [rx("\\b(?:split|shared?)\\s+(?:it\\s+)?(?:with|(?:between|among)\\s+(?:me|us)\\s+(?:and|&))\\s+" + EN_N + "(?:\\s+" + FOLK + "\\b)?"), plusMe],
    [rx("\\b(?:split|(?:shared?|divided)\\s+(?:between|by|among))\\s+(?:(?:it\\s+)?(?:between|by|among|into)\\s+)?" + EN_N + "(?:[\\s-]*(?:ways?|people|persons?|pax|of us)\\b)?"), split],
    [rx("\\b" + EN_N + "[\\s-]*(?:ways?[\\s-]+split|people split)\\b"), split],
    [rx("[同和]\\s*" + ZH_N + "\\s*個?(?:朋友|同事|屋企人|家人|人)\\s*(?:平分|夾|分|AA)"), plusMe],
    [rx("(?:平分|夾|(?<!百)分|AA)\\s*" + ZH_N + "\\s*(?:份|個?人)"), split],
    [rx(ZH_N + "\\s*個?人\\s*(?:平分|夾|分|AA)"), split],
  ];
  const SHARE_STOP = /[，、;；\n]|,(?!\d{3}(?:\D|$))|\s[+&]\s|\sand\s/i; // where the next item starts
  function shareIn(text, endOk) {
    const t = String(text || "");
    for (const [re, read] of SHARE_SAYS) {
      const m = t.match(re); if (!m) continue;
      const after = t.slice(m.index + m[0].length), end = after.split(SHARE_STOP)[0];
      if (/[^\s.!。！]/.test(end) && !(endOk && endOk(end))) continue;
      const share = read(m.groups || {});
      if (share.of !== undefined && !(share.of >= 2 && share.of <= 20) || share.part !== undefined && !(share.part >= 0 && share.part <= 1)) continue;
      return { share, rest: (t.slice(0, m.index) + " " + after).replace(/[^\S\n]+/g, " ").trim() };
    }
    return { share: null, rest: t };
  }
  // Her own part of a saved purchase, in HK$. No `share` = all of it. A refund's share is negative, like its amount.
  const myShare = (t) => { const a = t.amount || 0; return typeof t.share !== "number" ? a : a > 0 ? Math.min(a, Math.max(0, t.share)) : Math.max(a, Math.min(0, t.share)); };

  // ---------- trips (Agnes, 2 Jan 2027) ----------
  // A trip is { id, name, from, to }. A purchase dated inside it belongs to it, unless the purchase says otherwise:
  // `trip` is a trip's id (a flight paid weeks before) or "none" (a Hong Kong bill paid while away).
  // On a day two trips share, the one that starts later wins. A removed trip's id counts as nothing said.
  const tripOn = (date, trips) => (trips || []).filter((x) => x.from <= date && date <= x.to).sort((a, b) => b.from.localeCompare(a.from))[0] || null;
  const tripOf = (t, trips) => t.trip === "none" ? null : (trips || []).find((x) => x.id === t.trip) || tripOn(t.date || "", trips);
  // What to save for a picked trip ("" = no trip): nothing when the date already says it, so changing the trip's days still works.
  const tripSaid = (id, date, trips) => { const on = tripOn(date, trips); return id === (on ? on.id : "") ? undefined : id || "none"; };

  // "taiwan trip 300 twd", "flight 2140 trip to Japan", "台灣旅行 晚餐 300": the trip said in the text. A trip that is on, coming up or ended in the
  // last 30 days; of two with one name, the nearest. Gives back { phrase, id } or, if there is no such trip yet, { phrase, name }.
  const NOT_TRIP = /^(?:my|our|the|a|an|this|that|last|next|business|work|day|round|school|field|road|boat|ski|weekend|family|hk|one|two|return|for|on|in|from|with|and)$/i;
  function tripNamed(text, trips, date) {
    const t = String(text || ""), E = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"), days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
    const far = (x) => (date < x.from ? days(date, x.from) : date > x.to ? days(x.to, date) : 0);
    const near = (trips || []).filter((x) => days(x.to, date) <= 30).sort((a, b) => b.name.length - a.name.length || far(a) - far(b) || b.from.localeCompare(a.from));
    for (const x of near) {
      const n = E(x.name.replace(/\s+trip$/i, "")), m = t.match(new RegExp("(?<![\\p{L}\\d])(?:" + n + "\\s*(?:trip(?![\\p{L}.])|旅行|之旅)|trip\\s+to\\s+" + n + "(?![\\p{L}\\d]))", "iu"));
      if (m) return { phrase: m[0], id: x.id };
    }
    const m = t.match(/(?<![\p{L}\d.])([a-z][a-z'-]+)\s+trip(?![\p{L}.])/iu) || t.match(/(?<![\p{L}\d])trip\s+to\s+([a-z][a-z'-]+)/iu) || t.match(/([\u4e00-\u9fff]{2,3}?)(?:旅行|之旅)/);
    return m && !NOT_TRIP.test(m[1]) ? { phrase: m[0], name: m[1][0].toUpperCase() + m[1].slice(1) } : null;
  }
  // The name of a purchase without the trip said beside it ("Taiwan trip eslite": eslite). A name that is only the trip stays.
  const tripLess = (name, said) => { const s = String(name || ""), i = said ? s.toLowerCase().indexOf(said.phrase.toLowerCase()) : -1; if (i < 0) return s; const r = (s.slice(0, i) + " " + s.slice(i + said.phrase.length)).replace(/\s+/g, " ").replace(/^[\s,;:-]+|[\s,;:-]+$/g, ""); return /\p{L}/u.test(r) ? r[0].toUpperCase() + r.slice(1) : s; };

  const HEADS = /^\s*(people|persons?|ppl|pax|friends|個人|个人|人|位)(?![a-z])/i, CUR_NEXT = /^\s*(won|yen|jpy|krw|usd|twd|ntd|thb|baht|sgd|aud|cad|nzd|euros?|eur|gbp|mop|rmb|cny)(?![a-z])/i;
  // The amount in one item of the log: a $-marked number if there is one, otherwise the last stand-alone number ("7-11 23" → 23).
  function itemAmount(seg) {
    const re = /(hk\$|\$|hkd\s?)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?(\s?(?:蚊|元|hkd|dollars?|bucks))?/gi;
    const found = []; let m;
    while ((m = re.exec(seg))) {
      const s = m.index, e = s + m[0].length, before = seg[s - 1] || "", after = seg[e] || "", after2 = seg[e + 1] || "";
      if (/[\d.\-\/:]/.test(before) && !m[1]) continue;
      if (/[\-\/:]/.test(after) && /\d/.test(after2)) continue;
      if (/[a-z]/i.test(after) && !m[4] && !/^(won|yen|jpy|krw|usd|twd|ntd|thb|baht|sgd|aud|cad|nzd|eur|gbp|mop|rmb|cny)(?![a-z])/i.test(seg.slice(e))) continue; // "30000won", "100usd"
      found.push({ s, e, v: parseFloat(m[2].replace(/,/g, "") + (m[3] || "")), marked: !!(m[1] || m[4]) });
    }
    if (!found.length) return null;
    // "buffet 1200 paid for 3", "dinner 1200 for 4", "buffet 1200 3人": how many people, when another number can be the price
    const price = (g, min) => g.v > min && !/\b(bus|route|flight|room|gate|line|no\.?|table)\s*$/i.test(seg.slice(0, g.s));
    const heads = (f) => { if (f.marked || f.v > 20 || f.v % 1) return false;
      const sure = /\bpaid for\s*$/i.test(seg.slice(0, f.s)) || HEADS.test(seg.slice(f.e));
      return (sure || /\bfor\s*$/i.test(seg.slice(0, f.s)) && !CUR_NEXT.test(seg.slice(f.e))) && found.some((g) => g !== f && price(g, sure ? f.v : f.v * 5)); };
    const sums = found.filter((f) => !heads(f));
    const pick = sums.filter((f) => f.marked).pop() || sums[sums.length - 1];
    if (!(pick.v > 0)) return null;
    return { amount: Math.round(pick.v * 100) / 100, rest: seg.slice(0, pick.s) + " " + seg.slice(pick.e) };
  }

  const api = { quickParse, dateIn, shareIn, itemAmount, myShare, tripOn, tripOf, tripSaid, tripNamed, tripLess, APPROX };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.QuickParse = api;
})(typeof window !== "undefined" ? window : globalThis);
