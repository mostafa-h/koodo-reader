/**
 * Built-in lists and presets for the reader: themes, highlight colours,
 * TXT chapter patterns and AI providers.
 * Same values as Koodo's closed KookitConfig (checked by core.test.ts),
 * minus Koodo's own server addresses and sign-in settings.
 */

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

/** Built-in prompt for Ask AI. */
const DefaultPrompts = {
  "aiAssistance": "You are a helpful reading assistant. The user is reading a book. Here is the context:\n{text}\n\nAnswer the user's question concisely and helpfully, and reply with the same language."
};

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

export const AppConfig = {
  ContentRegxConfig,
  StyleKeys,
  AiProviderList,
  DefaultPrompts,
  HighlightStyleTypes,
  HighlightPresetColors,
  PresetThemeList,
};
