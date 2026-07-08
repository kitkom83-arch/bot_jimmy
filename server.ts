import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const BOT_TOKEN = (process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || "").trim();
const WEBHOOK_BASE_URL = (process.env.WEBHOOK_BASE_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, "");
const TELEGRAM_WEBHOOK_SECRET = (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();

app.use(express.json({ limit: "10mb" }));

type BotConfig = {
  name: string;
  token?: string;
  platform: "bot" | "group" | "channel" | "all";
  botSettings: {
    welcomeMessage: string;
    enableAiAssistant: boolean;
    aiPrompt: string;
    keyboards: Array<{ text: string; response: string }>;
    autoReplies: Array<{ keyword: string; reply: string; imageUrl?: string }>;
  };
  botCommands?: Array<{ command: string; description: string; reply: string }>;
  botButtons?: {
    inlineButtons: Array<{ text: string; url?: string; reply?: string }>;
    replyKeyboard: Array<{ text: string; reply: string }>;
  };
  botMenuButton?: { type: "commands" | "web_app" | "default"; text: string; url: string };
  groupSettings: {
    welcomeNewMember: boolean;
    welcomeMessage: string;
    antiSpam: { blockLinks: boolean; blockSwearWords: boolean; warnLimit: number };
    rulesAnnouncement: string;
    rulesInterval: number;
    customCommands: Array<{ command: string; reply: string }>;
    keywordMonitoring?: {
      enable: boolean;
      keywords: string[];
      notificationType: "email" | "bot_message" | "both";
      adminEmail?: string;
      alertThreshold?: number;
    };
  };
  channelSettings: {
    autoSignature: boolean;
    autoSignatureText: string;
    enableFormatting: "HTML" | "MarkdownV2" | "None";
    scheduledPosts: Array<{ id: string; time: string; content: string; imageUrl?: string }>;
  };
  adminPermissions: {
    canDeleteMessages: boolean;
    canBanUsers: boolean;
    canPinMessages: boolean;
    canChangeGroupInfo: boolean;
  };
  privacySettings: {
    allowDirectMessages: boolean;
    groupPrivacyMode: boolean;
    showPublicStats: boolean;
    hideBotCreator: boolean;
  };
  externalApis?: {
    webhookUrl?: string;
    googleSheetsUrl?: string;
    customApiUrl?: string;
    apiAuthToken?: string;
    sendLeadsToApi?: boolean;
    geminiApiKey?: string;
    openaiApiKey?: string;
  };
  mediaLibrary?: Array<{ id: string; name: string; url: string; type: string }>;
  marketingSettings?: {
    enableMilestoneNotifications: boolean;
    milestones: Array<{ pointsThreshold: number; message: string }>;
    campaignName?: string;
    rewardPointsPerInvite?: number;
    challengeQuestion?: string;
    challengeAnswer?: string;
    challengeActive?: boolean;
  };
};

const DEFAULT_BOT_CONFIG: BotConfig = {
  name: "Jimmy_bot",
  token: "",
  platform: "all",
  botSettings: {
    welcomeMessage: "สวัสดีครับ! Jimmy_bot พร้อมใช้งานจริงบน Telegram แล้วครับ 🤖✨\n\nพิมพ์ /help เพื่อดูเมนู หรือพิมพ์คำว่า ราคา / โปรโมชั่น / ติดต่อ เพื่อทดสอบตอบกลับอัตโนมัติ",
    enableAiAssistant: true,
    aiPrompt: "คุณคือ Jimmy_bot บอทบริการลูกค้า Telegram ตอบสั้น สุภาพ เป็นกันเอง และช่วยผู้ใช้ให้เข้าใจง่าย",
    keyboards: [
      { text: "📦 ดูบริการ", response: "ตอนนี้เรามีบริการตั้งค่าบอท Telegram, ระบบดูแลกลุ่ม, แชนแนลโพสต์อัตโนมัติ และ AI ตอบแชตครับ" },
      { text: "📞 ติดต่อแอดมิน", response: "ฝากรายละเอียดไว้ได้เลยครับ เดี๋ยวแอดมินติดต่อกลับครับ" }
    ],
    autoReplies: [
      { keyword: "ราคา", reply: "แพ็กเกจเริ่มต้นสามารถตั้งราคาได้ตามงานจริงครับ ถ้าต้องการให้พี่ช่วยประเมิน ให้ส่งจำนวนกลุ่ม/ฟีเจอร์ที่ต้องใช้มาได้เลย" },
      { keyword: "โปรโมชั่น", reply: "ตอนนี้มีโปรทดลองตั้งค่าบอทและเมนูพื้นฐานให้ใช้งานครับ 🎁" },
      { keyword: "ติดต่อ", reply: "ติดต่อแอดมินได้โดยส่งข้อความทิ้งไว้ในแชตนี้ได้เลยครับ" }
    ]
  },
  botCommands: [
    { command: "start", description: "เริ่มต้นใช้งานบอท", reply: "สวัสดีครับ ยินดีต้อนรับสู่ Jimmy_bot ครับ" },
    { command: "help", description: "ดูคำสั่งทั้งหมด", reply: "คำสั่งที่ใช้ได้: /start, /help, /rules และเมนูปุ่มด้านล่างครับ" }
  ],
  botButtons: {
    inlineButtons: [
      { text: "🌐 เปิดเว็บ Jimmy_bot", url: "https://bot-jimmy.onrender.com/" },
      { text: "📞 สอบถามแอดมิน", reply: "ต้องการติดต่อแอดมินเรื่องอะไรครับ พิมพ์รายละเอียดไว้ได้เลย" }
    ],
    replyKeyboard: [
      { text: "📦 ดูบริการ", reply: "บริการหลักคือบอท Telegram, ระบบดูแลกลุ่ม, แชนแนล และ AI ตอบกลับครับ" },
      { text: "📞 ติดต่อแอดมิน", reply: "ส่งรายละเอียดงานที่ต้องการไว้ได้เลยครับ" }
    ]
  },
  botMenuButton: { type: "commands", text: "เปิดเมนู", url: "https://bot-jimmy.onrender.com/" },
  groupSettings: {
    welcomeNewMember: true,
    welcomeMessage: "🎉 ยินดีต้อนรับคุณ {name} เข้าสู่กลุ่มครับ พิมพ์ /rules เพื่ออ่านกฎกลุ่มได้เลย",
    antiSpam: { blockLinks: true, blockSwearWords: true, warnLimit: 3 },
    rulesAnnouncement: "📢 กฎกลุ่ม: 1) ห้ามสแปม 2) ห้ามคำหยาบ 3) เคารพกันและกันครับ",
    rulesInterval: 0,
    customCommands: [{ command: "/rules", reply: "📢 กฎกลุ่ม: ห้ามสแปม ห้ามคำหยาบ และคุยกันด้วยความสุภาพครับ" }]
  },
  channelSettings: {
    autoSignature: true,
    autoSignatureText: "📢 โพสต์โดย Jimmy_bot",
    enableFormatting: "None",
    scheduledPosts: []
  },
  adminPermissions: {
    canDeleteMessages: true,
    canBanUsers: true,
    canPinMessages: true,
    canChangeGroupInfo: false
  },
  privacySettings: {
    allowDirectMessages: true,
    groupPrivacyMode: false,
    showPublicStats: true,
    hideBotCreator: false
  },
  externalApis: {
    webhookUrl: WEBHOOK_BASE_URL ? `${WEBHOOK_BASE_URL}/telegram/webhook` : "",
    googleSheetsUrl: "",
    customApiUrl: "",
    apiAuthToken: "",
    sendLeadsToApi: false
  },
  mediaLibrary: []
};

let activeBotConfig: BotConfig = { ...DEFAULT_BOT_CONFIG };
const groupWarnings = new Map<string, number>();

function safeString(value: any, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function normalizeCommand(command: string) {
  return safeString(command).replace(/^\//, "").trim().toLowerCase();
}

function stripTokenFromConfig(config: BotConfig): BotConfig {
  return { ...config, token: "" };
}

function normalizeConfig(input: any): BotConfig {
  const base = DEFAULT_BOT_CONFIG;
  const next: BotConfig = {
    ...base,
    ...(typeof input === "object" && input ? input : {}),
    token: "",
    botSettings: {
      ...base.botSettings,
      ...((input && input.botSettings) || {}),
      keyboards: Array.isArray(input?.botSettings?.keyboards) ? input.botSettings.keyboards : base.botSettings.keyboards,
      autoReplies: Array.isArray(input?.botSettings?.autoReplies) ? input.botSettings.autoReplies : base.botSettings.autoReplies
    },
    groupSettings: {
      ...base.groupSettings,
      ...((input && input.groupSettings) || {}),
      antiSpam: { ...base.groupSettings.antiSpam, ...((input && input.groupSettings?.antiSpam) || {}) },
      customCommands: Array.isArray(input?.groupSettings?.customCommands) ? input.groupSettings.customCommands : base.groupSettings.customCommands
    },
    channelSettings: {
      ...base.channelSettings,
      ...((input && input.channelSettings) || {}),
      scheduledPosts: Array.isArray(input?.channelSettings?.scheduledPosts) ? input.channelSettings.scheduledPosts : base.channelSettings.scheduledPosts
    },
    adminPermissions: { ...base.adminPermissions, ...((input && input.adminPermissions) || {}) },
    privacySettings: { ...base.privacySettings, ...((input && input.privacySettings) || {}) },
    externalApis: { ...base.externalApis, ...((input && input.externalApis) || {}) }
  };
  return stripTokenFromConfig(next);
}

function makeReplyKeyboard(config: BotConfig) {
  const labels = [
    ...(config.botSettings.keyboards || []).map((item) => item.text),
    ...((config.botButtons?.replyKeyboard || []).map((item) => item.text))
  ].filter(Boolean);

  if (!labels.length) return undefined;
  return {
    keyboard: labels.map((text) => [{ text }]),
    resize_keyboard: true,
    one_time_keyboard: false
  };
}

function makeInlineKeyboard(config: BotConfig) {
  const buttons = config.botButtons?.inlineButtons || [];
  if (!buttons.length) return undefined;
  return {
    inline_keyboard: buttons.map((button, index) => [
      button.url
        ? { text: button.text, url: button.url }
        : { text: button.text, callback_data: `reply:${index}` }
    ])
  };
}

function mockChat(message: string, config = activeBotConfig) {
  const text = message.toLowerCase();
  if (text.includes("ราคา")) return "ข้อมูลราคาเริ่มต้นขึ้นกับจำนวนกลุ่มและฟีเจอร์ที่ใช้ครับ ส่งรายละเอียดมาได้เลย เดี๋ยวช่วยประเมินให้ครับ";
  if (text.includes("สวัสดี") || text.includes("hello") || text.includes("hi")) return `สวัสดีครับ ผมคือ ${config.name || "Jimmy_bot"} ยินดีให้บริการครับ`;
  if (text.includes("ช่วย") || text.includes("help")) return "พิมพ์ /help เพื่อดูคำสั่ง หรือกดปุ่มเมนูด้านล่างได้เลยครับ";
  return `รับข้อความแล้วครับ: "${message}"`;
}

async function telegramApi(method: string, payload?: Record<string, any>) {
  if (!BOT_TOKEN) {
    throw new Error("Missing BOT_TOKEN env on Render");
  }

  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload || {})
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.ok === false) {
    throw new Error(data.description || `Telegram API ${method} failed with HTTP ${response.status}`);
  }
  return data;
}

async function sendMessage(chatId: number | string, text: string, options: Record<string, any> = {}) {
  return telegramApi("sendMessage", {
    chat_id: chatId,
    text,
    disable_web_page_preview: true,
    ...options
  });
}

async function sendPhotoOrText(chatId: number | string, text: string, imageUrl?: string, options: Record<string, any> = {}) {
  const isHttpImage = typeof imageUrl === "string" && /^https?:\/\//i.test(imageUrl);
  if (!isHttpImage) {
    return sendMessage(chatId, text, options);
  }
  return telegramApi("sendPhoto", {
    chat_id: chatId,
    photo: imageUrl,
    caption: text,
    ...options
  });
}

function findReplyForText(text: string, config: BotConfig) {
  const cleanText = text.trim();
  const lowerText = cleanText.toLowerCase();

  const keyboardMatch = [
    ...(config.botSettings.keyboards || []).map((item) => ({ text: item.text, reply: item.response })),
    ...((config.botButtons?.replyKeyboard || []).map((item) => ({ text: item.text, reply: item.reply })))
  ].find((item) => item.text.toLowerCase() === lowerText);

  if (keyboardMatch) return { text: keyboardMatch.reply, imageUrl: undefined };

  if (cleanText.startsWith("/")) {
    const commandName = normalizeCommand(cleanText.split(/\s+/)[0]);
    const botCommand = (config.botCommands || []).find((cmd) => normalizeCommand(cmd.command) === commandName);
    if (botCommand) return { text: botCommand.reply, imageUrl: undefined };

    const customCommand = (config.groupSettings.customCommands || []).find((cmd) => normalizeCommand(cmd.command) === commandName);
    if (customCommand) return { text: customCommand.reply, imageUrl: undefined };

    if (commandName === "help") {
      const commands = ["/start", "/help", ...(config.groupSettings.customCommands || []).map((cmd) => `/${normalizeCommand(cmd.command)}`)];
      return { text: `คำสั่งที่ใช้ได้:\n${Array.from(new Set(commands)).join("\n")}`, imageUrl: undefined };
    }
  }

  const autoReply = (config.botSettings.autoReplies || []).find((item) => {
    const keyword = safeString(item.keyword).toLowerCase().trim();
    return keyword && lowerText.includes(keyword);
  });

  if (autoReply) return { text: autoReply.reply, imageUrl: autoReply.imageUrl };

  if (config.botSettings.enableAiAssistant) return { text: mockChat(cleanText, config), imageUrl: undefined };
  return { text: "ยังไม่มีคำตอบสำหรับข้อความนี้ครับ ลองตั้งค่า Keyword Reply หรือเปิด AI Assistant ในหน้า GUI ได้เลย", imageUrl: undefined };
}

async function handleTelegramMessage(message: any) {
  const config = activeBotConfig;
  const chatId = message?.chat?.id;
  const chatType = message?.chat?.type || "private";
  const text = safeString(message?.text);
  if (!chatId) return;

  if (Array.isArray(message?.new_chat_members) && config.groupSettings.welcomeNewMember) {
    for (const member of message.new_chat_members) {
      const name = [member.first_name, member.last_name].filter(Boolean).join(" ") || "สมาชิกใหม่";
      await sendMessage(chatId, config.groupSettings.welcomeMessage.replace("{name}", name));
    }
    return;
  }

  if (!text) return;

  if (chatType === "private" && config.privacySettings.allowDirectMessages === false) {
    await sendMessage(chatId, "🔒 บอทนี้ปิดการคุยส่วนตัวไว้ครับ");
    return;
  }

  const isGroup = chatType === "group" || chatType === "supergroup";
  const isCommand = text.trim().startsWith("/");

  if (isGroup && config.privacySettings.groupPrivacyMode && !isCommand) {
    return;
  }

  if (isGroup) {
    let violation = "";
    if (config.groupSettings.antiSpam.blockLinks && /(https?:\/\/|t\.me\/|www\.)/i.test(text)) {
      violation = "ห้ามโพสต์ลิงก์ภายนอกกลุ่มแชต";
    }
    const swearWords = ["ควย", "เย็ด", "เหี้ย", "สัส", "หน้าหี", "มึง", "กู"];
    if (!violation && config.groupSettings.antiSpam.blockSwearWords && swearWords.some((word) => text.includes(word))) {
      violation = "กรุณาใช้คำสุภาพในกลุ่มแชต";
    }

    if (violation) {
      const userId = message?.from?.id;
      const warningKey = `${chatId}:${userId}`;
      const nextWarning = (groupWarnings.get(warningKey) || 0) + 1;
      groupWarnings.set(warningKey, nextWarning);

      if (config.adminPermissions.canDeleteMessages) {
        telegramApi("deleteMessage", { chat_id: chatId, message_id: message.message_id }).catch((err) => {
          console.error("deleteMessage failed:", err.message);
        });
      }

      if (nextWarning >= config.groupSettings.antiSpam.warnLimit && config.adminPermissions.canBanUsers && userId) {
        await sendMessage(chatId, `⚠️ สมาชิกละเมิดกฎครบ ${nextWarning}/${config.groupSettings.antiSpam.warnLimit} ครั้ง ระบบจะนำออกจากกลุ่มครับ`);
        await telegramApi("banChatMember", { chat_id: chatId, user_id: userId }).catch((err) => {
          console.error("banChatMember failed:", err.message);
        });
        groupWarnings.set(warningKey, 0);
      } else {
        await sendMessage(chatId, `⚠️ ${violation}\nเตือนแล้ว ${nextWarning}/${config.groupSettings.antiSpam.warnLimit} ครั้งครับ`);
      }
      return;
    }
  }

  if (text.trim() === "/start") {
    await sendMessage(chatId, config.botSettings.welcomeMessage, { reply_markup: makeReplyKeyboard(config) });
    const inlineKeyboard = makeInlineKeyboard(config);
    if (inlineKeyboard) {
      await sendMessage(chatId, "เมนูเพิ่มเติม:", { reply_markup: inlineKeyboard });
    }
    return;
  }

  const reply = findReplyForText(text, config);
  await sendPhotoOrText(chatId, reply.text, reply.imageUrl, { reply_markup: makeReplyKeyboard(config) });
}

async function handleTelegramCallback(callbackQuery: any) {
  const chatId = callbackQuery?.message?.chat?.id;
  const data = safeString(callbackQuery?.data);
  const callbackId = callbackQuery?.id;
  if (!chatId) return;

  if (callbackId) {
    telegramApi("answerCallbackQuery", { callback_query_id: callbackId }).catch(() => {});
  }

  if (data.startsWith("reply:")) {
    const index = Number(data.replace("reply:", ""));
    const button = activeBotConfig.botButtons?.inlineButtons?.[index];
    if (button?.reply) {
      await sendMessage(chatId, button.reply, { reply_markup: makeReplyKeyboard(activeBotConfig) });
    }
  }
}

function generateMockSuggest(prompt: string): BotConfig {
  const base = normalizeConfig(DEFAULT_BOT_CONFIG);
  const lower = prompt.toLowerCase();
  if (lower.includes("กลุ่ม") || lower.includes("แอดมิน")) {
    return { ...base, name: "🛡️ Jimmy Bot ผู้ดูแลกลุ่ม", platform: "group" };
  }
  if (lower.includes("ขาย") || lower.includes("ร้าน") || lower.includes("สินค้า")) {
    return { ...base, name: "🛍️ Jimmy Bot ร้านค้า", platform: "all" };
  }
  return { ...base, name: "🤖 Jimmy Bot AI Assistant", platform: "all" };
}

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "bot_jimmy",
    mode: BOT_TOKEN ? "telegram-ready" : "missing-bot-token",
    port: PORT,
    webhookPath: "/telegram/webhook",
    hasBotToken: Boolean(BOT_TOKEN),
    hasWebhookSecret: Boolean(TELEGRAM_WEBHOOK_SECRET)
  });
});

app.get("/api/bot-config", (_req, res) => {
  res.json({ ok: true, config: activeBotConfig });
});

app.post("/api/bot-config", (req, res) => {
  activeBotConfig = normalizeConfig(req.body?.config || req.body);
  res.json({ ok: true, message: "บันทึก config สำหรับ Telegram webhook แล้ว", config: activeBotConfig });
});

app.post("/api/ai/suggest", (req, res) => {
  const prompt = safeString(req.body?.prompt);
  if (!prompt) return res.status(400).json({ error: "โปรดระบุรายละเอียดของบอทที่คุณต้องการสร้าง" });
  res.json(generateMockSuggest(prompt));
});

app.post("/api/ai/generate-caption", (req, res) => {
  const campaignName = safeString(req.body?.campaignName, "แคมเปญ Jimmy_bot");
  const rewardPoints = Number(req.body?.rewardPoints || 10);
  const inviteLink = safeString(req.body?.inviteLink, "https://t.me/jimmy_bot");
  res.json({
    caption: `🔥 ${campaignName}\n\nชวนเพื่อนมาใช้งาน Jimmy_bot รับคะแนนสะสม +${rewardPoints} แต้มต่อคน พร้อมปลดล็อกของรางวัลและฟีเจอร์พิเศษ\n\nสมัคร/เข้าร่วมได้ที่: ${inviteLink}\n\n#JimmyBot #TelegramBot #บอทอัจฉริยะ`
  });
});

app.post("/api/ai/analyze-group-chat", (req, res) => {
  const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
  res.json({
    summary: `วิเคราะห์ข้อความทั้งหมด ${messages.length} รายการ: ภาพรวมเป็นการใช้งานจำลองเพื่อดูแนวโน้มบทสนทนาและ keyword สำคัญ`,
    sentiment: { positive: 70, neutral: 20, negative: 10, label: "เชิงบวก" },
    rating: 4.3,
    topics: [{ topic: "การใช้งานบอทและเมนู", count: Math.max(messages.length, 1), sentiment: "positive" }],
    actionItems: ["ทดสอบ /start ใน Telegram จริง", "ตั้ง webhook ให้เรียบร้อย", "เพิ่มบอทเป็นแอดมินกลุ่มถ้าจะใช้ระบบลบสแปม"]
  });
});

app.post("/api/ai/translate", (req, res) => {
  const text = safeString(req.body?.text);
  if (!text) return res.status(400).json({ error: "โปรดระบุข้อความที่ต้องการแปล" });
  const hasEnglish = /[a-zA-Z]/.test(text);
  res.json({
    detectedLanguage: hasEnglish ? "ภาษาอังกฤษ (English)" : "ภาษาไทย (Thai)",
    needsTranslation: hasEnglish,
    translatedText: hasEnglish ? "สวัสดีครับ ยินดีต้อนรับสู่ระบบบอทของเรา" : ""
  });
});

app.post("/api/ai/chat", (req, res) => {
  const message = safeString(req.body?.message);
  if (!message) return res.status(400).json({ error: "กรุณาส่งข้อความ" });
  if (req.body?.config) {
    activeBotConfig = normalizeConfig(req.body.config);
  }
  const reply = findReplyForText(message, activeBotConfig);
  res.json({ reply: reply.text });
});

app.post("/api/ai/generate-avatar", (_req, res) => {
  res.json({ imageUrl: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=300&h=300&q=80" });
});

app.post("/api/webhook-health", async (req, res) => {
  const webhookUrl = safeString(req.body?.webhookUrl);
  const apiAuthToken = safeString(req.body?.apiAuthToken);
  if (!webhookUrl) return res.status(400).json({ error: "โปรดระบุ Webhook URL ที่ต้องการทดสอบ" });

  try {
    new URL(webhookUrl);
  } catch {
    return res.json({ ok: false, status: 0, statusText: "Invalid URL", latencyMs: 0, error: "รูปแบบ URL ไม่ถูกต้อง", suggestion: "URL ต้องขึ้นต้นด้วย https://" });
  }

  const headers: Record<string, string> = { "Content-Type": "application/json", "User-Agent": "TelegramBotWebhookProbe/1.0" };
  if (apiAuthToken) {
    headers.Authorization = `Bearer ${apiAuthToken}`;
    headers["X-Api-Key"] = apiAuthToken;
  }

  const startedAt = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ update_id: 12345678, message: { message_id: 999, chat: { id: 7777777, type: "private" }, date: Math.floor(Date.now() / 1000), text: "/start" } }),
      signal: controller.signal
    });
    clearTimeout(timeout);
    res.json({ ok: response.ok, status: response.status, statusText: response.statusText, latencyMs: Date.now() - startedAt, error: response.ok ? null : `HTTP ${response.status}`, suggestion: response.ok ? "Webhook ตอบรับได้แล้ว" : "ตรวจสอบ path และ log ฝั่ง server" });
  } catch (err: any) {
    clearTimeout(timeout);
    res.json({ ok: false, status: 0, statusText: err.name || "Network Error", latencyMs: Date.now() - startedAt, error: err.message || "เชื่อมต่อไม่สำเร็จ", suggestion: "ตรวจสอบว่า server online และ URL ถูกต้อง" });
  }
});

app.get("/api/telegram/status", async (_req, res) => {
  if (!BOT_TOKEN) {
    return res.json({ ok: false, hasBotToken: false, error: "ยังไม่ได้ตั้ง BOT_TOKEN ใน Render Environment" });
  }

  try {
    const [me, webhookInfo] = await Promise.all([
      telegramApi("getMe"),
      telegramApi("getWebhookInfo")
    ]);
    res.json({ ok: true, hasBotToken: true, bot: me.result, webhookInfo: webhookInfo.result });
  } catch (err: any) {
    res.status(500).json({ ok: false, hasBotToken: true, error: err.message });
  }
});

app.post("/api/telegram/set-webhook", async (req, res) => {
  if (!BOT_TOKEN) {
    return res.status(400).json({ ok: false, error: "ยังไม่ได้ตั้ง BOT_TOKEN ใน Render Environment" });
  }

  const baseUrl = safeString(req.body?.baseUrl, WEBHOOK_BASE_URL).replace(/\/$/, "");
  if (!baseUrl) {
    return res.status(400).json({ ok: false, error: "กรุณาตั้ง WEBHOOK_BASE_URL=https://bot-jimmy.onrender.com ใน Render หรือส่ง baseUrl มากับ request" });
  }

  const webhookUrl = `${baseUrl}/telegram/webhook`;
  try {
    const payload: Record<string, any> = {
      url: webhookUrl,
      allowed_updates: ["message", "callback_query"]
    };
    if (TELEGRAM_WEBHOOK_SECRET) payload.secret_token = TELEGRAM_WEBHOOK_SECRET;
    const result = await telegramApi("setWebhook", payload);
    res.json({ ok: true, webhookUrl, result });
  } catch (err: any) {
    res.status(500).json({ ok: false, webhookUrl, error: err.message });
  }
});

app.post("/telegram/webhook", async (req, res) => {
  if (TELEGRAM_WEBHOOK_SECRET) {
    const headerSecret = safeString(req.header("x-telegram-bot-api-secret-token"));
    if (headerSecret !== TELEGRAM_WEBHOOK_SECRET) {
      return res.status(403).json({ ok: false, error: "Invalid Telegram webhook secret" });
    }
  }

  res.status(200).json({ ok: true });

  try {
    const update = req.body;
    if (update?.message) await handleTelegramMessage(update.message);
    if (update?.callback_query) await handleTelegramCallback(update.callback_query);
  } catch (err: any) {
    console.error("Telegram webhook handler failed:", err.message || err);
  }
});

async function autoSetWebhookOnBoot() {
  if (!BOT_TOKEN || !WEBHOOK_BASE_URL) return;
  try {
    const payload: Record<string, any> = {
      url: `${WEBHOOK_BASE_URL}/telegram/webhook`,
      allowed_updates: ["message", "callback_query"]
    };
    if (TELEGRAM_WEBHOOK_SECRET) payload.secret_token = TELEGRAM_WEBHOOK_SECRET;
    await telegramApi("setWebhook", payload);
    console.log(`✅ Telegram webhook set to ${payload.url}`);
  } catch (err: any) {
    console.error("⚠️ Auto set Telegram webhook failed:", err.message || err);
  }
}

const startServer = async () => {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    autoSetWebhookOnBoot();
  });
};

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
