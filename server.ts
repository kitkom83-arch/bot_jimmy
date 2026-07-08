import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json());

// Dynamic Keys Helper
function getKeys(req: any) {
  let geminiApiKey = req.body.geminiApiKey;
  let openaiApiKey = req.body.openaiApiKey;
  
  // For chat/translate, they might be nested inside config.externalApis
  if (req.body.config?.externalApis) {
    if (!geminiApiKey) geminiApiKey = req.body.config.externalApis.geminiApiKey;
    if (!openaiApiKey) openaiApiKey = req.body.config.externalApis.openaiApiKey;
  }
  
  if (typeof geminiApiKey === 'string') geminiApiKey = geminiApiKey.trim();
  if (typeof openaiApiKey === 'string') openaiApiKey = openaiApiKey.trim();
  
  return {
    geminiKey: geminiApiKey || process.env.GEMINI_API_KEY || null,
    openaiKey: openaiApiKey || null
  };
}

// Dynamic Gemini client creator
function getGeminiClient(key: string) {
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// OpenAI fetch helper
async function fetchOpenAI(apiKey: string, messages: any[], systemInstruction?: string) {
  const finalMessages = [];
  if (systemInstruction) {
    finalMessages.push({ role: "system", content: systemInstruction });
  }
  finalMessages.push(...messages);

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: finalMessages,
      temperature: 0.7,
      response_format: { type: "json_object" }
    })
  });

  if (!res.ok) {
    const errorText = await res.text().catch(() => "");
    throw new Error(`OpenAI API error: ${res.statusText} (${errorText})`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || "";
}

// Fallback Generators for Offline Mode
function generateMockSuggest(prompt: string) {
  const containsEcom = /ร้าน|ค้า|เสื้อ|ขาย|ช้อป|ซื้อ|สินค้า/gi.test(prompt);
  const containsGroup = /กลุ่ม|แอดมิน|ดูแล|ระเบียบ|สแปม|เตะ|แบน/gi.test(prompt);
  
  const botName = containsEcom ? "🛍️ น้องมั่งคั่ง บอทแม่ค้า AI" : (containsGroup ? "🛡️ ผู้พิทักษ์กลุ่มประชากร" : "📢 ช่องข่าวสารด่วนทันเหตุการณ์");
  
  return {
    name: botName,
    platform: containsEcom ? "all" : (containsGroup ? "group" : "channel"),
    avatarUrl: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&h=150&q=80",
    botCommands: [
      { command: "start", description: "เริ่มต้นใช้งานบอทจำลอง", reply: `สวัสดีครับ ยินดีต้อนรับสู่บอท ${botName}! ยินดีให้บริการช่วยเหลือและดูแลกลุ่มอย่างมืออาชีพครับ` },
      { command: "help", description: "ขอความช่วยเหลือ", reply: "คุณสามารถเลือกคลิกใช้ปุ่มเมนูด้านล่าง หรือทักสอบถามรายละเอียดที่ต้องการได้ทันทีครับ!" }
    ],
    botSettings: {
      welcomeMessage: `สวัสดีครับ! ยินดีต้อนรับสู่บริการบอท ${botName} ของเรา ยินดีให้บริการโต้ตอบอัตโนมัติ 24 ชั่วโมงครับ`,
      enableAiAssistant: true,
      aiPrompt: `คุณคือบอทแสนฉลาดชื่อ ${botName} คอยตอบคำถามและดูแลลูกค้าอย่างเป็นมิตร`,
      keyboards: [
        { text: "ℹ️ แนะนำตัวตนบอท", response: "ผมคือบอทจำลองที่กำลังวิ่งอยู่ในโหมด Offline จำลอง เพื่อให้ใช้งานได้แม้ไม่มีคีย์ API ครับ!" },
        { text: "📞 ติดต่อพนักงาน", response: "ระบบจำลองส่งข่าวเรียบร้อย! สามารถพิมพ์ข้อความรายละเอียดที่ต้องการทิ้งไว้ได้เลยครับ" }
      ],
      autoReplies: [
        { keyword: "ราคา", reply: "ระบบบอทพรีเมียมของเราเริ่มต้นเพียง 399 บาทต่อเดือน สำหรับแพ็กเกจมาตรฐาน!" },
        { keyword: "โปรโมชั่น", reply: "พิเศษ! สมัครบอทวันนี้ รับส่วนลดทันที 15% และสิทธิ์ทดลองใช้ออฟชั่นเสริมฟรี 30 วัน!" }
      ]
    },
    groupSettings: {
      welcomeNewMember: true,
      welcomeMessage: "🎉 ยินดีต้อนรับเพื่อนใหม่เข้าสู่กลุ่มของเรา! อย่าลืมทำความคุ้นเคยกับกฎระเบียบกลุ่มแชต โดยพิมพ์สั่งงานด้วย /rules ได้ตลอดเวลานะครับ",
      antiSpam: {
        blockLinks: true,
        blockSwearWords: true,
        warnLimit: 3
      },
      rulesAnnouncement: "📢 กฎระเบียบกลุ่ม: 1. ห้ามสแปมโฆษณาเด็ดขาด 2. ห้ามใช้คำไม่สุภาพ 3. ร่วมสร้างบรรยากาศที่ดี",
      rulesInterval: 1,
      customCommands: [
        { command: "/rules", reply: "📢 กฎกติกากลุ่มหลัก: โปรดพูดคุยด้วยความสุภาพ และไม่แชร์ลิงก์โฆษณา/สแปมรบกวนผู้อื่น" }
      ]
    },
    channelSettings: {
      autoSignature: true,
      autoSignatureText: "🔔 ติดตามข้อมูลอัปเดตพิเศษได้ที่ Jimmy_bot",
      enableFormatting: "HTML",
      scheduledPosts: [
        { id: "post-1", time: "08:30", content: "☀️ อรุณสวัสดิ์ยามเช้าครับเพื่อนๆ วันนี้มีข่าวสารและโปรดักต์ใหม่ๆ มาอัปเดตกันเพียบ คอยติดตามโพสต์หน้าได้เลย!" }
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
      googleSheetsUrl: "https://docs.google.com/spreadsheets/d/mock-id/edit",
      customApiUrl: "https://api.yourdomain.com/inventory",
      apiAuthToken: "mock_secret_token_123",
      sendLeadsToApi: true
    }
  };
}

function mockTranslate(text: string) {
  const hasEnglish = /[a-zA-Z]/g.test(text);
  if (hasEnglish) {
    let mockTranslatedText = "สวัสดีครับ ยินดีต้อนรับสู่ระบบจำลองบอทของเรา!";
    if (/hello|hi/i.test(text)) mockTranslatedText = "สวัสดีครับ!";
    if (/price|cost/i.test(text)) mockTranslatedText = "ระบบบอทจำลองพรีเมียม ค่าบริการเริ่มต้นเพียง 390 บาทต่อเดือนครับ!";
    if (/help/i.test(text)) mockTranslatedText = "มีอะไรให้ผมช่วยดูแลจำลองสถานการณ์ในวันนี้ไหมครับ?";
    return {
      detectedLanguage: "ภาษาอังกฤษ (English)",
      needsTranslation: true,
      translatedText: mockTranslatedText
    };
  }
  return {
    detectedLanguage: "ภาษาไทย (Thai)",
    needsTranslation: false,
    translatedText: ""
  };
}

function mockChat(message: string, systemPrompt: string, botName: string) {
  const text = message.trim().toLowerCase();
  
  if (text.includes("สวัสดี") || text.includes("หวัดดี") || text.includes("hello") || text.includes("hi")) {
    return `สวัสดีครับ! ยินดีที่ได้คุยกับคุณ ผมคือบอทอัจฉริยะจำลองชื่อ "${botName}" ยินดีให้บริการจำลองการตอบแชตอัจฉริยะครับ!`;
  }
  if (text.includes("ราคา") || text.includes("กี่บาท") || text.includes("เท่าไหร่") || text.includes("price")) {
    return `สำหรับข้อมูลราคาและบริการต่างๆ คุณสามารถกำหนดคำสำคัญอัตโนมัติ (Auto-Replies) เพื่อทดสอบการส่งรูปภาพได้ด้วยตนเองอย่างอิสระเลยครับ!`;
  }
  if (text.includes("ทำอะไรได้บ้าง") || text.includes("ช่วย") || text.includes("help")) {
    return `ผมสามารถจำลองบอท Telegram ได้อย่างครอบคลุม ทั้งการพิมพ์แชตคุยส่วนตัว, แอดมินเฝ้าระวังกลุ่มคัดกรองลิงก์/คำหยาบคาย และวางตารางโพสต์ลงแชนแนลข่าวสารครับ`;
  }
  if (text.includes("บอท") || text.includes("bot")) {
    return `คุณสามารถอัปเดตและบันทึกค่าคอนฟิกบอทของฉันได้จากฟอร์มทางด้านซ้ายเพื่อทดลองแชต และดู Webhook Log ได้แบบสดๆ เลยครับ!`;
  }
  if (text.includes("ใครสร้าง") || text.includes("ชื่ออะไร")) {
    return `ผมคือบอทในระบบจำลองการสร้างของ "Jimmy_bot" (จำลองเสมือนจริงแบบไม่จำเป็นต้องใช้ API Key) ครับ`;
  }

  const fallbacks = [
    `ข้อความ "${message}" ของคุณถูกส่งเข้ามาเรียบร้อย! (ทดสอบในโหมดออฟไลน์จำลอง แนะนำให้ใส่คีย์ API Gemini หรือ OpenAI ในส่วน External Integrations เพื่อสัมผัสการตอบโต้ด้วย AI จริงแบบชาญฉลาด!)`,
    `รับทราบข้อความจำลองครับ! บอท "${botName}" ได้รับและทำบันทึก Webhook Log ในแผงควบคุมด้านล่างเรียบร้อยแล้ว`,
    `เป็นข้อความที่ดีมากครับ! คุณสามารถลองพิมพ์สแลชคำสั่งเช่น /start หรือ /help เพื่อทดลองการเรียกใช้งาน Command Menu บอทได้ด้วยนะครับ!`
  ];
  return fallbacks[Math.floor(Math.random() * fallbacks.length)];
}

function mockGenerateAvatar() {
  const avatars = [
    "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&h=150&q=80",
    "https://images.unsplash.com/photo-1535378917042-10a22c95931a?auto=format&fit=crop&w=150&h=150&q=80",
    "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&h=150&q=80",
    "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=150&h=150&q=80",
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&h=150&q=80"
  ];
  const seed = Math.floor(Math.random() * avatars.length);
  return avatars[seed];
}

// API: AI Suggestion / Config Generator
app.post("/api/ai/suggest", async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "โปรดระบุรายละเอียดของบอทที่คุณต้องการสร้าง" });
    }

    const { geminiKey, openaiKey } = getKeys(req);

    const systemInstruction = `คุณเป็นผู้เชี่ยวชาญด้านการออกแบบบอท Telegram (Telegram Bot Architect) หน้าที่ของคุณคือแปลงคำขอภาษาไทยธรรมดาของผู้ใช้ให้กลายเป็นการตั้งค่าบอทในรูปแบบ JSON ที่สมบูรณ์แบบ
ให้ตอบกลับเฉพาะข้อมูล JSON ที่มีโครงสร้างถูกต้องเท่านั้น ห้ามพิมพ์อธิบายอื่นใดนอกเหนือจาก JSON.
ภาษาที่ใช้ในหัวข้อ, ข้อความต้อนรับ และเนื้อหาทั้งหมดต้องสอดคล้องกับหัวเรื่องที่ผู้ใช้ขอ และเป็นภาษาไทยที่สุภาพ น่าอ่าน`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: "ชื่อของบอทที่แนะนำ (ภาษาไทยหรืออังกฤษตามเหมาะสม)" },
        platform: { type: Type.STRING, description: "แพลตฟอร์มหลักที่แนะนำให้บอทนี้ทำงาน: 'bot' (บอทแชตเดี่ยว), 'group' (กลุ่ม), 'channel' (แชนแนล/ช่องข่าว), หรือ 'all'" },
        botSettings: {
          type: Type.OBJECT,
          properties: {
            welcomeMessage: { type: Type.STRING, description: "ข้อความต้อนรับเมื่อผู้ใช้เริ่มเปิดใช้งานบอทครั้งแรก" },
            enableAiAssistant: { type: Type.BOOLEAN, description: "เปิดใช้ระบบตอบโต้อัจฉริยะด้วย AI หรือไม่" },
            aiPrompt: { type: Type.STRING, description: "คำแนะนำ (Prompt) สำหรับตั้งค่าบุคลิกภาพของ AI และขอบเขตการตอบคำถาม" },
            keyboards: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  text: { type: Type.STRING, description: "ข้อความบนปุ่มเมนู" },
                  response: { type: Type.STRING, description: "ข้อความที่บอทจะตอบกลับเมื่อผู้ใช้คลิกปุ่มนี้" }
                },
                required: ["text", "response"]
              },
              description: "ปุ่มคีย์บอร์ดลัด (Quick Menu Buttons) เพื่อความสะดวก แนะนำ 2-4 ปุ่ม"
            },
            autoReplies: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  keyword: { type: Type.STRING, description: "คำสำคัญที่ผู้ใช้พิมพ์ส่งเข้ามา (เช่น ราคา, ติดต่อ, สนใจ)" },
                  reply: { type: Type.STRING, description: "ข้อความตอบกลับอัตโนมัติ" }
                },
                required: ["keyword", "reply"]
              },
              description: "ระบบตอบกลับอัตโนมัติแบบกำหนดคำสำคัญ (Keyword Auto-Replies) แนะนำ 3-5 คำสำคัญ"
            }
          },
          required: ["welcomeMessage", "enableAiAssistant", "aiPrompt", "keyboards", "autoReplies"]
        },
        groupSettings: {
          type: Type.OBJECT,
          properties: {
            welcomeNewMember: { type: Type.BOOLEAN, description: "แจ้งเตือนต้อนรับเมื่อมีคนเข้ากลุ่มใหม่" },
            welcomeMessage: { type: Type.STRING, description: "ข้อความต้อนรับสมาชิกใหม่ในกลุ่มพร้อมระเบียบเบื้องต้น" },
            antiSpam: {
              type: Type.OBJECT,
              properties: {
                blockLinks: { type: Type.BOOLEAN, description: "บล็อกและลบลิงก์ที่แชร์เข้ามาโดยไม่ได้รับอนุญาต" },
                blockSwearWords: { type: Type.BOOLEAN, description: "บล็อกคำหยาบคาย/คำไม่เหมาะสม" },
                warnLimit: { type: Type.NUMBER, description: "จำนวนการแจ้งเตือนสูงสุดก่อนแบนหรือลบออกจากกลุ่ม" }
              },
              required: ["blockLinks", "blockSwearWords", "warnLimit"]
            },
            rulesAnnouncement: { type: Type.STRING, description: "ข้อความประกาศกฎระเบียบของกลุ่ม" },
            rulesInterval: { type: Type.NUMBER, description: "ระยะเวลาส่งกฎอัตโนมัติทุกๆ (ชั่วโมง) ตั้งค่าเป็น 0 เพื่อปิด" },
            customCommands: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  command: { type: Type.STRING, description: "คำสั่งพิเศษ เช่น /rules" },
                  reply: { type: Type.STRING, description: "คำตอบของคำสั่งนั้น" }
                },
                required: ["command", "reply"]
              }
            }
          },
          required: ["welcomeNewMember", "welcomeMessage", "antiSpam", "rulesAnnouncement", "rulesInterval", "customCommands"]
        },
        channelSettings: {
          type: Type.OBJECT,
          properties: {
            autoSignature: { type: Type.BOOLEAN, description: "ต่อท้ายเครดิตหรือลายเซ็นใต้โพสต์อัตโนมัติ" },
            autoSignatureText: { type: Type.STRING, description: "ข้อความลายเซ็นหรือลิงก์ติดต่อ" },
            enableFormatting: { type: Type.STRING, description: "รูปแบบข้อความโพสต์หลัก: 'HTML', 'MarkdownV2', หรือ 'None'" },
            scheduledPosts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING, description: "ไอดีอ้างอิงสั้นๆ เช่น post1" },
                  time: { type: Type.STRING, description: "เวลาโพสต์ รูปแบบ HH:MM" },
                  content: { type: Type.STRING, description: "เนื้อหาข่าวสาร" }
                },
                required: ["id", "time", "content"]
              }
            }
          },
          required: ["autoSignature", "autoSignatureText", "enableFormatting", "scheduledPosts"]
        },
        adminPermissions: {
          type: Type.OBJECT,
          properties: {
            canDeleteMessages: { type: Type.BOOLEAN },
            canBanUsers: { type: Type.BOOLEAN },
            canPinMessages: { type: Type.BOOLEAN },
            canChangeGroupInfo: { type: Type.BOOLEAN }
          },
          required: ["canDeleteMessages", "canBanUsers", "canPinMessages", "canChangeGroupInfo"]
        },
        privacySettings: {
          type: Type.OBJECT,
          properties: {
            allowDirectMessages: { type: Type.BOOLEAN },
            groupPrivacyMode: { type: Type.BOOLEAN },
            showPublicStats: { type: Type.BOOLEAN },
            hideBotCreator: { type: Type.BOOLEAN }
          },
          required: ["allowDirectMessages", "groupPrivacyMode", "showPublicStats", "hideBotCreator"]
        },
        externalApis: {
          type: Type.OBJECT,
          properties: {
            webhookUrl: { type: Type.STRING },
            googleSheetsUrl: { type: Type.STRING },
            customApiUrl: { type: Type.STRING },
            apiAuthToken: { type: Type.STRING },
            sendLeadsToApi: { type: Type.BOOLEAN }
          },
          required: ["webhookUrl", "googleSheetsUrl", "customApiUrl", "apiAuthToken", "sendLeadsToApi"]
        }
      },
      required: ["name", "platform", "botSettings", "groupSettings", "channelSettings", "adminPermissions", "privacySettings", "externalApis"]
    };

    if (geminiKey) {
      const aiClient = getGeminiClient(geminiKey);
      const response = await aiClient.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `กรุณาออกแบบการตั้งค่าบอทในสไตล์: "${prompt}"`,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: responseSchema,
        },
      });

      const configText = response.text;
      if (!configText) throw new Error("โมเดลไม่ตอบสนองกรุณาลองใหม่อีกครั้ง");
      return res.json(JSON.parse(configText.trim()));
    } else if (openaiKey) {
      const openaiPrompt = `กรุณาตอบกลับในรูปแบบ JSON ตาม Schema นี้เท่านั้น:\n${JSON.stringify(responseSchema, null, 2)}\n\nคำขอออกแบบบอทคือ: "${prompt}"`;
      const reply = await fetchOpenAI(openaiKey, [{ role: "user", content: openaiPrompt }], systemInstruction);
      return res.json(JSON.parse(reply.trim()));
    } else {
      // Offline mode
      console.log("ℹ️ suggest API: Offline simulation active.");
      const mockConfig = generateMockSuggest(prompt);
      return res.json(mockConfig);
    }
  } catch (error: any) {
    console.error("AI suggest error:", error);
    res.status(500).json({ error: error.message || "เกิดข้อผิดพลาดในการประมวลผลด้วย AI" });
  }
});

// API: AI Auto Translation
app.post("/api/ai/translate", async (req, res) => {
  try {
    const { text, targetLanguage } = req.body;
    if (!text) {
      return res.status(400).json({ error: "โปรดระบุข้อความที่ต้องการแปล" });
    }

    const { geminiKey, openaiKey } = getKeys(req);
    const targetLang = targetLanguage || "ภาษาไทย";

    const systemInstruction = `คุณคือระบบตรวจจับและแปลภาษาอัจฉริยะ (AI Language Detector & Translator)
หน้าที่ของคุณคือ:
1. วิเคราะห์และตรวจจับภาษาที่ผู้ใช้พิมพ์เข้ามา
2. ตรวจสอบว่าข้อความนั้นเป็นภาษาเป้าหมาย "${targetLang}" หรือยัง
   - หากข้อความเป็นภาษาอื่นอยู่แล้ว (เช่น อังกฤษ, จีน, ญี่ปุ่น ฯลฯ) ให้แปลข้อความนั้นเป็น "${targetLang}" และตั้งค่า needsTranslation เป็น true
   - หากข้อความเป็นภาษา "${targetLang}" อยู่แล้ว ไม่ต้องแปล แต่ให้ตอบกลับเป็นค่าว่างเปล่า "" และตั้งค่า needsTranslation เป็น false
3. ส่งผลลัพธ์กลับมาในรูปแบบ JSON ตาม Schema ที่กำหนดอย่างเคร่งครัด ห้ามอธิบายใดๆ นอกเหนือจาก JSON`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        detectedLanguage: { type: Type.STRING, description: "ชื่อภาษาที่ตรวจจับได้ภาษาไทย เช่น ภาษาอังกฤษ, ภาษาญี่ปุ่น, ภาษาจีน" },
        needsTranslation: { type: Type.BOOLEAN, description: "มีผลต้องแปลหรือไม่" },
        translatedText: { type: Type.STRING, description: "ข้อความที่ได้รับการแปลเป็นภาษาเป้าหมายแล้วอย่างสละสลวย" }
      },
      required: ["detectedLanguage", "needsTranslation", "translatedText"]
    };

    if (geminiKey) {
      const aiClient = getGeminiClient(geminiKey);
      const response = await aiClient.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `กรุณาตรวจจับภาษาและแปลข้อความนี้เป็น "${targetLang}": "${text}"`,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: responseSchema,
        }
      });

      const resultJsonStr = response.text;
      if (!resultJsonStr) throw new Error("โมเดลไม่ตอบสนองกรุณาลองใหม่อีกครั้ง");
      return res.json(JSON.parse(resultJsonStr.trim()));
    } else if (openaiKey) {
      const openaiPrompt = `กรุณาตรวจสอบข้อความและส่ง JSON ตามสกีมา:\n${JSON.stringify(responseSchema, null, 2)}\n\nแปลข้อความนี้เป็น "${targetLang}": "${text}"`;
      const reply = await fetchOpenAI(openaiKey, [{ role: "user", content: openaiPrompt }], systemInstruction);
      return res.json(JSON.parse(reply.trim()));
    } else {
      // Offline mode
      console.log("ℹ️ translate API: Offline simulation active.");
      const mockResult = mockTranslate(text);
      return res.json(mockResult);
    }
  } catch (error: any) {
    console.error("AI translate error:", error);
    res.status(500).json({ error: error.message || "เกิดข้อผิดพลาดในการแปลภาษาด้วย AI" });
  }
});

// API: AI Simulator Chat
app.post("/api/ai/chat", async (req, res) => {
  try {
    const { message, config, chatHistory } = req.body;
    if (!message) {
      return res.status(400).json({ error: "กรุณาส่งข้อความ" });
    }

    const { geminiKey, openaiKey } = getKeys(req);
    const systemPrompt = config.botSettings?.aiPrompt || "You are a helpful Telegram Bot.";

    if (geminiKey) {
      const aiClient = getGeminiClient(geminiKey);
      const formattedHistory = (chatHistory || []).map((h: any) => {
        return {
          role: h.sender === "user" ? "user" : "model",
          parts: [{ text: h.text }]
        };
      });

      formattedHistory.push({
        role: "user",
        parts: [{ text: message }]
      });

      const response = await aiClient.models.generateContent({
        model: "gemini-3.5-flash",
        contents: formattedHistory,
        config: {
          systemInstruction: `${systemPrompt}\n\nคำแนะนำเพิ่มเติม: คุณกำลังจำลองตัวเองเป็นบอทชื่อ "${config.name || 'บอทอัจฉริยะ'}" บนหน้าต่างแชต Telegram โปรดตอบคำถามให้กระชับ เป็นมิตร ใช้ภาษาไทยที่เหมาะสม และใส่อีโมจิตามสมควร`,
        }
      });

      return res.json({ reply: response.text || "ขออภัยด้วยครับ ดูเหมือนระบบขัดข้องไปครู่หนึ่ง" });
    } else if (openaiKey) {
      const formattedMessages = (chatHistory || []).map((h: any) => {
        return {
          role: h.sender === "user" ? "user" : "assistant",
          content: h.text
        };
      });
      formattedMessages.push({ role: "user", content: message });
      
      const systemInstruction = `${systemPrompt}\n\nคุณกำลังจำลองตัวเองเป็นบอทชื่อ "${config.name || 'บอทอัจฉริยะ'}" บนหน้าต่างแชต Telegram โปรดตอบเป็นมิตร ใช้ภาษาไทยที่เหมาะสม`;
      
      // Call OpenAI (use general chat, disable force json for free chat responses)
      const resOpenAi = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${openaiKey}`
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: systemInstruction },
            ...formattedMessages
          ],
          temperature: 0.7
        })
      });

      if (!resOpenAi.ok) {
        throw new Error(`OpenAI Chat Error: ${resOpenAi.statusText}`);
      }
      const data = await resOpenAi.json();
      const reply = data.choices?.[0]?.message?.content || "ขออภัยครับ เกิดข้อผิดพลาดในการแปลผลจาก OpenAI";
      return res.json({ reply });
    } else {
      // Offline mode
      console.log("ℹ️ chat API: Offline simulation active.");
      const reply = mockChat(message, systemPrompt, config.name || "บอทอัจฉริยะ");
      return res.json({ reply });
    }
  } catch (error: any) {
    console.error("AI simulator chat error:", error);
    res.status(500).json({ error: error.message || "เกิดข้อผิดพลาดในการประมวลผลแชตด้วย AI" });
  }
});

// API: AI Bot Avatar Generator
app.post("/api/ai/generate-avatar", async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "โปรดระบุคำอธิบายธีมหรือชื่อบอทเพื่อสร้างรูปภาพ" });
    }

    const { geminiKey } = getKeys(req);

    if (geminiKey) {
      const aiClient = getGeminiClient(geminiKey);
      const response = await aiClient.models.generateContent({
        model: "gemini-3.1-flash-lite-image",
        contents: {
          parts: [
            {
              text: `A clean, modern, high-quality, professional circle-friendly square logo avatar icon for a Telegram bot or business named/themed: "${prompt}". Minimalist, highly detailed vector, centered flat icon, studio lighting, beautiful color gradient background, 3D render style or clean material design.`,
            },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
          },
        },
      });

      let imageUrl = "";
      if (response.candidates?.[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData) {
            imageUrl = `data:image/png;base64,${part.inlineData.data}`;
            break;
          }
        }
      }

      if (!imageUrl) throw new Error("โมเดลไม่ส่งข้อมูลรูปภาพกลับมา");
      return res.json({ imageUrl });
    } else {
      // Offline fallback
      console.log("ℹ️ avatar API: Offline simulation active.");
      const imageUrl = mockGenerateAvatar();
      return res.json({ imageUrl });
    }
  } catch (error: any) {
    console.error("AI generate avatar error:", error);
    res.status(500).json({ error: error.message || "เกิดข้อผิดพลาดในการสร้างรูปภาพบอท" });
  }
});

// Setup Vite or static serving
const startServer = async () => {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
  });
};

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
