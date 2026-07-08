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
    inlineButtons: Array<{ text: string; url?: string; webAppUrl?: string; reply?: string }>;
    replyKeyboard: Array<{ text: string; reply: string }>;
  };
  botMenuButton?: { type: "commands" | "web_app" | "default"; text: string; url: string };
  inlineQuerySettings?: { enableInline: boolean; placeholder: string; results: Array<{ id: string; title: string; description: string; content: string }> };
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
    targetChannelId?: string;
    targetChannelUsername?: string;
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
    targetChannelId: "",
    targetChannelUsername: "",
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

let draftBotConfig: BotConfig = normalizeConfig(DEFAULT_BOT_CONFIG);
let activeBotConfig: BotConfig = normalizeConfig(DEFAULT_BOT_CONFIG);
let lastDraftSyncAt: string | null = null;
let lastPublishedAt: string | null = null;
let lastPublishedConfigName: string | null = null;
let hasPublishedConfig = false;
const groupWarnings = new Map<string, number>();

function safeString(value: any, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function normalizeCommand(command: string) {
  return safeString(command).replace(/^\//, "").trim().toLowerCase();
}

function normalizeChannelUsername(username: string) {
  const clean = safeString(username).trim().replace(/^@+/, "");
  return clean ? `@${clean}` : "";
}

function stripTokenFromConfig(config: BotConfig): BotConfig {
  return {
    ...config,
    token: "",
    externalApis: {
      ...(config.externalApis || {}),
      apiAuthToken: "",
      geminiApiKey: "",
      openaiApiKey: ""
    }
  };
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
    botCommands: Array.isArray(input?.botCommands) ? input.botCommands : base.botCommands,
    botButtons: {
      inlineButtons: Array.isArray(input?.botButtons?.inlineButtons) ? input.botButtons.inlineButtons : base.botButtons?.inlineButtons || [],
      replyKeyboard: Array.isArray(input?.botButtons?.replyKeyboard) ? input.botButtons.replyKeyboard : base.botButtons?.replyKeyboard || []
    },
    botMenuButton: {
      ...(base.botMenuButton || { type: "commands", text: "", url: "" }),
      ...((input && input.botMenuButton) || {})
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
      targetChannelId: safeString(input?.channelSettings?.targetChannelId, base.channelSettings.targetChannelId || ""),
      targetChannelUsername: safeString(input?.channelSettings?.targetChannelUsername, base.channelSettings.targetChannelUsername || ""),
      scheduledPosts: Array.isArray(input?.channelSettings?.scheduledPosts) ? input.channelSettings.scheduledPosts : base.channelSettings.scheduledPosts
    },
    adminPermissions: { ...base.adminPermissions, ...((input && input.adminPermissions) || {}) },
    privacySettings: { ...base.privacySettings, ...((input && input.privacySettings) || {}) },
    externalApis: { ...base.externalApis, ...((input && input.externalApis) || {}) }
  };
  return stripTokenFromConfig(next);
}

function buildKeyboardModel(config: BotConfig) {
  const inlineButtons = config.botButtons?.inlineButtons || [];
  const migratedReplyButtons: Array<{
    text: string;
    reply: string;
    source: "botButtons.inlineButtons.migratedReply";
  }> = [];
  const inlineKeyboardButtons: Array<
    | { text: string; type: "url"; url: string; telegramButton: { text: string; url: string } }
    | { text: string; type: "web_app"; webAppUrl: string; telegramButton: { text: string; web_app: { url: string } } }
  > = [];
  const warnings: Array<{
    type: "migrated_reply_inline_button";
    text: string;
    from: "Inline Button";
    to: "Reply Keyboard";
    reason: "Inline button without URL/WebApp was migrated to avoid Telegram UX confusion";
  }> = [];

  inlineButtons.forEach((button, index) => {
    const text = safeString(button.text).trim();
    const url = safeString(button.url).trim();
    const webAppUrl = safeString((button as any).webAppUrl || (button as any).web_app?.url).trim();
    const reply = safeString(button.reply).trim();

    if (!text) return;

    if (webAppUrl) {
      inlineKeyboardButtons.push({
        text,
        type: "web_app",
        webAppUrl,
        telegramButton: { text, web_app: { url: webAppUrl } }
      });
      return;
    }

    if (url) {
      inlineKeyboardButtons.push({
        text,
        type: "url",
        url,
        telegramButton: { text, url }
      });
      return;
    }

    if (reply) {
      migratedReplyButtons.push({
        text,
        reply,
        source: "botButtons.inlineButtons.migratedReply"
      });
      warnings.push({
        type: "migrated_reply_inline_button",
        text,
        from: "Inline Button",
        to: "Reply Keyboard",
        reason: "Inline button without URL/WebApp was migrated to avoid Telegram UX confusion"
      });
      return;
    }

    console.warn("Skipped inline button without URL/WebApp/reply", { index, text });
  });

  return {
    inlineKeyboardButtons,
    migratedReplyButtons,
    warnings
  };
}

function buildReplyKeyboard(config: BotConfig, model = buildKeyboardModel(config)) {
  const fromLegacy = (config.botSettings.keyboards || []).map((item) => ({
    text: safeString(item.text),
    reply: safeString(item.response),
    source: "botSettings.keyboards" as const
  }));
  const fromReplyKeyboard = (config.botButtons?.replyKeyboard || []).map((item) => ({
    text: safeString(item.text),
    reply: safeString(item.reply),
    source: "botButtons.replyKeyboard" as const
  }));

  const dedupe = new Set<string>();
  const buttons = [...fromLegacy, ...fromReplyKeyboard, ...model.migratedReplyButtons]
    .filter((item) => item.text)
    .filter((item) => {
      const key = item.text.toLowerCase();
      if (dedupe.has(key)) {
        console.warn("Duplicate reply keyboard text skipped (kept first)", { text: item.text, source: item.source });
        return false;
      }
      dedupe.add(key);
      return true;
    });

  if (!buttons.length) {
    return { buttons: [], replyMarkup: undefined, warnings: model.warnings };
  }

  return {
    buttons,
    replyMarkup: {
      keyboard: buttons.map((item) => [{ text: item.text }]),
      resize_keyboard: true,
      one_time_keyboard: false
    },
    warnings: model.warnings
  };
}

function buildInlineKeyboard(config: BotConfig, model = buildKeyboardModel(config)) {
  const buttons = model.inlineKeyboardButtons;

  if (!buttons.length) {
    return { buttons: [], replyMarkup: undefined, warnings: model.warnings };
  }

  return {
    buttons,
    replyMarkup: {
      inline_keyboard: buttons.map((button) => [
        button.telegramButton
      ])
    },
    warnings: model.warnings
  };
}

function buildCommands(config: BotConfig) {
  const rawCommands = Array.isArray(config.botCommands) ? config.botCommands : [];
  const mapped = rawCommands
    .map((cmd) => {
      const command = normalizeCommand(cmd.command);
      const description = safeString(cmd.description).trim();
      if (!/^[a-z0-9_]{1,32}$/.test(command) || !description) return null;
      return {
        command,
        description: description.slice(0, 256),
        reply: safeString(cmd.reply)
      };
    })
    .filter(Boolean) as Array<{ command: string; description: string; reply: string }>;

  return mapped.slice(0, 100);
}

function buildMenuButton(config: BotConfig) {
  const menu = config.botMenuButton;
  if (!menu) return { type: "commands" as const };

  if (menu.type === "default") return { type: "default" as const };
  if (menu.type === "commands") return { type: "commands" as const };

  const text = safeString(menu.text).trim();
  const url = safeString(menu.url).trim();
  if (!text || !url) return { type: "commands" as const };
  return {
    type: "web_app" as const,
    text,
    web_app: { url }
  };
}

function buildChannelFeatures(config: BotConfig) {
  const targetChannelId = safeString(config.channelSettings?.targetChannelId).trim();
  const targetChannelUsername = normalizeChannelUsername(config.channelSettings?.targetChannelUsername || "");
  const hasTarget = Boolean(targetChannelId || targetChannelUsername);
  return {
    targetChannelId,
    targetChannelUsername,
    scheduledPostsCount: config.channelSettings?.scheduledPosts?.length || 0,
    autoSignature: config.channelSettings?.autoSignature || false,
    status: hasTarget ? "connected" : "not_connected",
    reason: hasTarget ? "" : "ยังไม่ได้ตั้ง target channel"
  };
}

function buildLiveMap(config: BotConfig) {
  const keyboardModel = buildKeyboardModel(config);
  const commandEntries = buildCommands(config);
  const replyKeyboard = buildReplyKeyboard(config, keyboardModel);
  const inlineKeyboard = buildInlineKeyboard(config, keyboardModel);
  const channelFeatures = buildChannelFeatures(config);

  return {
    botName: safeString(config.name),
    commands: commandEntries.map((cmd) => ({
      command: `/${cmd.command}`,
      description: cmd.description
    })),
    replyKeyboardButtons: replyKeyboard.buttons.map((btn) => ({
      text: btn.text,
      source: btn.source
    })),
    inlineButtons: inlineKeyboard.buttons.map((btn) => ({
      text: btn.text,
      type: btn.type,
      url: (btn as any).url || undefined,
      webAppUrl: (btn as any).webAppUrl || undefined
    })),
    warnings: keyboardModel.warnings,
    menuButton: buildMenuButton(config),
    groupFeatures: {
      welcomeNewMember: config.groupSettings.welcomeNewMember,
      antiSpam: config.groupSettings.antiSpam,
      customCommands: (config.groupSettings.customCommands || []).map((cmd) => ({
        command: `/${normalizeCommand(cmd.command)}`,
        reply: safeString(cmd.reply)
      }))
    },
    channelFeatures
  };
}

// --- Feature Parity ---
type FeatureStatus = "live" | "draft_only" | "simulator_only" | "needs_permission" | "needs_target" | "unsupported" | "not_configured";
type FeatureCategory = "profile" | "commands" | "reply_keyboard" | "inline_buttons" | "menu_button" | "private_chat" | "group" | "channel" | "inline_query" | "ai" | "simulator";

interface FeatureItem {
  key: string;
  label: string;
  category: FeatureCategory;
  configured: boolean;
  liveSupported: boolean;
  liveStatus: FeatureStatus;
  reason: string;
  requiredAction?: string;
}

interface PreflightResult {
  canPublish: boolean;
  blockers: Array<{ key: string; message: string }>;
  warnings: Array<{ key: string; message: string }>;
}

function buildFeatureMatrix(config: BotConfig): FeatureItem[] {
  const isPublished = lastPublishedAt !== null;
  const keyboardModel = buildKeyboardModel(config);
  const replyKb = buildReplyKeyboard(config, keyboardModel);
  const inlineKb = buildInlineKeyboard(config, keyboardModel);
  const commands = buildCommands(config);
  const hasChannelTarget = Boolean(
    safeString(config.channelSettings?.targetChannelId).trim() ||
    safeString(config.channelSettings?.targetChannelUsername).trim()
  );
  const hasLiveAiKey = Boolean(
    safeString(config.externalApis?.geminiApiKey).trim() ||
    safeString(config.externalApis?.openaiApiKey).trim()
  );
  const autoReplies = config.botSettings.autoReplies || [];
  const hasBase64Image = autoReplies.some((r) => /^data:/i.test(safeString(r.imageUrl)));
  const hasHttpsImage = autoReplies.some((r) => /^https?:\/\//i.test(safeString(r.imageUrl)));
  const mediaLibrary = config.mediaLibrary || [];
  const hasBase64Media = mediaLibrary.some((m) => /^data:/i.test(safeString(m.url)));

  const liveIfPublished = (configured: boolean): FeatureStatus => {
    if (!configured) return "not_configured";
    return isPublished ? "live" : "draft_only";
  };

  return [
    { key: "bot_name", label: "ชื่อบอท (setMyName)", category: "profile",
      configured: Boolean(config.name), liveSupported: true,
      liveStatus: liveIfPublished(Boolean(config.name)),
      reason: config.name ? (isPublished ? "Publish แล้ว ผ่าน setMyName" : "ตั้งค่าแล้ว รอ publish") : "ยังไม่ได้ตั้งชื่อบอท",
      requiredAction: !config.name ? "ตั้งชื่อบอทในหน้า ข้อมูลพื้นฐาน" : undefined },
    { key: "bot_description", label: "คำอธิบายบอท (setMyDescription)", category: "profile",
      configured: Boolean(safeString(config.botSettings.welcomeMessage || config.botSettings.aiPrompt).trim()),
      liveSupported: true,
      liveStatus: liveIfPublished(Boolean(safeString(config.botSettings.welcomeMessage || config.botSettings.aiPrompt).trim())),
      reason: isPublished ? "Publish แล้ว ผ่าน setMyDescription (512 chars)" : "จะ publish จาก welcomeMessage/aiPrompt" },
    { key: "slash_commands", label: "Slash Commands (setMyCommands)", category: "commands",
      configured: commands.length > 0, liveSupported: true,
      liveStatus: liveIfPublished(commands.length > 0),
      reason: commands.length > 0 ? `${commands.length} คำสั่ง${isPublished ? " (live)" : " (ยังไม่ publish)"}` : "ยังไม่มีคำสั่ง",
      requiredAction: commands.length === 0 ? "เพิ่มคำสั่งใน 4 ฟีเจอร์สุดเด็ด > Slash Commands" : undefined },
    { key: "reply_keyboard", label: "ปุ่มล่างแชต (ReplyKeyboardMarkup)", category: "reply_keyboard",
      configured: replyKb.buttons.length > 0, liveSupported: true,
      liveStatus: liveIfPublished(replyKb.buttons.length > 0),
      reason: replyKb.buttons.length > 0 ? `${replyKb.buttons.length} ปุ่ม${isPublished ? " (live)" : " (ยังไม่ publish)"}` : "ยังไม่มีปุ่มล่างแชต" },
    { key: "inline_buttons", label: "ปุ่ม URL/WebApp (InlineKeyboardMarkup)", category: "inline_buttons",
      configured: inlineKb.buttons.length > 0, liveSupported: true,
      liveStatus: liveIfPublished(inlineKb.buttons.length > 0),
      reason: inlineKb.buttons.length > 0 ? `${inlineKb.buttons.length} ปุ่ม URL/WebApp${isPublished ? " (live)" : " (ยังไม่ publish)"}` : "ไม่มีปุ่ม URL/WebApp" },
    { key: "inline_migrated", label: "ปุ่ม reply-only (ย้ายไป Reply Keyboard)", category: "inline_buttons",
      configured: keyboardModel.migratedReplyButtons.length > 0, liveSupported: true,
      liveStatus: keyboardModel.migratedReplyButtons.length > 0 ? liveIfPublished(true) : "not_configured",
      reason: keyboardModel.migratedReplyButtons.length > 0 ? `${keyboardModel.migratedReplyButtons.length} ปุ่มถูกย้ายจาก Inline ไป Reply Keyboard อัตโนมัติ` : "ไม่มีปุ่มที่ถูกย้าย" },
    { key: "menu_button", label: "Bot Menu Button (setChatMenuButton)", category: "menu_button",
      configured: Boolean(config.botMenuButton), liveSupported: true,
      liveStatus: liveIfPublished(Boolean(config.botMenuButton)),
      reason: config.botMenuButton ? `type: ${config.botMenuButton.type}${isPublished ? " (live)" : " (ยังไม่ publish)"}` : "ใช้ค่า default" },
    { key: "welcome_message", label: "Welcome Message (/start)", category: "private_chat",
      configured: Boolean(safeString(config.botSettings.welcomeMessage).trim()), liveSupported: true,
      liveStatus: liveIfPublished(Boolean(safeString(config.botSettings.welcomeMessage).trim())),
      reason: "ส่งผ่าน webhook ทันทีที่รับ /start",
      requiredAction: !config.botSettings.welcomeMessage ? "ตั้ง Welcome Message ในหน้า แชตบอทส่วนตัว" : undefined },
    { key: "auto_replies", label: "Keyword Auto Replies", category: "private_chat",
      configured: autoReplies.length > 0, liveSupported: true,
      liveStatus: liveIfPublished(autoReplies.length > 0),
      reason: autoReplies.length > 0 ? `${autoReplies.length} keyword${isPublished ? " (live via webhook)" : " (ยังไม่ publish)"}` : "ยังไม่มี keyword replies" },
    { key: "auto_reply_image", label: "รูปภาพใน Auto Reply", category: "private_chat",
      configured: hasHttpsImage || hasBase64Image, liveSupported: hasHttpsImage,
      liveStatus: hasBase64Image && !hasHttpsImage ? "simulator_only" : hasHttpsImage ? liveIfPublished(true) : "not_configured",
      reason: hasBase64Image ? "รูป base64/data URL ใช้ได้เฉพาะ Simulator Telegram ต้องการ public https URL" : hasHttpsImage ? "รูป https URL ส่งผ่าน sendPhoto ได้จริง" : "ยังไม่มีรูปภาพแนบ",
      requiredAction: hasBase64Image ? "เปลี่ยน imageUrl เป็น public https URL" : undefined },
    { key: "group_welcome", label: "ต้อนรับสมาชิกใหม่ในกลุ่ม", category: "group",
      configured: config.groupSettings.welcomeNewMember, liveSupported: true,
      liveStatus: config.groupSettings.welcomeNewMember ? "needs_permission" : "not_configured",
      reason: "ต้องให้บอทเป็น Admin ในกลุ่มจึงจะรับ new_chat_members event ได้",
      requiredAction: config.groupSettings.welcomeNewMember ? "เพิ่มบอทเป็น Admin ในกลุ่ม Telegram" : undefined },
    { key: "group_antispam_delete", label: "Anti-spam ลบข้อความ", category: "group",
      configured: config.groupSettings.antiSpam.blockLinks || config.groupSettings.antiSpam.blockSwearWords, liveSupported: true,
      liveStatus: (config.groupSettings.antiSpam.blockLinks || config.groupSettings.antiSpam.blockSwearWords) ? (config.adminPermissions.canDeleteMessages ? liveIfPublished(true) : "needs_permission") : "not_configured",
      reason: config.adminPermissions.canDeleteMessages ? "canDeleteMessages เปิดอยู่" : "ต้องมีสิทธิ์ Delete Messages ในกลุ่ม",
      requiredAction: !config.adminPermissions.canDeleteMessages ? "เปิด canDeleteMessages ในหน้า ระบบผู้ดูแลกลุ่ม" : undefined },
    { key: "group_antispam_ban", label: "Anti-spam แบนสมาชิก", category: "group",
      configured: config.groupSettings.antiSpam.warnLimit > 0, liveSupported: true,
      liveStatus: config.groupSettings.antiSpam.warnLimit > 0 ? (config.adminPermissions.canBanUsers ? liveIfPublished(true) : "needs_permission") : "not_configured",
      reason: config.adminPermissions.canBanUsers ? `warnLimit: ${config.groupSettings.antiSpam.warnLimit}` : "ต้องมีสิทธิ์ Ban Users ในกลุ่ม",
      requiredAction: !config.adminPermissions.canBanUsers ? "เปิด canBanUsers ในหน้า ระบบผู้ดูแลกลุ่ม" : undefined },
    { key: "group_rules", label: "คำสั่ง /rules ในกลุ่ม", category: "group",
      configured: Boolean(config.groupSettings.rulesAnnouncement), liveSupported: true,
      liveStatus: "needs_permission",
      reason: "ใช้งานได้เมื่อบอทอยู่ในกลุ่มและรับ message events ได้",
      requiredAction: "เพิ่มบอทในกลุ่ม Telegram และตั้งค่า /rules" },
    { key: "channel_scheduled_posts", label: "Scheduled Posts แชนแนล", category: "channel",
      configured: (config.channelSettings.scheduledPosts || []).length > 0, liveSupported: true,
      liveStatus: !hasChannelTarget ? "needs_target" : liveIfPublished((config.channelSettings.scheduledPosts || []).length > 0),
      reason: hasChannelTarget ? `Target: ${safeString(config.channelSettings.targetChannelId || config.channelSettings.targetChannelUsername)}` : "ยังไม่ได้ตั้ง target channel",
      requiredAction: !hasChannelTarget ? "ตั้ง targetChannelId ในหน้า แชนแนลข่าวสาร" : undefined },
    { key: "channel_test_send", label: "ทดสอบส่งโพสต์แชนแนล", category: "channel",
      configured: hasChannelTarget, liveSupported: true,
      liveStatus: hasChannelTarget ? "live" : "needs_target",
      reason: hasChannelTarget ? "POST /api/telegram/send-channel-test พร้อมใช้งาน" : "ต้องตั้ง target channel ก่อน",
      requiredAction: !hasChannelTarget ? "ตั้ง targetChannelId ในหน้า แชนแนลข่าวสาร" : undefined },
    { key: "inline_query", label: "Inline Query (@bot search)", category: "inline_query",
      configured: Boolean(config.inlineQuerySettings?.enableInline), liveSupported: false,
      liveStatus: "unsupported",
      reason: "Inline Query ต้องมีการ implement answerInlineQuery ใน backend จริง ปัจจุบัน backend ยังไม่รองรับ",
      requiredAction: "ต้องเพิ่ม endpoint answerInlineQuery ใน server.ts และ enable inline mode ผ่าน @BotFather" },
    { key: "ai_assistant", label: "AI Assistant (live)", category: "ai",
      configured: config.botSettings.enableAiAssistant, liveSupported: hasLiveAiKey,
      liveStatus: config.botSettings.enableAiAssistant ? (hasLiveAiKey ? liveIfPublished(true) : "simulator_only") : "not_configured",
      reason: config.botSettings.enableAiAssistant ? (hasLiveAiKey ? "มี API key สำหรับ AI จริง" : "ใช้ mockChat() เท่านั้น ต้องมี Gemini/OpenAI API key") : "AI assistant ปิดอยู่",
      requiredAction: !hasLiveAiKey && config.botSettings.enableAiAssistant ? "ตั้ง Gemini หรือ OpenAI API key ในหน้า ตั้งค่าขั้นสูง" : undefined },
    { key: "media_library", label: "คลังภาพ (Media Library)", category: "simulator",
      configured: mediaLibrary.length > 0, liveSupported: !hasBase64Media,
      liveStatus: !mediaLibrary.length ? "not_configured" : hasBase64Media ? "simulator_only" : liveIfPublished(true),
      reason: hasBase64Media ? "มีรูป base64: ใช้ได้เฉพาะ Simulator Telegram ต้องการ public https URL" : mediaLibrary.length > 0 ? "รูปใน media library ต้องเป็น public https URL" : "ไม่มีรูปในคลังภาพ",
      requiredAction: hasBase64Media ? "อัปโหลดรูปไปยัง hosting ภายนอกและใช้ URL แทน" : undefined },
    { key: "marketing_referral", label: "ระบบแนะนำเพื่อน & คะแนน", category: "simulator",
      configured: Boolean(config.marketingSettings), liveSupported: false,
      liveStatus: "simulator_only",
      reason: "ฟีเจอร์นี้ทำงานเฉพาะใน Frontend Simulator ยังไม่มี database/user tracking จริง",
      requiredAction: "ต้องเพิ่ม database backend เพื่อให้ referral system ทำงานจริง" },
    { key: "config_export_import", label: "Export/Import Config JSON", category: "simulator",
      configured: true, liveSupported: false,
      liveStatus: "simulator_only",
      reason: "ทำงานเฉพาะ Frontend เป็น localStorage operation ไม่ใช่ Telegram feature" }
  ];
}

function preflightCheck(config: BotConfig): PreflightResult {
  const blockers: Array<{ key: string; message: string }> = [];
  const warnings: Array<{ key: string; message: string }> = [];

  if (!BOT_TOKEN) {
    blockers.push({ key: "no_bot_token", message: "ยังไม่ได้ตั้ง BOT_TOKEN ใน Render Environment" });
  }

  const invalidCmds = (config.botCommands || []).filter((c) => {
    const cmd = normalizeCommand(c.command);
    return cmd && !/^[a-z0-9_]{1,32}$/.test(cmd);
  });
  if (invalidCmds.length > 0) {
    warnings.push({ key: "invalid_commands", message: `${invalidCmds.length} คำสั่งไม่ valid (ต้องเป็น a-z, 0-9, _ ความยาวไม่เกิน 32)` });
  }

  const keyboardModel = buildKeyboardModel(config);
  if (keyboardModel.migratedReplyButtons.length > 0) {
    warnings.push({ key: "inline_migrated", message: `${keyboardModel.migratedReplyButtons.length} ปุ่ม inline reply-only จะถูกย้ายไป Reply Keyboard อัตโนมัติ` });
  }

  const hasBase64AutoReply = (config.botSettings.autoReplies || []).some((r) => /^data:/i.test(safeString(r.imageUrl)));
  if (hasBase64AutoReply) {
    warnings.push({ key: "base64_image", message: "Auto Reply มีรูปภาพ base64 ที่ Telegram ส่งไม่ได้ ต้องใช้ public https URL" });
  }

  const hasChannelTarget = Boolean(
    safeString(config.channelSettings?.targetChannelId).trim() ||
    safeString(config.channelSettings?.targetChannelUsername).trim()
  );
  if ((config.channelSettings?.scheduledPosts || []).length > 0 && !hasChannelTarget) {
    warnings.push({ key: "channel_no_target", message: "มี Scheduled Posts แต่ยังไม่ได้ตั้ง Target Channel" });
  }

  if (config.groupSettings.welcomeNewMember || config.groupSettings.antiSpam.blockLinks || config.groupSettings.antiSpam.blockSwearWords) {
    warnings.push({ key: "group_needs_admin", message: "Group features ต้องการบอทเป็น Admin ในกลุ่ม Telegram ถึงจะทำงานได้" });
  }

  if (config.inlineQuerySettings?.enableInline) {
    warnings.push({ key: "inline_query_unsupported", message: "Inline Query เปิดอยู่ แต่ backend ยังไม่ implement answerInlineQuery" });
  }

  if (config.botSettings.enableAiAssistant) {
    const hasLiveAiKey = Boolean(
      safeString(config.externalApis?.geminiApiKey).trim() ||
      safeString(config.externalApis?.openaiApiKey).trim()
    );
    if (!hasLiveAiKey) {
      warnings.push({ key: "ai_no_key", message: "AI Assistant เปิดอยู่ แต่ไม่มี Gemini/OpenAI API key จะใช้ mock reply เท่านั้น" });
    }
  }

  return { canPublish: blockers.length === 0, blockers, warnings };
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
    if (typeof imageUrl === "string" && /^data:/i.test(imageUrl)) {
      console.info("Skipped sendPhoto because Telegram requires public image URL (https) instead of data URL");
    }
    return sendMessage(chatId, text, options);
  }
  return telegramApi("sendPhoto", {
    chat_id: chatId,
    photo: imageUrl,
    caption: text,
    ...options
  });
}

async function telegramApiSafe(method: string, payload?: Record<string, any>) {
  try {
    const data = await telegramApi(method, payload);
    return { ok: true as const, result: data.result ?? data };
  } catch (err: any) {
    return { ok: false as const, error: err.message || `Telegram API ${method} failed` };
  }
}

function findReplyKeyboardMatch(text: string, config: BotConfig) {
  const lookup = text.trim().toLowerCase();
  if (!lookup) return null;
  const keyboard = buildReplyKeyboard(config).buttons;
  return keyboard.find((item) => item.text.toLowerCase() === lookup) || null;
}

function findAutoReply(text: string, config: BotConfig) {
  const lookup = text.toLowerCase();
  return (config.botSettings.autoReplies || []).find((item) => {
    const keyword = safeString(item.keyword).toLowerCase().trim();
    return keyword && lookup.includes(keyword);
  }) || null;
}

function findBotCommand(commandName: string, config: BotConfig) {
  const commands = Array.isArray(config.botCommands) ? config.botCommands : [];
  return commands.find((cmd) => normalizeCommand(cmd.command) === commandName) || null;
}

function findGroupCommand(commandName: string, config: BotConfig) {
  const commands = Array.isArray(config.groupSettings.customCommands) ? config.groupSettings.customCommands : [];
  return commands.find((cmd) => normalizeCommand(cmd.command) === commandName) || null;
}

function resolveChannelTarget(config: BotConfig) {
  const targetChannelId = safeString(config.channelSettings?.targetChannelId).trim();
  const targetChannelUsername = normalizeChannelUsername(config.channelSettings?.targetChannelUsername || "");
  if (targetChannelId) return targetChannelId;
  if (targetChannelUsername) return targetChannelUsername;
  return "";
}

function buildChannelPostText(config: BotConfig, postContent: string) {
  const content = safeString(postContent).trim();
  if (config.channelSettings.autoSignature && safeString(config.channelSettings.autoSignatureText).trim()) {
    return `${content}\n\n${safeString(config.channelSettings.autoSignatureText).trim()}`;
  }
  return content;
}

async function handleTelegramMessage(message: any) {
  const config = activeBotConfig;
  const chatId = message?.chat?.id;
  const chatType = message?.chat?.type || "private";
  const text = safeString(message?.text);
  if (!chatId) return;

  if (!hasPublishedConfig) {
    await sendMessage(chatId, "ยังไม่ได้เผยแพร่ config ไป Telegram จริง กรุณากดเผยแพร่ในหน้าเว็บก่อนครับ");
    return;
  }

  if ((chatType === "group" || chatType === "supergroup") && Array.isArray(message?.new_chat_members) && config.groupSettings.welcomeNewMember) {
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

  const replyKeyboard = buildReplyKeyboard(config);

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

  if (isCommand) {
    const commandName = normalizeCommand(text.trim().split(/\s+/)[0]);

    if (commandName === "start") {
      await sendMessage(chatId, config.botSettings.welcomeMessage, { reply_markup: replyKeyboard.replyMarkup });
      const inlineKeyboard = buildInlineKeyboard(config);
      if (inlineKeyboard.replyMarkup) {
        await sendMessage(chatId, "เมนูใต้ข้อความ:", { reply_markup: inlineKeyboard.replyMarkup });
      }
      return;
    }

    const botCommand = findBotCommand(commandName, config);
    if (botCommand) {
      await sendMessage(chatId, safeString(botCommand.reply), { reply_markup: replyKeyboard.replyMarkup });
      return;
    }

    if (isGroup) {
      if (commandName === "rules") {
        const rulesCommand = findGroupCommand("rules", config);
        const rulesReply = safeString(rulesCommand?.reply || config.groupSettings.rulesAnnouncement || "ยังไม่ได้ตั้งค่ากฎกลุ่ม");
        await sendMessage(chatId, rulesReply);
        return;
      }

      const groupCommand = findGroupCommand(commandName, config);
      if (groupCommand) {
        await sendMessage(chatId, safeString(groupCommand.reply));
        return;
      }
    }

    await sendMessage(chatId, "ยังไม่มีคำสั่งนี้ใน Live Config ครับ กรุณา publish จากหน้าเว็บอีกครั้ง");
    return;
  }

  const keyboardMatch = findReplyKeyboardMatch(text, config);
  if (keyboardMatch) {
    await sendMessage(chatId, keyboardMatch.reply || "รับคำสั่งจากปุ่มแล้วครับ", { reply_markup: replyKeyboard.replyMarkup });
    return;
  }

  const autoReply = findAutoReply(text, config);
  if (autoReply) {
    await sendPhotoOrText(chatId, safeString(autoReply.reply), autoReply.imageUrl, { reply_markup: replyKeyboard.replyMarkup });
    return;
  }

  if (config.botSettings.enableAiAssistant) {
    await sendMessage(chatId, mockChat(text.trim(), config), { reply_markup: replyKeyboard.replyMarkup });
    return;
  }

  await sendMessage(chatId, "ยังไม่มีคำตอบสำหรับข้อความนี้ครับ ลองตั้งค่า Keyword Reply หรือเปิด AI Assistant ในหน้า GUI ได้เลย", {
    reply_markup: replyKeyboard.replyMarkup
  });
}

async function handleTelegramCallback(callbackQuery: any) {
  const chatId = callbackQuery?.message?.chat?.id;
  const data = safeString(callbackQuery?.data);
  const callbackId = callbackQuery?.id;
  if (!chatId) return;

  if (data.startsWith("live_inline:")) {
    const index = Number(data.replace("live_inline:", ""));
    const button = activeBotConfig.botButtons?.inlineButtons?.[index];
    console.warn("Legacy callback inline button used", { index, text: button?.text || "" });
    if (button?.reply) {
      await sendMessage(chatId, safeString(button.reply), { reply_markup: buildReplyKeyboard(activeBotConfig).replyMarkup });
    }
  }

  if (callbackId) {
    const answered = await telegramApiSafe("answerCallbackQuery", { callback_query_id: callbackId });
    if (!answered.ok) {
      console.error("answerCallbackQuery failed:", answered.error);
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
  res.json({
    ok: true,
    config: stripTokenFromConfig(draftBotConfig),
    draftConfig: stripTokenFromConfig(draftBotConfig),
    publishedConfig: stripTokenFromConfig(activeBotConfig),
    lastDraftSyncAt,
    lastPublishedAt,
    lastPublishedConfigName
  });
});

app.post("/api/bot-config", (req, res) => {
  draftBotConfig = normalizeConfig(req.body?.config || req.body);
  lastDraftSyncAt = new Date().toISOString();
  res.json({
    ok: true,
    message: "บันทึก draft config สำหรับ preview แล้ว",
    config: stripTokenFromConfig(draftBotConfig),
    lastDraftSyncAt,
    lastPublishedAt,
    lastPublishedConfigName
  });
});

app.post("/api/telegram/publish-config", async (req, res) => {
  if (!BOT_TOKEN) {
    return res.status(400).json({ ok: false, error: "ยังไม่ได้ตั้ง BOT_TOKEN ใน Render Environment" });
  }

  const sourceConfig = req.body?.config ? req.body.config : draftBotConfig;
  const publishedConfig = normalizeConfig(sourceConfig);
  activeBotConfig = publishedConfig;
  hasPublishedConfig = true;

  const publishedAt = new Date().toISOString();
  lastPublishedAt = publishedAt;
  lastPublishedConfigName = safeString(publishedConfig.name) || "บอทไม่มีชื่อ";

  const commandPayload = buildCommands(publishedConfig).map((cmd) => ({
    command: cmd.command,
    description: cmd.description
  }));
  const menuButtonPayload = buildMenuButton(publishedConfig);
  const descriptionSource = safeString(publishedConfig.botSettings.welcomeMessage || publishedConfig.botSettings.aiPrompt).trim().slice(0, 512);

  const skipped = (reason: string) => ({ ok: true, skipped: true, reason });
  const toStepResult = (step: Awaited<ReturnType<typeof telegramApiSafe>>) =>
    step.ok ? { ok: true, result: step.result } : { ok: false, error: step.error };

  const setMyName = safeString(publishedConfig.name).trim()
    ? toStepResult(await telegramApiSafe("setMyName", { name: safeString(publishedConfig.name).trim() }))
    : skipped("ไม่มีชื่อบอทสำหรับเผยแพร่");
  const setMyDescription = descriptionSource
    ? toStepResult(await telegramApiSafe("setMyDescription", { description: descriptionSource }))
    : skipped("ไม่มีข้อความ description สำหรับเผยแพร่");
  const setMyCommands = commandPayload.length
    ? toStepResult(await telegramApiSafe("setMyCommands", { commands: commandPayload }))
    : skipped("ไม่มีคำสั่งใน botCommands");
  const setChatMenuButton = toStepResult(await telegramApiSafe("setChatMenuButton", { menu_button: menuButtonPayload }));
  const webhookInfo = toStepResult(await telegramApiSafe("getWebhookInfo"));

  const hasError = [setMyName, setMyDescription, setMyCommands, setChatMenuButton, webhookInfo].some((step) => step.ok === false);

  return res.status(hasError ? 502 : 200).json({
    ok: !hasError,
    publishedAt,
    publishedConfigName: lastPublishedConfigName,
    telegram: {
      setMyName,
      setMyDescription,
      setMyCommands,
      setChatMenuButton,
      webhookInfo
    },
    liveMap: buildLiveMap(publishedConfig),
    lastDraftSyncAt,
    lastPublishedAt,
    lastPublishedConfigName
  });
});

app.get("/api/telegram/live-config", async (_req, res) => {
  const liveMap = buildLiveMap(activeBotConfig);
  const basePayload = {
    ok: true,
    draftConfig: stripTokenFromConfig(draftBotConfig),
    publishedConfig: stripTokenFromConfig(activeBotConfig),
    activeWebhookConfigSource: hasPublishedConfig ? "published" : "not_published",
    activeConfig: stripTokenFromConfig(activeBotConfig),
    liveMap: {
      ...liveMap,
      welcomeMessage: safeString(activeBotConfig.botSettings.welcomeMessage),
      lastPublishedAt,
      hasPublishedConfig
    }
  };

  if (!BOT_TOKEN) {
    return res.json({
      ...basePayload,
      telegramStatus: {
        hasBotToken: false,
        bot: null,
        webhookInfo: null
      }
    });
  }

  const bot = await telegramApiSafe("getMe");
  const webhookInfo = await telegramApiSafe("getWebhookInfo");

  return res.json({
    ...basePayload,
    telegramStatus: {
      hasBotToken: true,
      bot: bot.ok ? bot.result : { error: bot.error },
      webhookInfo: webhookInfo.ok ? webhookInfo.result : { error: webhookInfo.error }
    }
  });
});

app.post("/api/telegram/send-channel-test", async (_req, res) => {
  if (!BOT_TOKEN) {
    return res.status(400).json({ ok: false, error: "ยังไม่ได้ตั้ง BOT_TOKEN ใน Render Environment" });
  }

  const targetChannel = resolveChannelTarget(activeBotConfig);
  if (!targetChannel) {
    return res.status(400).json({ ok: false, error: "ยังไม่ได้ตั้ง target channel" });
  }

  const firstPost = activeBotConfig.channelSettings.scheduledPosts?.[0];
  if (!firstPost) {
    return res.status(400).json({ ok: false, error: "ยังไม่มี scheduled post สำหรับทดสอบ" });
  }

  try {
    const messageText = buildChannelPostText(activeBotConfig, firstPost.content);
    const sendResult = await sendPhotoOrText(targetChannel, messageText, firstPost.imageUrl);
    return res.json({
      ok: true,
      targetChannel,
      postId: firstPost.id,
      result: sendResult.result ?? sendResult
    });
  } catch (err: any) {
    return res.status(500).json({
      ok: false,
      targetChannel,
      error: err.message || "ส่ง channel test ไม่สำเร็จ"
    });
  }
});

app.get("/api/telegram/feature-matrix", (_req, res) => {
  const matrix = buildFeatureMatrix(activeBotConfig);
  const summary = {
    total: matrix.length,
    live: matrix.filter((f) => f.liveStatus === "live").length,
    draft_only: matrix.filter((f) => f.liveStatus === "draft_only").length,
    simulator_only: matrix.filter((f) => f.liveStatus === "simulator_only").length,
    needs_permission: matrix.filter((f) => f.liveStatus === "needs_permission").length,
    needs_target: matrix.filter((f) => f.liveStatus === "needs_target").length,
    unsupported: matrix.filter((f) => f.liveStatus === "unsupported").length,
    not_configured: matrix.filter((f) => f.liveStatus === "not_configured").length
  };
  return res.json({ ok: true, hasPublishedConfig, lastPublishedAt, summary, features: matrix });
});

app.get("/api/telegram/parity-report", async (_req, res) => {
  const matrix = buildFeatureMatrix(activeBotConfig);
  if (!BOT_TOKEN) {
    return res.json({
      ok: true, hasPublishedConfig, lastPublishedAt,
      telegramLive: null,
      parityIssues: [{ key: "no_bot_token", severity: "blocker", message: "ยังไม่ได้ตั้ง BOT_TOKEN — ไม่สามารถเปรียบเทียบกับ Telegram จริงได้" }],
      features: matrix
    });
  }
  const [bot, webhookInfo, myCommands, menuButton] = await Promise.all([
    telegramApiSafe("getMe"),
    telegramApiSafe("getWebhookInfo"),
    telegramApiSafe("getMyCommands"),
    telegramApiSafe("getChatMenuButton")
  ]);
  const parityIssues: Array<{ key: string; severity: string; message: string }> = [];
  if (!webhookInfo.ok || !(webhookInfo.result as any)?.url) {
    parityIssues.push({ key: "no_webhook", severity: "blocker", message: "Webhook ยังไม่ได้ตั้งค่าใน Telegram — บอทจะไม่รับข้อความ" });
  }
  if (!hasPublishedConfig) {
    parityIssues.push({ key: "not_published", severity: "warning", message: "ยังไม่เคยกด Publish — webhook handler ใช้ default config" });
  }
  return res.json({
    ok: true, hasPublishedConfig, lastPublishedAt,
    telegramLive: {
      bot: bot.ok ? bot.result : { error: bot.error },
      webhookInfo: webhookInfo.ok ? webhookInfo.result : { error: webhookInfo.error },
      myCommands: myCommands.ok ? myCommands.result : { error: myCommands.error },
      menuButton: menuButton.ok ? menuButton.result : { error: menuButton.error }
    },
    parityIssues,
    features: matrix
  });
});

app.post("/api/telegram/preflight-publish", (req, res) => {
  const sourceConfig = req.body?.config ? req.body.config : draftBotConfig;
  const config = normalizeConfig(sourceConfig);
  const result = preflightCheck(config);
  return res.json({ ok: true, ...result, lastDraftSyncAt, lastPublishedAt });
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
  const config = req.body?.config ? normalizeConfig(req.body.config) : activeBotConfig;
  const trimmedMessage = message.trim();

  if (trimmedMessage.startsWith("/")) {
    const commandName = normalizeCommand(trimmedMessage.split(/\s+/)[0]);
    const command = findBotCommand(commandName, config);
    if (command) return res.json({ reply: safeString(command.reply) });
    return res.json({ reply: "ยังไม่มีคำสั่งนี้ใน Live Config ครับ กรุณา publish จากหน้าเว็บอีกครั้ง" });
  }

  const keyboardMatch = findReplyKeyboardMatch(trimmedMessage, config);
  if (keyboardMatch) return res.json({ reply: safeString(keyboardMatch.reply) });

  const keywordMatch = findAutoReply(trimmedMessage, config);
  if (keywordMatch) return res.json({ reply: safeString(keywordMatch.reply) });

  if (config.botSettings.enableAiAssistant) {
    return res.json({ reply: mockChat(trimmedMessage, config) });
  }

  return res.json({ reply: "ยังไม่มีคำตอบสำหรับข้อความนี้ครับ ลองตั้งค่า Keyword Reply หรือเปิด AI Assistant ในหน้า GUI ได้เลย" });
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
