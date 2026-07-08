import { useState } from "react";
import { Bot, Sparkles, Terminal, FileCode, CheckCircle2, BookOpen, Settings, Plus, Trash2, Copy, Layers, Wand2, Heart, ChevronDown, ChevronUp, Check } from "lucide-react";
import { BotConfig } from "./types";
import AiCopilot from "./components/AiCopilot";
import ConfigForm from "./components/ConfigForm";
import TelegramSimulator from "./components/TelegramSimulator";
import DeployGuide from "./components/DeployGuide";
import { botTemplates } from "./presets";

const defaultBotConfig: BotConfig = {
  name: "บอทต้อนรับ & ดูแลกลุ่มอัจฉริยะ",
  token: "",
  platform: "all",
  avatarUrl: "https://picsum.photos/seed/bot/150/150", // default placeholder
  botCommands: [
    { command: "start", description: "เริ่มต้นใช้งานบอทและรับข้อความต้อนรับ", reply: "สวัสดีครับ ยินดีต้อนรับเข้าสู่บริการบอทอัจฉริยะ! พิมพ์เมนูคีย์บอร์ดหรือถาม AI ได้เลยครับ 🤖✨" },
    { command: "help", description: "ดูคู่มือการใช้งานและคำสั่งทั้งหมด", reply: "🤖 คู่มือช่วยเหลือสำหรับการใช้งานบอท:\n- คลิกเมนูแผงด้านล่างเพื่อดูสินค้า/บริการ\n- พิมพ์คุยกับ AI ได้โดยตรง\n- ใช้คำสั่งพิเศษในกลุ่ม เช่น /rules\n- พิมพ์ @บอท ตามด้วยคำค้นเพื่อค้นหาด่วนแบบ Inline!" },
    { command: "promo", description: "รับโค้ดคูปองส่วนลดพิเศษล่าสุด", reply: "🎁 โค้ดส่วนลดของคุณคือ: WELCOME100 (รับส่วนลด 100 บาทเมื่อช้อปครบ 500 บาท!)" }
  ],
  botButtons: {
    inlineButtons: [
      { text: "🌐 เยี่ยมชมเว็บไซต์หลัก", url: "https://ai.studio/build" },
      { text: "📞 สอบถามโปรโมชั่นพิเศษ", reply: "ราคาพิเศษสำหรับวันนี้ ลดกระหน่ำสูงสุด 20% สนใจสามารถสั่งซื้อกับแอดมินได้เลยครับ!" },
      { text: "⭐ แนะนำกลุ่มแชตนี้", reply: "ขอบคุณที่สนับสนุนเรา! หากชื่นชอบ สามารถแชร์กลุ่มนี้ให้เพื่อนๆ เข้ามาร่วมพูดคุยกันได้เลยนะครับ" }
    ],
    replyKeyboard: [
      { text: "📦 ดูบริการและสินค้าของเรา", reply: "ขณะนี้เรามีบริการจัดทำบอท Telegram, พัฒนาเว็บแอปพลิเคชัน และเทรนนิ่งระบบ AI แบบครบวงจรครับ!" },
      { text: "🕒 เวลาทำการของร้าน", reply: "ร้านค้าและเจ้าหน้าที่แอดมินพร้อมให้บริการทุกวัน ตั้งแต่เวลา 09:00 น. ถึง 20:00 น. นอกเวลาทำการสามารถพิมพ์ถาม AI ได้เลยครับ!" }
    ]
  },
  botMenuButton: {
    type: "commands",
    text: "🌐 เปิดร้านค้าออนไลน์",
    url: "https://ai.studio/build"
  },
  inlineQuerySettings: {
    enableInline: true,
    placeholder: "ค้นหาข้อมูลด่วน...",
    results: [
      { id: "inline-1", title: "🎁 คูปองส่วนลด 50%", description: "โค้ดลดราคาจัดส่งฟรีและลดเพิ่ม 50 บาท", content: "🎉 แจกคูปองส่วนลดด่วน! เพียงพิมพ์โค้ด FAST50 รับส่วนลดค่าจัดส่งฟรีทันที" },
      { id: "inline-2", title: "📍 พิกัดร้านและแผนที่", description: "ที่อยู่สำนักงานใหญ่ สาขากรุงเทพฯ", content: "📍 แผนที่สำนักงานใหญ่: ตั้งอยู่ที่สยามพารากอน ชั้น 4 กรุงเทพฯ เปิดบริการทุกวัน 10:00 - 22:00 น." },
      { id: "inline-3", title: "👤 สมัครสมาชิกใหม่", description: "ขั้นตอนการสมัครสมาชิกเพื่อรับคะแนนสะสม", content: "👤 วิธีสมัครสมาชิก: ส่งชื่อ-เบอร์โทรหาแอดมินเพื่อลงทะเบียนฟรี สะสมแต้มแลกของรางวัลมากมาย!" }
    ]
  },
  botSettings: {
    welcomeMessage: "สวัสดีครับ! ยินดีต้อนรับเข้าสู่ระบบบอทบริการอัจฉริยะ 🤖✨\n\nกรุณาเลือกเมนูที่คุณต้องการสืบค้นด้านล่างเพื่อเริ่มต้นการใช้งานได้ทันทีครับ:",
    enableAiAssistant: true,
    aiPrompt: "คุณคือบอทบริการลูกค้าอัจฉริยะชื่อ 'มั่งคั่ง' คอยพูดคุยและตอบคำถามอย่างเป็นกันเองและสุภาพ ข้อมูลร้านค้า: ร้านเปิดทำการ 9:00 - 18:00 น. มีโปรโมชั่นคูปองจัดส่งฟรีเมื่อช้อปครบ 350 บาทขึ้นไป!",
    keyboards: [
      { text: "📦 ดูสินค้าทั้งหมด", response: "ขณะนี้เรามีสินค้าคอลเลกชันใหม่ล่าสุด ได้แก่ เสื้อยืดดีไซน์มินิมอล ราคา 290.- และกระเป๋าสะพายผ้าแคนวาส ราคา 390.- ครับ!" },
      { text: "💳 วิธีการชำระเงิน", response: "สามารถโอนเงินผ่านบัญชีธนาคารออมทรัพย์ กสิกรไทย\nเลขบัญชี: 123-4-56789-0\nชื่อบัญชี: บจก. เทเลแกรมบอทครีเอเตอร์\n(เมื่อโอนเสร็จรบกวนส่งสลิปแจ้งทางแอดมินด้วยครับ)" },
      { text: "📞 ติดต่อเจ้าหน้าที่", response: "หากคุณมีคำถามเร่งด่วน สามารถโทรติดต่อฝ่ายบริการลูกค้าสัมพันธ์ได้ที่เบอร์ 02-123-4567 ในเวลาทำการครับ" }
    ],
    autoReplies: [
      { keyword: "ราคา", reply: "สินค้าของร้านเริ่มต้นเพียง 290 บาทเท่านั้นครับ!" },
      { keyword: "โปรโมชั่น", reply: "พิเศษสุดวันนี้! ซื้อสินค้าครบ 500 บาท รับส่วนลดเพิ่มทันที 5%" },
      { keyword: "ที่อยู่", reply: "สำนักงานใหญ่ของเราตั้งอยู่เลขที่ 123 อาคารสยามสแควร์ กรุงเทพมหานคร" }
    ]
  },
  groupSettings: {
    welcomeNewMember: true,
    welcomeMessage: "🎉 ยินดีต้อนรับคุณ {name} เข้าสู่กลุ่มแชตอย่างเป็นทางการ!\nกรุณาตรวจสอบกฎระเบียบของกลุ่มพิมพ์คำสั่ง /rules เพื่อความเรียบร้อยร่วมกันนะครับ",
    antiSpam: {
      blockLinks: true,
      blockSwearWords: true,
      warnLimit: 3
    },
    rulesAnnouncement: "📢 ประกาศระเบียบปฏิบัติในกลุ่มแชตประจำชั่วโมง:\n1. ห้ามเผยแพร่ลิงก์สแปมโฆษณาใดๆ โดยเด็ดขาด\n2. กรุณาใช้คำสุภาพเป็นมิตรกับผู้อื่น\n3. มีการบันทึกคะแนนตักเตือน หากผิดครบ 3 ครั้ง ระบบจะคัดออกทันที",
    rulesInterval: 1,
    customCommands: [
      { command: "/rules", reply: "📢 กฎระเบียบสำคัญประจำกลุ่มแชต:\n- ห้ามแชร์ลิงก์ภายนอก\n- กรุณาใช้ถ้อยคำสุภาพ\n(หากทำผิดกฎครบ 3 ครั้งจะถูกแบนและเตะออกทันทีครับ)" },
      { command: "/help", reply: "🤖 เมนูคำสั่งลัดช่วยเหลือของบอท:\n/rules - ตรวจสอบกฎระเบียบของกลุ่ม\n/help - แสดงคำชี้แจงความช่วยเหลือนี้" }
    ],
    autoTranslation: {
      enable: false,
      targetLanguage: "ภาษาไทย"
    }
  },
  channelSettings: {
    autoSignature: true,
    autoSignatureText: "📢 ช่องประชาสัมพันธ์อย่างเป็นทางการ | ติดต่อโฆษณาที่ @AdminSupport",
    enableFormatting: "None",
    scheduledPosts: [
      { id: "post-1", time: "09:00", content: "☀️ อรุณสวัสดิ์ยามเช้า! อัปเดตยอดสั่งซื้อรอบเช้าพร้อมจัดส่งสินค้าให้ลูกค้าเรียบร้อยแล้ว เตรียมรอรับเลขแทร็กได้บ่ายนี้ครับ" },
      { id: "post-2", time: "18:00", content: "📢 ประกาศ: เปิดตัวสินค้าคอลเลกชันพิเศษจำนวนจำกัดช่วงค่ำนี้ ห้ามพลาดกดกระดิ่งติดตามแชนแนลไว้เลย!" }
    ]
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
    webhookUrl: "https://api.yourdomain.com/telegram-webhook",
    googleSheetsUrl: "https://docs.google.com/spreadsheets/d/1xxxx/edit",
    customApiUrl: "https://api.yourdomain.com/products/active",
    apiAuthToken: "tlg_secret_token_abc123xyz",
    sendLeadsToApi: true
  },
  mediaLibrary: [
    {
      id: "media-1",
      name: "แบนเนอร์เปิดตัวสินค้าใหม่",
      url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80",
      type: "image/jpeg"
    },
    {
      id: "media-2",
      name: "ภาพโปรโมชั่นส่วนลดพิเศษ",
      url: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=600&q=80",
      type: "image/jpeg"
    }
  ]
};

export default function App() {
  const [bots, setBots] = useState<BotConfig[]>(() => {
    try {
      const saved = localStorage.getItem("telegram_bots_list");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error("Failed to load bots list from localStorage:", e);
    }
    return [defaultBotConfig];
  });
  const [activeBotIndex, setActiveBotIndex] = useState<number>(0);
  const [rightTab, setRightTab] = useState<'simulator' | 'deploy'>('simulator');
  const [mobileTab, setMobileTab] = useState<'config' | 'preview'>('config');
  const [showTemplates, setShowTemplates] = useState<boolean>(true);
  const [presetMessage, setPresetMessage] = useState<string | null>(null);

  const activeBot = bots[activeBotIndex] || bots[0] || defaultBotConfig;

  const saveBotsToLocalStorage = (newBots: BotConfig[]) => {
    setBots(newBots);
    localStorage.setItem("telegram_bots_list", JSON.stringify(newBots));
  };

  const handleUpdateActiveBot = (updatedBot: BotConfig) => {
    const nextBots = [...bots];
    const targetIndex = activeBotIndex < nextBots.length ? activeBotIndex : 0;
    nextBots[targetIndex] = updatedBot;
    saveBotsToLocalStorage(nextBots);
  };

  const handleAddNewBot = () => {
    if (bots.length >= 10) return;
    const newBotNum = bots.length + 1;
    const newBot: BotConfig = {
      ...defaultBotConfig,
      name: `บอทตัวที่ ${newBotNum} - ใหม่`,
      avatarUrl: `https://picsum.photos/seed/bot_${newBotNum}_${Math.floor(Math.random() * 1000)}/150/150`
    };
    const nextBots = [...bots, newBot];
    saveBotsToLocalStorage(nextBots);
    setActiveBotIndex(nextBots.length - 1);
  };

  const handleCloneActiveBot = () => {
    if (bots.length >= 10) return;
    const clonedBot: BotConfig = {
      ...activeBot,
      name: `${activeBot.name} (คัดลอก)`,
    };
    const nextBots = [...bots, clonedBot];
    saveBotsToLocalStorage(nextBots);
    setActiveBotIndex(nextBots.length - 1);
  };

  const handleDeleteActiveBot = () => {
    if (bots.length <= 1) return;
    const nextBots = bots.filter((_, idx) => idx !== activeBotIndex);
    saveBotsToLocalStorage(nextBots);
    setActiveBotIndex(Math.max(0, activeBotIndex - 1));
  };

  const handleSuggest = (newConfig: BotConfig) => {
    // If the suggest was generated without a token, preserve the user's existing token
    handleUpdateActiveBot({
      ...newConfig,
      token: activeBot.token || newConfig.token || ""
    });
    // Jump user back to the config page or preview
    setRightTab('simulator');
    setMobileTab('preview'); // Auto focus preview if AI generated a config suggestion
  };

  const handleLoadTemplate = (templateConfig: BotConfig, templateName: string) => {
    const nextConfig = {
      ...templateConfig,
      token: activeBot.token || ""
    };
    handleUpdateActiveBot(nextConfig);
    setPresetMessage(`✨ โหลดเทมเพลต "${templateName}" สำหรับบอทปัจจุบันเรียบร้อยแล้ว!`);
    setTimeout(() => setPresetMessage(null), 5000);
  };

  const handleImportTemplateAsNew = (templateConfig: BotConfig, templateName: string) => {
    if (bots.length >= 10) {
      setPresetMessage("⚠️ ไม่สามารถเพิ่มบอทใหม่ได้ เนื่องจากคุณมีบอทเต็มจำนวน (สูงสุด 10 ตัว) แล้ว");
      setTimeout(() => setPresetMessage(null), 5000);
      return;
    }
    const nextBots = [...bots, { ...templateConfig, token: "" }];
    saveBotsToLocalStorage(nextBots);
    setActiveBotIndex(nextBots.length - 1);
    setPresetMessage(`🎉 นำเข้าเทมเพลต "${templateName}" เป็นบอทใหม่ใน Workspace เรียบร้อยแล้ว!`);
    setTimeout(() => setPresetMessage(null), 5000);
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-slate-100 font-sans flex flex-col antialiased">
      {/* Header Banner */}
      <header className="bg-[#111114] border-b border-white/5 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2.5 rounded-2xl text-white shadow-md shadow-indigo-500/20">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-100 tracking-tight flex items-center gap-2">
                Telegram Bot Builder & AI Configurator
              </h1>
              <p className="text-[11px] text-gray-400 font-medium">เครื่องมือสร้างและตั้งค่าบอท Telegram สำหรับกลุ่ม แชนแนล และแชตส่วนตัวแบบไม่ต้องเขียนโค้ด</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-gray-400 font-semibold bg-white/5 border border-white/10 px-3 py-1.5 rounded-full">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>พร้อมใช้งานโดยไม่ต้องเขียนโปรแกรม</span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 py-6 flex-1 w-full flex flex-col gap-6">
        {/* Top: AI Copilot Section */}
        <AiCopilot onSuggest={handleSuggest} />

        {/* Multi-Bot Workspace Dashboard */}
        <div className="bg-[#111114] border border-white/5 rounded-2xl p-4 sm:p-5 shadow-xl shadow-black/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4 mb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="bg-indigo-500/10 text-indigo-400 p-1.5 rounded-lg border border-indigo-500/10">
                  <Layers className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-extrabold text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  คลังเก็บและสลับบอทจำลอง (Multi-Bot Workspace)
                </h2>
              </div>
              <p className="text-xs text-gray-400">
                คุณสามารถเพิ่มบอทจำลองที่มีบุคลิกและการตั้งค่าต่างกันได้สูงสุด 10 ตัวเพื่อทดลองแชตแบบคู่ขนานกันได้
              </p>
            </div>
            
            <div className="flex items-center gap-2.5 self-start sm:self-center">
              <span className="text-xs font-bold text-gray-400 bg-white/5 px-2.5 py-1.5 rounded-xl border border-white/5">
                จำนวนบอทปัจจุบัน: <span className="text-indigo-400 font-extrabold">{bots.length}</span> / 10
              </span>
              
              <button
                onClick={handleAddNewBot}
                disabled={bots.length >= 10}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-800 disabled:text-gray-500 disabled:border-transparent text-white text-xs font-bold px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed shadow-md shadow-indigo-600/10 hover:shadow-indigo-600/20"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มบอทใหม่</span>
              </button>
            </div>
          </div>

          {/* List of Bots */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 overflow-x-auto pb-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            <div className="flex gap-2.5 overflow-x-auto py-1">
              {bots.map((bot, index) => {
                const isActive = index === activeBotIndex;
                return (
                  <button
                    key={index}
                    onClick={() => {
                      setActiveBotIndex(index);
                      setMobileTab('config'); // Switch focus to config when switching bots on mobile
                    }}
                    className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all border shrink-0 cursor-pointer ${
                      isActive
                        ? "bg-indigo-600/10 border-indigo-500 text-indigo-300 shadow-md shadow-indigo-500/5"
                        : "bg-[#16161A] border-white/5 text-gray-400 hover:text-slate-200 hover:border-white/10"
                    }`}
                  >
                    <img
                      src={bot.avatarUrl || "https://picsum.photos/seed/bot/150/150"}
                      alt={bot.name}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover shrink-0 border border-white/10"
                    />
                    <span className="max-w-[130px] truncate">{bot.name || "บอทไม่มีชื่อ"}</span>
                  </button>
                );
              })}
            </div>

            {/* Actions for Active Bot */}
            <div className="flex items-center gap-1.5 border-l border-white/10 pl-3 sm:ml-auto shrink-0">
              <button
                onClick={handleCloneActiveBot}
                disabled={bots.length >= 10}
                title="คัดลอกบอทตัวนี้"
                className="p-2 bg-slate-800/80 hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-slate-800 text-slate-300 rounded-xl border border-white/5 transition-all cursor-pointer disabled:cursor-not-allowed flex items-center gap-1 text-xs font-semibold px-2.5"
              >
                <Copy className="w-4 h-4" />
                <span className="hidden sm:inline">คัดลอก</span>
              </button>
              
              <button
                onClick={handleDeleteActiveBot}
                disabled={bots.length <= 1}
                title="ลบบอทตัวนี้"
                className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 disabled:opacity-40 disabled:hover:bg-rose-500/10 rounded-xl border border-rose-500/10 transition-all cursor-pointer disabled:cursor-not-allowed flex items-center gap-1 text-xs font-semibold px-2.5"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">ลบ</span>
              </button>
            </div>
          </div>
        </div>

        {/* Preset Toast/Notification Banner */}
        {presetMessage && (
          <div className="bg-gradient-to-r from-indigo-950 to-[#111114] border border-indigo-500/30 rounded-2xl p-4 flex items-center justify-between shadow-xl shadow-indigo-950/20 animate-none">
            <div className="flex items-center gap-3">
              <div className="bg-indigo-500/20 p-2 rounded-lg border border-indigo-500/20 shrink-0">
                <Sparkles className="w-5 h-5 text-indigo-400" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-100">{presetMessage}</p>
                <p className="text-[10px] text-indigo-300/80 mt-0.5">ระบบได้ทำการอัปเดตข้อมูลและประสานงานจำลองการใช้งานบอทตัวนี้เรียบร้อยแล้ว</p>
              </div>
            </div>
            <button
              onClick={() => setPresetMessage(null)}
              className="text-gray-400 hover:text-white text-[10px] font-bold px-2.5 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg transition-all cursor-pointer shrink-0"
            >
              ตกลง
            </button>
          </div>
        )}

        {/* 4-5 Premium Templates Section */}
        <div className="bg-[#111114] border border-white/5 rounded-2xl overflow-hidden shadow-xl shadow-black/30">
          <button
            onClick={() => setShowTemplates(!showTemplates)}
            className="w-full flex items-center justify-between p-4 sm:p-5 hover:bg-white/[0.02] transition-all cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="bg-indigo-500/10 text-indigo-400 p-2 rounded-xl border border-indigo-500/10">
                <Wand2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  🎨 เทมเพลตบอทพรีเมียมสำเร็จรูป 5 สไตล์ (Exclusive Bot Templates)
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  เลือกใช้งานเทมเพลตที่ได้รับการปรับตั้งค่าคีย์บอร์ด ปุ่ม และมีเดียอย่างสวยงาม เพื่อใช้งานหรือศึกษาทันที
                </p>
              </div>
            </div>
            <div className="bg-white/5 p-1.5 rounded-lg border border-white/5 text-gray-400 hover:text-slate-200">
              {showTemplates ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {showTemplates && (
            <div className="p-4 sm:p-5 border-t border-white/5 bg-black/10 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {botTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="bg-[#16161A] border border-white/5 hover:border-white/10 rounded-2xl p-4.5 flex flex-col justify-between space-y-4 transition-all shadow-md shadow-black/10"
                  >
                    {/* Header */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-gradient-to-b ${tpl.color}`}>
                          {tpl.category}
                        </span>
                        <span className="text-xl">{tpl.icon}</span>
                      </div>

                      <div className="flex gap-3">
                        <img
                          src={tpl.config.avatarUrl}
                          alt={tpl.title}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl object-cover border border-white/10 shrink-0"
                        />
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-slate-200 truncate">{tpl.title}</h4>
                          <p className="text-[10px] text-gray-400 font-medium truncate mt-0.5">{tpl.subtitle}</p>
                        </div>
                      </div>

                      <p className="text-[11px] text-gray-400 leading-relaxed min-h-[50px]">
                        {tpl.description}
                      </p>
                    </div>

                    {/* Features Checklist */}
                    <div className="bg-black/30 p-2.5 rounded-xl border border-white/5 space-y-2">
                      <div className="flex items-center gap-1.5 text-[10px] text-gray-400 font-bold uppercase tracking-wider border-b border-white/5 pb-1 mb-1">
                        <Check className="w-3 h-3 text-emerald-400" /> ฟีเจอร์ที่รวมมาให้
                      </div>
                      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
                        <div className="text-slate-300 truncate">💬 คำสั่งลัด: <span className="text-indigo-400 font-semibold">{tpl.config.botCommands.length} ชุด</span></div>
                        <div className="text-slate-300 truncate">⌨️ แผงปุ่มกด: <span className="text-indigo-400 font-semibold">{(tpl.config.botButtons?.replyKeyboard?.length || 0) + (tpl.config.botButtons?.inlineButtons?.length || 0)} ปุ่ม</span></div>
                        <div className="text-slate-300 truncate">🤖 โต้ตอบออโต้: <span className="text-indigo-400 font-semibold">{tpl.config.botSettings.autoReplies.length} คำ</span></div>
                        <div className="text-slate-300 truncate">🖼️ คลังรูปภาพ: <span className="text-indigo-400 font-semibold">{(tpl.config.mediaLibrary || []).length} ภาพ</span></div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        onClick={() => handleLoadTemplate(tpl.config, tpl.title)}
                        className="bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 hover:text-indigo-300 border border-indigo-500/20 text-[10px] font-bold py-2 rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1"
                        title="โหลดทับข้อมูลบอทจำลองที่คุณกำลังเลือกทำอยู่ในตอนนี้"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>โหลดทับบอทนี้</span>
                      </button>

                      <button
                        onClick={() => handleImportTemplateAsNew(tpl.config, tpl.title)}
                        disabled={bots.length >= 10}
                        className="bg-slate-800 hover:bg-slate-700 disabled:bg-gray-900 disabled:text-gray-600 border border-white/5 text-slate-200 hover:text-white text-[10px] font-bold py-2 rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1"
                        title="สร้างบอทใหม่เพิ่มเข้ามาอีกหนึ่งตัวในคลังสลับบอทด้านบน"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>เพิ่มเป็นบอทใหม่</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Mobile Segment Tab Switcher (Visible only on mobile/tablet) */}
        <div className="lg:hidden flex bg-[#111114]/95 backdrop-blur-md p-1 rounded-xl border border-white/5 sticky top-[73px] z-30 shadow-lg shadow-black/40">
          <button
            onClick={() => setMobileTab('config')}
            className={`flex-1 py-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              mobileTab === 'config'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-gray-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            <Settings className="w-4 h-4" />
            ตั้งค่าบอท (Config GUI)
          </button>
          <button
            onClick={() => setMobileTab('preview')}
            className={`flex-1 py-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              mobileTab === 'preview'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-gray-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            พรีวิว & จำลอง (Simulator)
          </button>
        </div>

        {/* Bottom Split Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Input GUI Configuration (7 cols) */}
          <section className={`lg:col-span-7 h-full flex flex-col ${mobileTab === 'config' ? 'block' : 'hidden lg:block'}`}>
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="text-sm font-bold text-slate-300 flex items-center gap-1.5">
                ⚙️ จัดการการตั้งค่าผ่านเมนู GUI
              </h2>
              <span className="text-[11px] text-indigo-400 font-bold bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-md">
                บันทึกอัตโนมัติลงเครื่องจำลอง
              </span>
            </div>
            <ConfigForm config={activeBot} onChange={handleUpdateActiveBot} />
          </section>

          {/* Right Column: Live Simulator & Exporter (5 cols) */}
          <section className={`lg:col-span-5 flex flex-col ${mobileTab === 'preview' ? 'block' : 'hidden lg:flex'}`}>
            {/* Tab Controller on Simulator */}
            <div className="flex bg-[#111114] p-1.5 rounded-2xl gap-1 mb-4 border border-white/5">
              <button
                onClick={() => setRightTab('simulator')}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${rightTab === 'simulator' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5'}`}
              >
                <Sparkles className="w-4 h-4" />
                หน้าต่างบอทจำลองเสมือนจริง
              </button>
              <button
                onClick={() => setRightTab('deploy')}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${rightTab === 'deploy' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5'}`}
              >
                <Terminal className="w-4 h-4" />
                รับโค้ดและคู่มือเปิดใช้บอท
              </button>
            </div>

            {/* Render Tab Content */}
            {rightTab === 'simulator' ? (
              <TelegramSimulator config={activeBot} />
            ) : (
              <DeployGuide config={activeBot} />
            )}
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-[#111114] border-t border-white/5 py-6 mt-12 text-center text-xs text-gray-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 Telegram Bot Creator & AI Configurator. จัดการบอทง่ายโดยไม่ต้องเขียนโค้ดสักบรรทัด</p>
          <div className="flex gap-4">
            <span className="hover:text-gray-300">คู่มือการใช้งาน</span>
            <span>•</span>
            <span className="hover:text-gray-300">วิเคราะห์ข้อมูลกลุ่ม</span>
          </div>
        </div>
      </footer>
    </div>
  );

}
