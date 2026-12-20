/**
 * Built-in lists and presets for the reader: themes, highlight colours,
 * TXT chapter patterns, AI providers, read-aloud languages and voices.
 * Same values as Koodo's closed KookitConfig (checked by core.test.ts),
 * minus Koodo's own server addresses and sign-in settings.
 */
import voices from "./voiceLists.json";

/** App language code → language name sent to converters and AI prompts. */
const ConvertLangMap = {
  "en": "English",
  "zhCN": "Chinese",
  "zhTW": "Chinese",
  "zhMO": "Chinese",
  "tr": "Turkish",
  "ar": "Arabic",
  "ro": "Romanian",
  "pl": "Polish",
  "cs": "Czech",
  "ja": "Japanese",
  "ta": "Tamil",
  "uk": "Ukrainian",
  "sl": "Slovenian",
  "bo": "Tibetan",
  "id": "Indonesian",
  "hy": "Armenian",
  "el": "Greek",
  "hu": "Hungarian",
  "hi": "Hindi",
  "bg": "Bulgarian",
  "nl": "Dutch",
  "it": "Italian",
  "bn": "Bengali",
  "tl": "Tagalog",
  "sv": "Swedish",
  "ga": "Irish",
  "ko": "Korean",
  "de": "German",
  "ru": "Russian",
  "es": "Spanish",
  "fr": "French",
  "fa": "Persian",
  "ptBR": "Portuguese",
  "th": "Thai",
  "sr": "Serbian",
  "am": "Amharic",
  "da": "Danish",
  "fi": "Finnish",
  "ie": "Interlingue",
  "pt": "Portuguese",
  "vi": "Vietnamese"
};

/** Chapter title patterns offered by the TXT parser. */
const ContentRegxConfig = [
  {"label": "Default parser", "value": "Default parser", "subtitle": "Suitable for most txt files", "regex": ""},
  {"label": "Chinese novel parser", "value": "Chinese novel parser", "subtitle": "Suitable for most Chinese novels, eg. 第一章，第2回", "regex": "^\\s*(第[0-9一二三四五六七八九十百千万零壹贰叁肆伍陆柒捌玖拾佰仟]+[章回])\\s*"},
  {"label": "English novel parser", "value": "English novel parser", "subtitle": "Suitable for most English novels, eg. Chapter 1, Part II", "regex": "^\\s*(Chapter|Part|Book|CHAPTER|PART|BOOK)\\s*"},
  {"label": "Number parser", "value": "Number parser", "subtitle": "Suitable for novels with number chapter titles, eg. 1, 2, 3", "regex": "^\\s*([0-9]+[\\s.、：:·\\-—]+|[一二三四五六七八九十百千万零]+[\\s.、：:·\\-—]+).+"}
];

/** Reader settings that can be kept per book. */
const StyleKeys = [
  "backgroundColor",
  "textColor",
  "fontSize",
  "margin",
  "pageGap",
  "letterSpacing",
  "paraSpacing",
  "scale",
  "brightness",
  "fontFamily",
  "subFontFamily",
  "lineHeight",
  "textAlign",
  "textOrientation",
  "convertChinese",
  "selectAction",
  "fullTranslationMode",
  "readerMode",
  "pdfReaderMode",
  "isBold",
  "isIndent",
  "isSliding",
  "isUnderline",
  "isShadow",
  "isItalic",
  "isInvert",
  "isBionic",
  "isHyphenation",
  "isOrphanWidow",
  "isKeepPDFBackground",
  "isAllowScript",
  "isStartFromEven"
];

/** AI services the user can connect with their own key. */
const AiProviderList = [
  {"id": "custom", "name": "Custom model", "defaultEndpoint": "", "modelsEndpoint": ""},
  {"id": "openai", "name": "OpenAI", "defaultEndpoint": "https://api.openai.com/v1", "modelsEndpoint": "https://api.openai.com/v1/models"},
  {"id": "anthropic", "name": "Anthropic", "defaultEndpoint": "https://api.anthropic.com/v1", "modelsEndpoint": "https://api.anthropic.com/v1/models", "authType": "x-api-key"},
  {"id": "google", "name": "Google Gemini", "defaultEndpoint": "https://generativelanguage.googleapis.com/v1beta/openai", "modelsEndpoint": "https://generativelanguage.googleapis.com/v1beta/openai/models"},
  {"id": "deepseek", "name": "DeepSeek", "defaultEndpoint": "https://api.deepseek.com/v1", "modelsEndpoint": "https://api.deepseek.com/v1/models"},
  {"id": "mistral", "name": "Mistral AI", "defaultEndpoint": "https://api.mistral.ai/v1", "modelsEndpoint": "https://api.mistral.ai/v1/models"},
  {"id": "cohere", "name": "Cohere", "defaultEndpoint": "https://api.cohere.ai/compatibility/v1", "modelsEndpoint": "https://api.cohere.ai/compatibility/v1/models"},
  {"id": "groq", "name": "Groq", "defaultEndpoint": "https://api.groq.com/openai/v1", "modelsEndpoint": "https://api.groq.com/openai/v1/models"},
  {"id": "together", "name": "Together AI", "defaultEndpoint": "https://api.together.xyz/v1", "modelsEndpoint": "https://api.together.xyz/v1/models"},
  {"id": "fireworks", "name": "Fireworks AI", "defaultEndpoint": "https://api.fireworks.ai/inference/v1", "modelsEndpoint": "https://api.fireworks.ai/inference/v1/models"},
  {"id": "perplexity", "name": "Perplexity", "defaultEndpoint": "https://api.perplexity.ai", "modelsEndpoint": "https://api.perplexity.ai/v1/models"},
  {"id": "openrouter", "name": "OpenRouter", "defaultEndpoint": "https://openrouter.ai/api/v1", "modelsEndpoint": "https://openrouter.ai/api/v1/models"},
  {"id": "ai21", "name": "AI21 Labs", "defaultEndpoint": "https://api.ai21.com/studio/v1", "modelsEndpoint": "https://api.ai21.com/studio/v1/models"},
  {"id": "xai", "name": "xAI (Grok)", "defaultEndpoint": "https://api.x.ai/v1", "modelsEndpoint": "https://api.x.ai/v1/models"},
  {"id": "sambanova", "name": "SambaNova", "defaultEndpoint": "https://api.sambanova.ai/v1", "modelsEndpoint": "https://api.sambanova.ai/v1/models"},
  {"id": "cerebras", "name": "Cerebras", "defaultEndpoint": "https://api.cerebras.ai/v1", "modelsEndpoint": "https://api.cerebras.ai/v1/models"},
  {"id": "hyperbolic", "name": "Hyperbolic", "defaultEndpoint": "https://api.hyperbolic.xyz/v1", "modelsEndpoint": "https://api.hyperbolic.xyz/v1/models"},
  {"id": "novita", "name": "Novita AI", "defaultEndpoint": "https://api.novita.ai/openai", "modelsEndpoint": "https://api.novita.ai/openai/models"},
  {"id": "lepton", "name": "Lepton AI", "defaultEndpoint": "https://llm.lepton.run/api/v1", "modelsEndpoint": "https://llm.lepton.run/api/v1/models"},
  {"id": "deepinfra", "name": "DeepInfra", "defaultEndpoint": "https://api.deepinfra.com/v1/openai", "modelsEndpoint": "https://api.deepinfra.com/v1/openai/models"},
  {"id": "replicate", "name": "Replicate", "defaultEndpoint": "https://api.replicate.com/v1", "modelsEndpoint": "https://api.replicate.com/v1/models"},
  {"id": "zhipu", "name": "Zhipu AI (智谱)", "defaultEndpoint": "https://open.bigmodel.cn/api/paas/v4", "modelsEndpoint": "https://open.bigmodel.cn/api/paas/v4/models"},
  {"id": "qwen", "name": "Alibaba Qwen (通义千问)", "defaultEndpoint": "https://dashscope.aliyuncs.com/compatible-mode/v1", "modelsEndpoint": "https://dashscope.aliyuncs.com/compatible-mode/v1/models"},
  {"id": "moonshot", "name": "Moonshot (月之暗面)", "defaultEndpoint": "https://api.moonshot.cn/v1", "modelsEndpoint": "https://api.moonshot.cn/v1/models"},
  {"id": "baidu", "name": "Baidu ERNIE (文心一言)", "defaultEndpoint": "https://qianfan.baidubce.com/v2", "modelsEndpoint": "https://qianfan.baidubce.com/v2/models"},
  {"id": "doubao", "name": "Volcengine Doubao (豆包)", "defaultEndpoint": "https://ark.cn-beijing.volces.com/api/v3", "modelsEndpoint": "https://ark.cn-beijing.volces.com/api/v3/models"},
  {"id": "spark", "name": "iFlytek Spark (讯飞星火)", "defaultEndpoint": "https://spark-api-open.xf-yun.com/v1", "modelsEndpoint": "https://spark-api-open.xf-yun.com/v1/models"},
  {"id": "hunyuan", "name": "Tencent Hunyuan (腾讯混元)", "defaultEndpoint": "https://api.hunyuan.cloud.tencent.com/v1", "modelsEndpoint": "https://api.hunyuan.cloud.tencent.com/v1/models"},
  {"id": "minimaxi", "name": "MiniMax (国内版)", "defaultEndpoint": "https://api.minimaxi.com/v1", "modelsEndpoint": "https://api.minimaxi.com/v1/models"},
  {"id": "minimax", "name": "MiniMax (国际版)", "defaultEndpoint": "https://api.minimax.io/v1", "modelsEndpoint": "https://api.minimax.io/v1/models"},
  {"id": "baichuan", "name": "Baichuan (百川)", "defaultEndpoint": "https://api.baichuan-ai.com/v1", "modelsEndpoint": "https://api.baichuan-ai.com/v1/models"},
  {"id": "stepfun", "name": "StepFun (阶跃星辰)", "defaultEndpoint": "https://api.stepfun.com/v1", "modelsEndpoint": "https://api.stepfun.com/v1/models"},
  {"id": "lingyi", "name": "Lingyiwanwu (零一万物)", "defaultEndpoint": "https://api.lingyiwanwu.com/v1", "modelsEndpoint": "https://api.lingyiwanwu.com/v1/models"},
  {"id": "siliconflow", "name": "SiliconFlow (硅基流动)", "defaultEndpoint": "https://api.siliconflow.cn/v1", "modelsEndpoint": "https://api.siliconflow.cn/v1/models"},
  {"id": "siliconflowglobal", "name": "SiliconFlow (国际版)", "defaultEndpoint": "https://api.siliconflow.com/v1", "modelsEndpoint": "https://api.siliconflow.com/v1/models"},
  {"id": "sensenova", "name": "SenseNova (日日新)", "defaultEndpoint": "https://token.sensenova.cn/v1", "modelsEndpoint": "https://token.sensenova.cn/v1/models"},
  {"id": "infini", "name": "Infini AI (无问芯穹)", "defaultEndpoint": "https://cloud.infini-ai.com/maas/v1", "modelsEndpoint": "https://cloud.infini-ai.com/maas/v1/models"},
  {"id": "ollama", "name": "Ollama (Local)", "defaultEndpoint": "http://localhost:11434/v1", "modelsEndpoint": "http://localhost:11434/v1/models"},
  {"id": "lmstudio", "name": "LM Studio (Local)", "defaultEndpoint": "http://localhost:1234/v1", "modelsEndpoint": "http://localhost:1234/v1/models"},
  {"id": "vllm", "name": "vLLM (Local)", "defaultEndpoint": "http://localhost:8000/v1", "modelsEndpoint": "http://localhost:8000/v1/models"},
  {"id": "azure", "name": "Azure OpenAI", "defaultEndpoint": "", "modelsEndpoint": ""},
  {"id": "aws_bedrock", "name": "AWS Bedrock", "defaultEndpoint": "", "modelsEndpoint": ""}
];

/** Built-in prompts for AI translation, dictionary and assistant. */
const DefaultPrompts = {
  "aiTranslate": "You are a professional translator. Translate the following text from {from} to {to}. Only return the translated text, no explanations.\n\nText: {text}",
  "aiDict": "You are a professional dictionary assistant. Analyze the word or phrase: {word}\nProvide a comprehensive explanation including pronunciation, definitions, example sentences, and usage notes using {to} as the target language. ",
  "aiAssistance": "You are a helpful reading assistant. The user is reading a book. Here is the context:\n{text}\n\nAnswer the user's question concisely and helpfully, and reply with the same language."
};

/** Languages for read-aloud, with a sample sentence each. */
const SpeechList = [
  {"label": "English", "code": "en", "example": "To be, or not to be, that is the question."},
  {"label": "Simplified Chinese", "code": "zh", "example": "千里之行，始于足下。"},
  {"label": "Japanese", "code": "ja", "example": "猿も木から落ちる。"},
  {"label": "Korean", "code": "ko", "example": "가는 날이 장날이다."},
  {"label": "French", "code": "fr", "example": "Liberté, égalité, fraternité."},
  {"label": "German", "code": "de", "example": "Der Weg ist das Ziel."},
  {"label": "Spanish", "code": "es", "example": "La vida es un sueño."},
  {"label": "Italian", "code": "it", "example": "Dolce far niente."},
  {"label": "Russian", "code": "ru", "example": "Век живи, век учись."},
  {"label": "Portuguese", "code": "pt", "example": "Saudade é um sentimento profundo."},
  {"label": "Hindi", "code": "hi", "example": "सपने वो नहीं जो हम सोते वक्त देखते हैं।"},
  {"label": "Afrikaans", "code": "af", "example": "Die lewe is 'n geskenk."},
  {"label": "Amharic", "code": "am", "example": "ዕውቀት ብርሃን ነው።"},
  {"label": "Arabic", "code": "ar", "example": "العلم نور والجهل ظلام."},
  {"label": "Azerbaijani", "code": "az", "example": "Elm işıqdır, cəhalət zülmət."},
  {"label": "Bulgarian", "code": "bg", "example": "Знанието е сила."},
  {"label": "Bengali", "code": "bn", "example": "জ্ঞানই শক্তি।"},
  {"label": "Bosnian", "code": "bs", "example": "Znanje je moć."},
  {"label": "Catalan", "code": "ca", "example": "El saber no ocupa lloc."},
  {"label": "Czech", "code": "cs", "example": "Bez práce nejsou koláče."},
  {"label": "Welsh", "code": "cy", "example": "Nid aur popeth melyn."},
  {"label": "Danish", "code": "da", "example": "Lykken er ikke et sted, men en retning."},
  {"label": "Greek", "code": "el", "example": "Η γνώση είναι δύναμη."},
  {"label": "Estonian", "code": "et", "example": "Teadmine on jõud."},
  {"label": "Basque", "code": "eu", "example": "Jakitea boterea da."},
  {"label": "Persian", "code": "fa", "example": "دانش قدرت است."},
  {"label": "Finnish", "code": "fi", "example": "Tieto on valtaa."},
  {"label": "Filipino", "code": "fil", "example": "Ang kaalaman ay kapangyarihan."},
  {"label": "Irish", "code": "ga", "example": "Is fearr Gaeilge briste ná Béarla cliste."},
  {"label": "Galician", "code": "gl", "example": "O saber non ocupa lugar."},
  {"label": "Gujarati", "code": "gu", "example": "જ્ઞાન શક્તિ છે."},
  {"label": "Hebrew", "code": "he", "example": "ידע הוא כוח."},
  {"label": "Croatian", "code": "hr", "example": "Znanje je moć."},
  {"label": "Hungarian", "code": "hu", "example": "A tudás hatalom."},
  {"label": "Armenian", "code": "hy", "example": "Գիտելիքը ուժ է."},
  {"label": "Indonesian", "code": "id", "example": "Pengetahuan adalah kekuatan."},
  {"label": "Icelandic", "code": "is", "example": "Þekking er máttur."},
  {"label": "Inuktitut", "code": "iu", "example": "ᐃᓕᓐᓂᐊᕐᓂᖅ ᐱᒻᒪᕆᐅᕗᖅ."},
  {"label": "Javanese", "code": "jv", "example": "Ilmu iku kelakone kanthi laku."},
  {"label": "Georgian", "code": "ka", "example": "ცოდნა ძალაა."},
  {"label": "Kazakh", "code": "kk", "example": "Білім — күш."},
  {"label": "Khmer", "code": "km", "example": "ចំណេះដឹងគឺជាអំណាច។"},
  {"label": "Kannada", "code": "kn", "example": "ಜ್ಞಾನವೇ ಶಕ್ತಿ."},
  {"label": "Lao", "code": "lo", "example": "ຄວາມຮູ້ຄືພະລັງ."},
  {"label": "Lithuanian", "code": "lt", "example": "Žinios yra jėga."},
  {"label": "Latvian", "code": "lv", "example": "Zināšanas ir spēks."},
  {"label": "Macedonian", "code": "mk", "example": "Знаењето е моќ."},
  {"label": "Malayalam", "code": "ml", "example": "അറിവ് ശക്തിയാണ്."},
  {"label": "Mongolian", "code": "mn", "example": "Мэдлэг бол хүч."},
  {"label": "Marathi", "code": "mr", "example": "ज्ञान हीच शक्ती आहे."},
  {"label": "Malay", "code": "ms", "example": "Ilmu itu cahaya."},
  {"label": "Maltese", "code": "mt", "example": "L-għarfien huwa l-poter."},
  {"label": "Burmese", "code": "my", "example": "ဗဟုသုတသည် အားဖြစ်သည်။"},
  {"label": "Norwegian", "code": "nb", "example": "Kunnskap er makt."},
  {"label": "Nepali", "code": "ne", "example": "ज्ञान नै शक्ति हो।"},
  {"label": "Dutch", "code": "nl", "example": "Kennis is macht."},
  {"label": "Odia", "code": "or", "example": "ଜ୍ଞାନ ହିଁ ଶକ୍ତି।"},
  {"label": "Punjabi", "code": "pa", "example": "ਗਿਆਨ ਹੀ ਸ਼ਕਤੀ ਹੈ।"},
  {"label": "Polish", "code": "pl", "example": "Wiedza to potęga."},
  {"label": "Pashto", "code": "ps", "example": "د پوهې ډیوه روښانه ده."},
  {"label": "Romanian", "code": "ro", "example": "Cartea este o comoară."},
  {"label": "Sinhala", "code": "si", "example": "දැනුම බලයකි."},
  {"label": "Slovak", "code": "sk", "example": "Vedomosti sú sila."},
  {"label": "Slovenian", "code": "sl", "example": "Znanje je moč."},
  {"label": "Somali", "code": "so", "example": "Aqoontu waa iftiin."},
  {"label": "Albanian", "code": "sq", "example": "Dija është fuqi."},
  {"label": "Serbian", "code": "sr", "example": "Знање је моћ."},
  {"label": "Sundanese", "code": "su", "example": "Élmu éta cahaya."},
  {"label": "Swedish", "code": "sv", "example": "Kunskap är makt."},
  {"label": "Swahili", "code": "sw", "example": "Maarifa ni nguvu."},
  {"label": "Tamil", "code": "ta", "example": "அறிவே ஆற்றல்."},
  {"label": "Telugu", "code": "te", "example": "జ్ఞానమే శక్తి."},
  {"label": "Thai", "code": "th", "example": "ความรู้คือพลัง."},
  {"label": "Turkish", "code": "tr", "example": "Bilgi güçtür."},
  {"label": "Ukrainian", "code": "uk", "example": "Знання — сила."},
  {"label": "Urdu", "code": "ur", "example": "علم ہی طاقت ہے۔"},
  {"label": "Uzbek", "code": "uz", "example": "Bilim – kuch."},
  {"label": "Vietnamese", "code": "vi", "example": "Học vấn là sức mạnh."},
  {"label": "Wu Chinese", "code": "wuu", "example": "学问是力量。"},
  {"label": "Cantonese", "code": "yue", "example": "知識就係力量。"},
  {"label": "Zulu", "code": "zu", "example": "Ulwazi lungamandla."}
];

/** Highlight styles. */
const HighlightStyleTypes = [
  {"value": "background", "label": "Highlight background"},
  {"value": "underline", "label": "Underline"},
  {"value": "strikethrough", "label": "Strikethrough"},
  {"value": "wavy", "label": "Wavy underline"}
];

/** Preset colours for each highlight style. */
const HighlightPresetColors = {
  "background": [
    "#F3C9C9",
    "#FEF3CD",
    "#CEFACD",
    "#CDE9FA"
  ],
  "underline": [
    "#FF0000",
    "#60A5FA",
    "#FF9900",
    "#2EFF2E"
  ],
  "strikethrough": [
    "#FF0000",
    "#60A5FA",
    "#FF9900",
    "#2EFF2E"
  ],
  "wavy": [
    "#FF0000",
    "#60A5FA",
    "#FF9900",
    "#2EFF2E"
  ]
};

/** Reader colour themes. */
const PresetThemeList = [
  {"key": "yellow", "textColor": "rgba(89, 68, 41,1)", "backgroundColor": "rgba(233, 216, 188,1)", "title": "羊皮"},
  {"key": "green", "textColor": "rgba(54, 80, 62,1)", "backgroundColor": "rgba(197, 231, 207,1)", "title": "护眼"},
  {"key": "light", "textColor": "rgba(0,0,0,1)", "backgroundColor": "rgba(255,255,255,1)", "title": "白天"},
  {"key": "night", "textColor": "rgba(255,255,255,1)", "backgroundColor": "rgba(44,47,49,1)", "title": "黑夜"},
  {"key": "sepia", "textColor": "rgba(93, 64, 55,1)", "backgroundColor": "rgba(245, 235, 220,1)", "title": "古卷"},
  {"key": "blue", "textColor": "rgba(28, 52, 84,1)", "backgroundColor": "rgba(230, 240, 250,1)", "title": "晨雾"},
  {"key": "purple", "textColor": "rgba(68, 42, 84,1)", "backgroundColor": "rgba(240, 230, 250,1)", "title": "紫萝"},
  {"key": "pink", "textColor": "rgba(84, 42, 68,1)", "backgroundColor": "rgba(250, 235, 245,1)", "title": "樱花"},
  {"key": "brown", "textColor": "rgba(74, 54, 42,1)", "backgroundColor": "rgba(240, 230, 215,1)", "title": "木纹"},
  {"key": "gray", "textColor": "rgba(64, 64, 64,1)", "backgroundColor": "rgba(240, 240, 240,1)", "title": "素雅"},
  {"key": "darkgreen", "textColor": "rgba(200, 220, 200,1)", "backgroundColor": "rgba(25, 35, 30,1)", "title": "深林"},
  {"key": "darkblue", "textColor": "rgba(200, 210, 230,1)", "backgroundColor": "rgba(20, 30, 45,1)", "title": "深海"},
  {"key": "coral", "textColor": "rgba(84, 50, 42,1)", "backgroundColor": "rgba(255, 235, 230,1)", "title": "珊瑚"},
  {"key": "mint", "textColor": "rgba(42, 74, 64,1)", "backgroundColor": "rgba(230, 250, 245,1)", "title": "薄荷"},
  {"key": "lavender", "textColor": "rgba(54, 42, 74,1)", "backgroundColor": "rgba(245, 240, 255,1)", "title": "薰衣"},
  {"key": "cream", "textColor": "rgba(74, 64, 42,1)", "backgroundColor": "rgba(255, 250, 240,1)", "title": "奶油"},
  {"key": "darkbrown", "textColor": "rgba(230, 215, 200,1)", "backgroundColor": "rgba(35, 25, 20,1)", "title": "深棕"},
  {"key": "olive", "textColor": "rgba(64, 74, 42,1)", "backgroundColor": "rgba(240, 245, 230,1)", "title": "橄榄"},
  {"key": "rose", "textColor": "rgba(84, 42, 54,1)", "backgroundColor": "rgba(255, 240, 245,1)", "title": "玫瑰"},
  {"key": "slate", "textColor": "rgba(54, 64, 74,1)", "backgroundColor": "rgba(235, 240, 245,1)", "title": "石板"}
];

/** Open dictionaries offered for download. */
const CloudDictList = [
  {"id": "basic-english-irish", "name": "Basic English-Irish Dictionary", "translation": "简明英爱词典", "source": "Pat Griffin"},
  {"id": "english-italian", "name": "English-Italian Dictionary", "translation": "简明英意词典", "source": "Pat Griffin"},
  {"id": "cc-cedict", "name": "CC-CEDICT", "translation": "简明中英词典", "source": "www.mdbg.net"},
  {"id": "et-tedict", "name": "ET-TEDICT", "translation": "简明中英英中词典", "source": "cdict-1.0-1.i386.rpm"},
  {"id": "jmdict", "name": "Japanese English Dictionary", "translation": "简明日英词典", "source": "JMDict"},
  {"id": "moby", "name": "Moby Thesaurus", "translation": "Moby Thesaurus", "source": "Chua Welic"},
  {"id": "wordnet", "name": "Wordnet", "translation": "Wordnet", "source": "Chua Welic"},
  {"id": "opted", "name": "Online Plain Text English Dictionary", "translation": "简明英英词典", "source": "Chua Welic"},
  {"id": "english-arabic", "name": "English-Arabic Dictionary", "translation": "简明英阿词典", "source": "Khaldoun Mahmoud"},
  {"id": "tcm_textbook", "name": "中医教材仓库", "translation": "中医教材仓库", "source": "Fredrik Jornebo"},
  {"id": "ecdict", "name": "ECDICT", "translation": "简明英汉字典增强版", "source": "GitHub-skywind3000"}
];

/** Voices of Koodo's paid read-aloud service (shown only as "Official"). */
const OfficialVoiceList: { name: string; gender: string; displayName: string; locale: string; language?: string }[] =
  voices.OfficialVoiceList;
const AzureTTSVoiceList: { name: string; gender: string; displayName: string; locale: string }[] =
  voices.AzureTTSVoiceList;
const SelfHostedVoiceList: string[] = voices.SelfHostedVoiceList;

export const AppConfig = {
  ConvertLangMap,
  ContentRegxConfig,
  StyleKeys,
  AiProviderList,
  DefaultPrompts,
  SpeechList,
  HighlightStyleTypes,
  HighlightPresetColors,
  PresetThemeList,
  CloudDictList,
  OfficialVoiceList,
  AzureTTSVoiceList,
  SelfHostedVoiceList,
};
