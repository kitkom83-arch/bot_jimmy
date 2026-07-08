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
      try {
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
      } catch (geminiErr: any) {
        console.error("⚠️ Gemini API suggest failed, checking fallback:", geminiErr);
        const errMsg = geminiErr.message || "";
        const isQuota = errMsg.includes("RESOURCE_EXHAUSTED") || errMsg.includes("429") || errMsg.includes("credits are depleted") || errMsg.includes("billing");
        
        // If quota is exhausted or prepayment credits are depleted, degrade gracefully to Offline Mock
        const mockConfig = generateMockSuggest(prompt);
        if (isQuota) {
          mockConfig.name = `⚠️ ${mockConfig.name} (โหมดออฟไลน์)`;
          mockConfig.botSettings.welcomeMessage = `⚠️ [โหมดออฟไลน์: เครดิตโครงการหมด] ${mockConfig.botSettings.welcomeMessage}`;
          return res.json(mockConfig);
        } else {
          // If it's another error but we still want the app to be resilient, we can also fall back
          mockConfig.name = `⚠️ ${mockConfig.name} (จำลองขัดข้อง)`;
          mockConfig.botSettings.welcomeMessage = `⚠️ [ระบบประมวลผลขัดข้อง: ${errMsg.slice(0, 100)}] ${mockConfig.botSettings.welcomeMessage}`;
          return res.json(mockConfig);
        }
      }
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

// Helper for generating custom mock social captions
function generateMockCaption(platform: string, campaignName: string, rewardPoints: number, inviteLink: string, tone: string) {
  const points = rewardPoints || 10;
  const link = inviteLink || "https://t.me/jimmy_bot?start=123";
  const name = campaignName || "แคมเปญแจกโบนัส";
  const plat = (platform || "Facebook").toLowerCase();
  
  if (plat.includes("twitter") || plat.includes("x")) {
    if (tone === "exciting") {
      return `🔥 ห้ามพลาดเด็ดขาด! มาร่วมแคมเปญ "${name}" ชวนเพื่อนมาใช้บอทอัจฉริยะ รับไปเลยทันที +${points} คะแนนสะสมฟรีๆ แลกรับรางวัลใหญ่เพียบ! 🎁✨\n\n👉 สมัครด่วนเลยที่นี่: ${link}\n\n#JimmyBot #บอทTelegram #หาเงินออนไลน์ #ชวนเพื่อนได้แต้ม`;
    }
    if (tone === "professional") {
      return `📢 แนะนำแคมเปญพิเศษ "${name}" มอบสิทธิประโยชน์สำหรับผู้สมัครใช้งานระบบบอทอัตโนมัติ รับเพิ่ม +${points} แต้มทันทีเมื่อลงทะเบียนผ่านลิงก์แนะนำ\n\n📌 สนใจเข้าร่วมและอ่านเงื่อนไขได้ที่: ${link}\n\n#JimmyBot #ระบบอัตโนมัติ #TelegramBot`;
    }
    if (tone === "trendy") {
      return `💫 แคมเปญสุดจึ้ง "${name}" ตัวมัมตัวปังแชร์ต่อรับแต้มแบบฉ่ำๆ! 💅 ชวนเพื่อนสมัครรับโบนัสไปเลยจ้า +${points} PTS สิทธิ์มีจำนวนจำกัด รีบกดด่วน!\n\n🚀 ลิงก์ตรง: ${link}\n\n#JimmyBot #บอทโทรเลข #แชร์ต่อไม่รอแล้วนะ #สุ่มแจก`;
    }
    return `✨ ร่วมสนุกกับแคมเปญ "${name}" รับโบนัสคะแนนง่ายๆ เพียงสมัครใช้งานบอทอัจฉริยะผ่านลิงก์นี้ รับทันที +${points} คะแนนสะสมเพื่อเปิดสิทธิ์ฟีเจอร์พรีเมียมนะค้าบ! 💻🛡️\n\n👉 คลิกสมัครฟรี: ${link}\n\n#JimmyBot #บอทโทรเลข #แชร์เลย`;
  }
  
  if (plat.includes("instagram") || plat.includes("ig")) {
    if (tone === "exciting") {
      return `✨ 𝘾𝙖𝙢𝙥𝙖𝙞𝙜𝙣: ${name} 🔥\n\nบอกต่อความปังแล้วมารับคะแนนสะสมแบบทวีคูณกันเถอะ! ชวนเพื่อนสมัครใช้งานบอทรับโบนัสทันที +${points} PTS ต่อคน ยิ่งแชร์เยอะ ยิ่งปลดล็อกรางวัลพรีเมียมได้เร็วขึ้นนะทุกคน 💖🥰\n\n🔗 ลิงก์สมัครจิ้มตรงนี้เลยน้าา: ${link}\n\n(ลิ้งก์คัดลอกไปเปิดในเบราว์เซอร์ได้เลยน้า หรือจะสแกน QR Code ในแผงควบคุมหลักก็ได้ค่า)\n\n---\n#JimmyBot #TelegramBot #บอทอัจฉริยะ #หารายได้เสริม #บอทกลุ่ม #สงกรานต์2026 #แคมเปญแจกโบนัส #หาแต้มแลกรางวัล #วัยรุ่นเทเลแกรม`;
    }
    if (tone === "professional") {
      return `🏛️ 𝗖𝗮𝗺𝗽𝗮𝗶𝗴𝗻: ${name}\n\nขอเรียนเชิญผู้ที่สนใจทุกท่านเข้าร่วมแนะนำระบบตอบรับอัตโนมัติอัจฉริยะ เมื่อลงทะเบียนสำเร็จผ่านทางลิงก์แนะนำ ท่านจะได้รับโบนัสสะสมทันที +${points} แต้ม เพื่อแลกรับสิทธิ์ฟีเจอร์พรีเมียม\n\n📌 สามารถกดลงทะเบียนผ่านทางลิงก์ด้านล่างเพื่อเข้าร่วมกิจกรรม:\n🔗 ${link}\n\n#JimmyBot #TelegramBot #ระบบอัตโนมัติ #ระบบจัดการกลุ่ม`;
    }
    if (tone === "trendy") {
      return `🌈 𝘾𝙖𝙢𝙥𝙖𝙞𝙜𝙣: ${name} 🌈\n\nบอกเลยแคมเปญนี้มีแต่ปังกับปังงง ชวนเพื่อนรับแต้มแบบตะโกน! 📣 ยิ่งเพื่อนสมัครผ่านลิงก์เราเยอะ ยิ่งได้แต้มเยอะ เอาไปแลกรางวัลกันแบบฟินๆ +${points} PTS ต่อคนกันไปเลยยย ✨💅\n\n🔗 แปะลิงก์ให้จิ้มละนะ: ${link}\n\n#JimmyBot #บอทเทเลแกรม #แคมเปญใหม่ #ตัวแม่ต้องแชร์ #ของมันต้องมี #แจกฟรี`;
    }
    return `✨ 𝘾𝙖𝙢𝙥𝙖𝙞𝙜𝙣: ${name} ✨\n\nบอกต่อสิ่งดีๆ แล้วมารับคะแนนสะสมแบบทวีคูณกันเถอะ! ชวนเพื่อนสมัครใช้งานบอทรับโบนัสทันที +${points} PTS ต่อคน ยิ่งแชร์เยอะ ยิ่งปลดล็อกรางวัลพรีเมียมได้เร็วขึ้นนะทุกคน 💖🥰\n\n🔗 ลิงก์สมัครจิ้มตรงนี้เลย: ${link}\n\n(ลิ้งก์แปะไว้ที่ Bio หรือก็อปปี้ไปเปิดในบราวเซอร์ได้เลยน้า)\n\n---\n#JimmyBot #TelegramBot #บอทอัจฉริยะ #หารายได้เสริม #บอทกลุ่ม #สงกรานต์2026 #แคมเปญแจกโบนัส`;
  }

  // Facebook (Default)
  if (tone === "exciting") {
    return `🔥 พิเศษสุดๆ ยิ่งแชร์ยิ่งได้! มาร่วมสนุกกับแคมเปญสุดร้อนแรง "${name}" 🎉\n\nเพียงคุณแชร์ลิงก์แนะนำนี้และมีเพื่อนมาสมัครใช้งานบอทอัจฉริยะ Jimmy Bot คุณจะได้รับคะแนนโบนัสสะสมทันที +${points} คะแนนต่อหนึ่งการแนะนำสำเร็จ! 🎁✨\n\nเอาใจสายแชร์สะสมแต้มให้ครบเพื่อปลดล็อกสิทธิ์คุยกับ AI Premium หรือของรางวัลสุดพิเศษอื่นๆ อีกมากมายแบบเรียลไทม์!\n\n👉 สมัครใช้งานและแชร์ลิงก์ต่อได้เลยที่นี่: ${link}\n\nแชร์ต่อเลยอย่ารอช้า โอกาสดีๆ ไม่ได้มีบ่อยๆ นะครับบ! 🚀📱\n\n#JimmyBot #บอทTelegram #ชวนเพื่อนแชร์แคมเปญ #หาเงินออนไลน์ #แคมเปญโบนัสสะสมแต้ม`;
  }
  if (tone === "professional") {
    return `📢 ประชาสัมพันธ์แคมเปญเพื่อสังคมและสิทธิประโยชน์ของกลุ่มผู้ดูแลระบบ: "${name}"\n\nขอเรียนเชิญสมาชิกทุกท่านร่วมสนับสนุนแพลตฟอร์มบอทอัจฉริยะด้วยการแนะนำผู้ใช้งานใหม่ เมื่อมีผู้ลงทะเบียนผ่านลิงก์แนะนำของท่าน ระบบจะทำการบันทึกและโอนคะแนนโบนัสจำนวน +${points} คะแนน เข้าสู่ระบบของท่านโดยอัตโนมัติ เพื่อนำไปแลกรับของรางวัลพรีเมียม\n\n📌 ร่วมแคมเปญโดยสมัครใช้งานผ่านลิงก์ด้านล่างนี้:\n👉 ${link}\n\nขอขอบพระคุณทุกท่านที่ให้การสนับสนุนและร่วมสร้างชุมชนที่แข็งแกร่ง\n\n#JimmyBot #ระบบบริหารจัดการกลุ่ม #TelegramBot #แคมเปญแชร์โบนัส`;
  }
  if (tone === "trendy") {
    return `🌟 แกร๊รรร! ดีต่อใจไม่ไหวแล้ววว แคมเปญสุดจึ้ง "${name}" เริ่มแล้วจ้าาา 🎉\n\nแค่แชร์ลิงก์ให้เพื่อนกดสมัครบอทอัจฉริยะสุดคิ้วท์ ก็รับแต้มโบนัสพิเศษฉ่ำๆ ไปเลย +${points} PTS ต่อคน! สะสมไว้เปิดใช้ฟีเจอร์ AI ตอบแชตสุดเก๋ได้แบบฟรีๆ เลยน้าาา 🥰💖\n\n👇 จิ้มลิงก์สมัครด่วนๆ เลยจ้า:\n🔗 ${link}\n\nชวนเพื่อนเข้าตี้มาแชร์รับแต้มกันด่วนเลยยย! 🚀💅\n\n#JimmyBot #บอทกรุ๊ป #บอทTelegram #สุ่มแจก #ชวนเพื่อนแชร์ #หาแต้มบอกต่อ`;
  }
  return `สวัสดีครับเพื่อนๆ! วันนี้ Jimmy Bot มีข่าวดีมาบอกกับแคมเปญสุดพิเศษ "${name}" 🌸\n\nเพียงใช้รหัสเชิญชวนหรือลิงก์ด้านล่างแนะนำเพื่อนมาสมัครบอทอัจฉริยะด้วยกัน รับคะแนนบวกเพิ่มฟรีทันที +${points} คะแนนต่อคนไปเลย แอดมินกระซิบเลยว่าแต้มสามารถสะสมไปแลกรับรางวัลและฟีเจอร์พรีเมียมอัปเกรดบอทได้ถาวรด้วยนะครับ!\n\n👉 ลิงก์เข้าร่วมสมัครบอท:\n🔗 ${link}\n\nชวนเพื่อนมาเล่นบอทดูแลกลุ่ม สะดวก ปลอดภัย คุยสนุกสุดๆ ไปเลยครับ! 💻🤖\n\n#JimmyBot #บอทอัจฉริยะ #บอทกลุ่มTelegram #แคมเปญแชร์โบนัส #บอทดูแลห้องแชต`;
}

// API: AI Caption Generator for Social Media Share
app.post("/api/ai/generate-caption", async (req, res) => {
  try {
    const { campaignName, rewardPoints, inviteLink, platform, tone } = req.body;
    if (!campaignName) {
      return res.status(400).json({ error: "โปรดระบุชื่อแคมเปญ" });
    }

    const { geminiKey, openaiKey } = getKeys(req);
    
    const toneDescription = tone === "exciting" ? "ตื่นเต้น เร้าใจ น่าสนใจมาก มีลูกเล่นเยอะๆ ใส่พาดหัวที่สะดุดตาและน่าตื่นตาตื่นใจสุดๆ" 
                          : tone === "professional" ? "สุภาพ เป็นทางการ น่าเชื่อถือ สั้นกระชับ สละสลวยเหมือนองค์กรชั้นนำเขียน"
                          : tone === "trendy" ? "วัยรุ่น ยอดนิยม ใช้คำแสลงน่ารักๆ เช่น 'จึ้งมาก' 'ฉ่ำๆ' 'ตัวมารดา' ใช้ภาษาเป็นกันเองแบบสตรีททาสเตอร์ มีอีโมจิเก๋ๆ"
                          : "เป็นมิตร น่าชวนคิดชวนอ่านทั่วไป เข้าใจง่าย คุยเป็นกันเองกับลูกค้า";

    const systemInstruction = `คุณเป็นนักการตลาดดิจิทัลและ Copywriter มืออาชีพที่เชี่ยวชาญการเขียนคำโฆษณา (Captions) สำหรับโซเชียลมีเดียของไทย
หน้าที่ของคุณคือเขียนแคปชั่นโปรโมตแคมเปญเพื่อดึงดูดผู้ใช้งานมาสมัครสมาชิกผ่านลิงก์ของผู้แนะนำ
คุณต้องเขียนข้อความให้น่าสนใจสำหรับแพลตฟอร์ม ${platform || "ทั่วไป"} โดยเฉพาะ
โดยจะต้องประกอบด้วย:
1. หัวพาดข่าวเด็ดๆ น่าดึงดูดและสอดคล้องกับโทนเสียงที่เลือก
2. อธิบายชื่อแคมเปญและรางวัลอย่างชัดเจน (เช่น ได้รับคะแนนโบนัสสะสมแต้ม)
3. Call-to-Action (CTA) ที่กระตุ้นให้คลิกลิงก์
4. ลิงก์แนะนำที่ถูกต้องเหมาะสม
5. แฮชแท็ก (#Hashtags) ยอดนิยมและเฉพาะเจาะจง 3-5 คำ (เช่น #JimmyBot #บอทTelegram #หาแต้มแชร์แคมเปญ)

ให้ตอบกลับเป็นรูปแบบ JSON ตามโครงสร้างต่อไปนี้เท่านั้น ห้ามอธิบายข้อความอื่นใดนอกเหนือจาก JSON:
{
  "caption": "เนื้อหาแคปชั่นที่แต่งขึ้นพร้อมเว้นวรรคและจัดบรรทัดอย่างสวยงามสไตล์แพลตฟอร์มนั้นๆ"
}`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        caption: { type: Type.STRING, description: "เนื้อหาแคปชั่นที่แต่งขึ้นเรียบร้อยแล้ว" }
      },
      required: ["caption"]
    };

    const promptText = `ช่วยเขียนแคปชั่นสำหรับแชร์ลงแพลตฟอร์ม ${platform || "Facebook"} 
ชื่อแคมเปญ: "${campaignName}"
คะแนนที่จะได้รับเมื่อเพื่อนสมัครผ่านลิงก์: ${rewardPoints || 10} คะแนนต่อคน
ลิงก์แนะนำของผู้ใช้: ${inviteLink || "https://t.me/jimmy_bot?start=123"}
โทนเสียงที่ต้องการ: ${toneDescription}
แฮชแท็กบังคับที่ห้ามลืม: #JimmyBot #บอทโทรเลข #แคมเปญแชร์รับโบนัส`;

    if (geminiKey) {
      try {
        const aiClient = getGeminiClient(geminiKey);
        const response = await aiClient.models.generateContent({
          model: "gemini-3.5-flash",
          contents: promptText,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: responseSchema,
          }
        });

        const resultJsonStr = response.text;
        if (!resultJsonStr) throw new Error("โมเดลไม่ตอบสนองกรุณาลองใหม่อีกครั้ง");
        return res.json(JSON.parse(resultJsonStr.trim()));
      } catch (geminiErr: any) {
        console.error("⚠️ Gemini API generate-caption failed, checking fallback:", geminiErr);
        const errMsg = geminiErr.message || "";
        const isQuota = errMsg.includes("RESOURCE_EXHAUSTED") || errMsg.includes("429") || errMsg.includes("credits are depleted") || errMsg.includes("billing");
        
        const fallback = generateMockCaption(platform, campaignName, rewardPoints, inviteLink, tone);
        if (isQuota) {
          return res.json({ caption: `⚠️ [ออฟไลน์จำลอง: โควต้า API ของโครงการหลักหมดชั่วคราว]\n\n${fallback}` });
        } else {
          return res.json({ caption: `⚠️ [ออฟไลน์จำลอง: ระบบขัดข้อง (${errMsg.slice(0, 50)})]\n\n${fallback}` });
        }
      }
    } else if (openaiKey) {
      const openaiPrompt = `กรุณาตอบกลับในรูปแบบ JSON ตาม Schema นี้:\n${JSON.stringify(responseSchema, null, 2)}\n\nคำขอเขียนแคปชั่น: ${promptText}`;
      const reply = await fetchOpenAI(openaiKey, [{ role: "user", content: openaiPrompt }], systemInstruction);
      return res.json(JSON.parse(reply.trim()));
    } else {
      // Offline mode
      console.log("ℹ️ generate-caption API: Offline simulation active.");
      const fallback = generateMockCaption(platform, campaignName, rewardPoints, inviteLink, tone);
      return res.json({ caption: fallback });
    }
  } catch (error: any) {
    console.error("AI generate-caption error:", error);
    res.status(500).json({ error: error.message || "เกิดข้อผิดพลาดในการเจเนอเรตแคปชั่นด้วย AI" });
  }
});

// Helper for generating custom mock sentiment and summary reports
function generateMockAnalysis(messages: any[]) {
  let positiveCount = 0;
  let negativeCount = 0;
  let neutralCount = 0;
  
  const keywordsPos = ["ดีมาก", "สุดยอด", "แจ่ม", "ขอบคุณ", "ผ่าน", "ได้แต้ม", "ง่าย", "เฉลยถูก", "ยินดี", "ถูกต้อง", "ชอบ", "ปัง", "รัก", "checkpoints", "เช็คแต้ม", "เช็กแต้ม"];
  const keywordsNeg = ["ยาก", "ไม่ได้", "งง", "ช้า", "ค้าง", "พัง", "ติดขัด", "แก้หน่อย", "แบน", "สแปม", "ไม่ผ่าน", "เฉลยผิด"];
  
  if (messages && messages.length > 0) {
    messages.forEach((m: any) => {
      const txt = (m.text || "").toLowerCase();
      let pos = false;
      let neg = false;
      keywordsPos.forEach(k => { if (txt.includes(k)) pos = true; });
      keywordsNeg.forEach(k => { if (txt.includes(k)) neg = true; });
      if (pos && !neg) positiveCount++;
      else if (neg && !pos) negativeCount++;
      else neutralCount++;
    });
  } else {
    positiveCount = 5;
    neutralCount = 3;
    negativeCount = 1;
  }
  
  const total = positiveCount + negativeCount + neutralCount || 1;
  const posPct = Math.round((positiveCount / total) * 100);
  const negPct = Math.round((negativeCount / total) * 100);
  const neuPct = 100 - posPct - negPct;
  
  let label = "ผสมผสาน (Mixed)";
  let rating = 3.5;
  if (posPct > 70) {
    label = "เชิงบวกสูงมาก (Highly Positive)";
    rating = 4.8;
  } else if (posPct > 50) {
    label = "เชิงบวกดีเยี่ยม (Positive)";
    rating = 4.2;
  } else if (negPct > 40) {
    label = "เชิงลบ/ต้องเฝ้าระวัง (Critical)";
    rating = 2.1;
  } else if (negPct > 20) {
    label = "มีข้อร้องเรียนปานกลาง (Mixed with Feedback)";
    rating = 3.0;
  }
  
  return {
    summary: `จากการวิเคราะห์ข้อความล่าสุดในห้องสนทนา (${messages.length} ข้อความ) สมาชิกส่วนใหญ่มีกระแสตอบรับเชิงบวกต่อแคมเปญ มีความกระตือรือร้นในการพิมพ์คำสั่งและหาเพื่อนเข้าร่วมกลุ่มเพื่อแชร์และสะสมแต้มสะสม รวมทั้งร่วมตอบภารกิจตอบคำถามกลุ่ม`,
    sentiment: {
      positive: posPct,
      neutral: neuPct,
      negative: negPct,
      label: label
    },
    rating: parseFloat(rating.toFixed(1)),
    topics: [
      { topic: "การสะสมแต้มแชร์และชวนเพื่อนเข้าร่วมห้องแชต", count: Math.max(3, positiveCount), sentiment: "positive" },
      { topic: "การตอบภารกิจควิซตรวจสอบการแชร์พิเศษ", count: Math.max(2, neutralCount), sentiment: "neutral" },
      { topic: "ความรวดเร็วของการอัปเดตสถิติตารางสรุปและคะแนน", count: Math.max(1, positiveCount - 1), sentiment: "positive" },
      { topic: "ข้อเสนอแนะในการปรับปรุงคำอธิบายกติกาแคมเปญให้เข้าใจง่ายขึ้น", count: Math.max(1, negativeCount), sentiment: "negative" }
    ],
    actionItems: [
      "แอดมินควรจัดทำภาพอินโฟกราฟิกสั้นๆ อธิบายขั้นตอนการพิมพ์เฉลย",
      "ขยายระยะเวลาแคมเปญหรือเพิ่มรางวัล Milestone บันไดขั้นถัดไปเพื่อรักษากระแสกระตุ้นสมาชิกกลุ่ม",
      "พิจารณาจัดตารางเวลาบอทแชร์พิเศษเพิ่มเติมสำหรับการเช็คผู้เล่นที่สแปมแชร์ลิงก์ซ้ำ"
    ]
  };
}

// API: Analyze simulated chat history and generate summary / sentiment report
app.post("/api/ai/analyze-group-chat", async (req, res) => {
  try {
    const { messages } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "โปรดระบุรายการข้อความ (messages) เพื่อใช้วิเคราะห์" });
    }

    const { geminiKey, openaiKey } = getKeys(req);

    const systemInstruction = `คุณคือระบบวิเคราะห์การตลาดอัจฉริยะ (AI Marketing Analyst) ของกลุ่มผู้พัฒนาบอท Telegram (Jimmy Bot)
หน้าที่ของคุณคือรับประวัติข้อความการสนทนาล่าสุดของสมาชิกในกลุ่ม เพื่อ:
1. เขียนบทสรุปโดยย่อ (summary) เป็นภาษาไทย สรุปกระแสตอบรับของสมาชิกในกลุ่มแชตต่อแคมเปญไวรัล
2. คำนวณร้อยละสัดส่วนอารมณ์ความรู้สึกเชิงบวก เชิงลบ และเป็นกลาง (sentiment.positive, sentiment.negative, sentiment.neutral) โดยต้องรวมกันได้ 100 พร้อมระบุฉลากความเห็นโดยรวม (sentiment.label) เช่น "เชิงบวกสูงมาก", "ผสมผสาน", "ต้องปรับปรุงอย่างเร่งด่วน"
3. ประเมินระดับความพอใจของกลุ่มแบบคะแนนเรตติ้ง (rating) ตั้งแต่ 1.0 ถึง 5.0 (ตัวเลขทศนิยม 1 ตำแหน่ง)
4. แยกแยะหัวข้อที่มีการพูดคุยเยอะที่สุด (topics) เป็นอาร์เรย์ของอ็อบเจกต์ ซึ่งมีฟิลด์ topic, count (จำนวนครั้งที่คุยเรื่องนี้โดยประมาณ), sentiment (หนึ่งใน "positive", "neutral", "negative")
5. แนะนำรายการสิ่งที่ผู้ดูแลระบบ (Admin Action Items) ควรทำ 3 ข้อในรูปแบบข้อความสั้นๆ

ให้ตอบกลับเป็นรูปแบบ JSON ตามโครงสร้างต่อไปนี้เท่านั้น ห้ามอธิบายข้อความอื่นใดนอกเหนือจาก JSON:
{
  "summary": "บทสรุปประเด็นสำคัญ...",
  "sentiment": {
    "positive": 65,
    "neutral": 25,
    "negative": 10,
    "label": "เชิงบวกสูง"
  },
  "rating": 4.5,
  "topics": [
    { "topic": "ชื่อหัวข้อ", "count": 5, "sentiment": "positive" }
  ],
  "actionItems": [
    "สิ่งที่แอดมินควรทำข้อที่ 1",
    "สิ่งที่แอดมินควรทำข้อที่ 2",
    "สิ่งที่แอดมินควรทำข้อที่ 3"
  ]
}`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING, description: "บทสรุปประเด็นหลักและกระแสตอบรับโดยรวม" },
        sentiment: {
          type: Type.OBJECT,
          properties: {
            positive: { type: Type.INTEGER, description: "เปอร์เซ็นต์เชิงบวก" },
            neutral: { type: Type.INTEGER, description: "เปอร์เซ็นต์ปานกลาง/เป็นกลาง" },
            negative: { type: Type.INTEGER, description: "เปอร์เซ็นต์เชิงลบ" },
            label: { type: Type.STRING, description: "ป้ายวิเคราะห์ความเห็นหลักภาษาไทย" }
          },
          required: ["positive", "neutral", "negative", "label"]
        },
        rating: { type: Type.NUMBER, description: "คะแนนเรตติ้งความพึงพอใจโดยรวม 1.0 - 5.0" },
        topics: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING, description: "หัวข้อที่มีการสนทนาบ่อย" },
              count: { type: Type.INTEGER, description: "ความถี่ของการเอ่ยถึง" },
              sentiment: { type: Type.STRING, description: "ความรู้สึกของหัวข้อนี้ (positive/neutral/negative)" }
            },
            required: ["topic", "count", "sentiment"]
          },
          description: "รายการประเด็นที่มีการกล่าวถึงมากที่สุด"
        },
        actionItems: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "สิ่งที่ควรลงมือปฏิบัติปรับปรุงกระบวนการแนะนำ"
        }
      },
      required: ["summary", "sentiment", "rating", "topics", "actionItems"]
    };

    const promptText = `ประวัติการสนทนาของกลุ่มแชตมีดังนี้:\n\n${messages.map((m: any) => `[${m.senderName || m.sender}]: ${m.text}`).join("\n")}\n\nช่วยวิเคราะห์และสรุปแนวโน้มเชิงลึกให้หน่อยครับ`;

    if (geminiKey) {
      try {
        const aiClient = getGeminiClient(geminiKey);
        const response = await aiClient.models.generateContent({
          model: "gemini-3.5-flash",
          contents: promptText,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: responseSchema,
          }
        });

        const resultJsonStr = response.text;
        if (!resultJsonStr) throw new Error("โมเดลวิเคราะห์ขัดข้องหรือไม่ตอบสนอง");
        return res.json(JSON.parse(resultJsonStr.trim()));
      } catch (geminiErr: any) {
        console.error("⚠️ Gemini API analyze-group-chat failed, using fallback:", geminiErr);
        const fallbackReport = generateMockAnalysis(messages);
        return res.json(fallbackReport);
      }
    } else if (openaiKey) {
      try {
        const openaiPrompt = `กรุณาตอบกลับในรูปแบบ JSON ตาม Schema นี้:\n${JSON.stringify(responseSchema, null, 2)}\n\nประวัติแชตกลุ่มวิเคราะห์: ${promptText}`;
        const reply = await fetchOpenAI(openaiKey, [{ role: "user", content: openaiPrompt }], systemInstruction);
        return res.json(JSON.parse(reply.trim()));
      } catch (openAiErr) {
        const fallbackReport = generateMockAnalysis(messages);
        return res.json(fallbackReport);
      }
    } else {
      console.log("ℹ️ analyze-group-chat API: Offline simulation active.");
      const fallbackReport = generateMockAnalysis(messages);
      return res.json(fallbackReport);
    }
  } catch (error: any) {
    console.error("AI analyze-group-chat error:", error);
    res.status(500).json({ error: error.message || "เกิดข้อผิดพลาดในการประมวลผลข้อมูลแชตกลุ่ม" });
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
      try {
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
      } catch (geminiErr: any) {
        console.error("⚠️ Gemini API translate failed, checking fallback:", geminiErr);
        const mockResult = mockTranslate(text);
        return res.json(mockResult);
      }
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
      try {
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
      } catch (geminiErr: any) {
        console.error("⚠️ Gemini API chat failed, checking fallback:", geminiErr);
        const errMsg = geminiErr.message || "";
        const isQuota = errMsg.includes("RESOURCE_EXHAUSTED") || errMsg.includes("429") || errMsg.includes("credits are depleted") || errMsg.includes("billing");
        
        const reply = mockChat(message, systemPrompt, config.name || "บอทอัจฉริยะ");
        if (isQuota) {
          return res.json({ reply: `⚠️ [โหมดจำลองออฟไลน์ - โควต้า API ของโครงการหลักหมดชั่วคราว]\n${reply}` });
        } else {
          return res.json({ reply: `⚠️ [โหมดจำลองออฟไลน์ - ระบบขัดข้อง: ${errMsg.slice(0, 100)}]\n${reply}` });
        }
      }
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
      try {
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
      } catch (geminiErr: any) {
        console.error("⚠️ Gemini API generate-avatar failed, checking fallback:", geminiErr);
        const imageUrl = mockGenerateAvatar();
        return res.json({ imageUrl });
      }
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

// API: Webhook Connectivity and Health Checker
app.post("/api/webhook-health", async (req, res) => {
  try {
    const { webhookUrl, apiAuthToken } = req.body;
    if (!webhookUrl) {
      return res.status(400).json({ error: "โปรดระบุ Webhook URL ที่ต้องการทดสอบ" });
    }

    // Basic URL check
    let parsedUrl;
    try {
      parsedUrl = new URL(webhookUrl);
    } catch (e) {
      return res.json({
        ok: false,
        status: 0,
        statusText: "Invalid URL",
        latencyMs: 0,
        error: "รูปแบบ URL ไม่ถูกต้อง (ต้องขึ้นต้นด้วย http:// หรือ https://)",
        suggestion: "กรุณาใส่ URL ของเซิร์ฟเวอร์เว็บฮุกที่สมบูรณ์ เช่น https://mybot-server.com/webhook"
      });
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "User-Agent": "TelegramBotWebhookProbe/1.0",
    };

    if (apiAuthToken) {
      headers["Authorization"] = `Bearer ${apiAuthToken}`;
      headers["X-Api-Key"] = apiAuthToken;
    }

    // Simulated Telegram Update Payload
    const probePayload = {
      update_id: 12345678,
      message: {
        message_id: 999,
        from: {
          id: 7777777,
          is_bot: false,
          first_name: "WebhookProbe",
          last_name: "HealthChecker",
          username: "tg_health_probe_bot",
          language_code: "th"
        },
        chat: {
          id: 7777777,
          type: "private",
          first_name: "WebhookProbe",
          last_name: "HealthChecker",
          username: "tg_health_probe_bot"
        },
        date: Math.floor(Date.now() / 1000),
        text: "/start"
      }
    };

    const startTime = Date.now();
    let response;
    
    try {
      // Use controller to set a timeout for the fetch (e.g., 6 seconds)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      response = await fetch(webhookUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(probePayload),
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
    } catch (fetchErr: any) {
      const latencyMs = Date.now() - startTime;
      let errMsg = fetchErr.message || "ไม่สามารถเชื่อมต่อไปยังปลายทางได้";
      let suggestion = "ตรวจสอบว่าอินเทอร์เน็ตเซิร์ฟเวอร์ของคุณออนไลน์อยู่ และไม่มี Firewall หรือ Cloudflare บล็อกไอพี";
      if (fetchErr.name === "AbortError") {
        errMsg = "หมดเวลารอการตอบกลับ (Timeout) เกิน 6 วินาที";
        suggestion = "เซิร์ฟเวอร์ใช้เวลาประมวลผลนานเกินไป โปรดปรับปรุงประสิทธิภาพหรือตอบกลับแบบอะซิงโครนัส";
      }
      return res.json({
        ok: false,
        status: 0,
        statusText: fetchErr.name || "Network Error",
        latencyMs,
        error: errMsg,
        suggestion
      });
    }

    const latencyMs = Date.now() - startTime;
    const isOk = response.ok;
    
    let suggestion = "ยินดีด้วย! เว็บฮุกเว็บแอปพลิเคชันตอบรับได้อย่างถูกต้องและพร้อมใช้งานสำหรับการรับส่งข้อมูล Telegram Bot จริง";
    if (!isOk) {
      if (response.status === 404) {
        suggestion = "เกิดข้อผิดพลาด 404 Not Found โปรดตรวจสอบความถูกต้องของ Path และ Endpoint บนเซิร์ฟเวอร์ของคุณ";
      } else if (response.status === 405) {
        suggestion = "เว็บฮุกระบุ 405 Method Not Allowed โปรดตรวจสอบให้มั่นใจว่า Endpoint ของคุณรองรับคำขอประเภท POST เท่านั้น";
      } else if (response.status === 500) {
        suggestion = "เซิร์ฟเวอร์ของคุณส่งคืนข้อผิดพลาดภายใน (Internal Server Error 500) โปรดตรวจสอบ Error Logs ฝั่ง Backend ของคุณ";
      } else {
        suggestion = "เซิร์ฟเวอร์ปลายทางตอบกลับข้อผิดพลาดของแอปพลิเคชัน โปรดตรวจสอบสิทธิ์การเข้าถึงหรือ Authentication Token";
      }
    }

    return res.json({
      ok: isOk,
      status: response.status,
      statusText: response.statusText,
      latencyMs,
      error: isOk ? null : `ปลายทางตอบกลับมาด้วยรหัสสถานะ HTTP ${response.status}`,
      suggestion
    });
  } catch (error: any) {
    console.error("Webhook health check error:", error);
    res.status(500).json({ error: error.message || "เกิดข้อผิดพลาดในการตรวจสอบเว็บฮุก" });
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
