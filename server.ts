import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json());

// Initialize Gemini SDK with telemetry header
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey) {
  ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
} else {
  console.warn("⚠️ Warning: GEMINI_API_KEY environment variable is missing.");
}

// Helper to get Gemini Client safely
function getAi(): GoogleGenAI {
  if (!ai) {
    throw new Error("GEMINI_API_KEY is not set or server is not initialized yet.");
  }
  return ai;
}

// API: AI Suggestion / Config Generator
app.post("/api/ai/suggest", async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "โปรดระบุรายละเอียดของบอทที่คุณต้องการสร้าง" });
    }

    const aiClient = getAi();
    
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
                  command: { type: Type.STRING, description: "คำสั่งที่มีเครื่องหมายสแลช (เช่น /rules, /admin, /help)" },
                  reply: { type: Type.STRING, description: "ข้อความตอบกลับของคำสั่งนั้น" }
                },
                required: ["command", "reply"]
              },
              description: "คำสั่งพิเศษสำหรับควบคุมดูแลกลุ่มแชต"
            }
          },
          required: ["welcomeNewMember", "welcomeMessage", "antiSpam", "rulesAnnouncement", "rulesInterval", "customCommands"]
        },
        channelSettings: {
          type: Type.OBJECT,
          properties: {
            autoSignature: { type: Type.BOOLEAN, description: "ต่อท้ายเครดิตหรือลายเซ็นใต้โพสต์อัตโนมัติ" },
            autoSignatureText: { type: Type.STRING, description: "ข้อความลายเซ็นหรือลิงก์ติดต่อ (เช่น 'ช่องข่าววันนี้ | ติดต่อโฆษณา @admin')" },
            enableFormatting: { type: Type.STRING, description: "รูปแบบข้อความโพสต์หลัก: 'HTML', 'MarkdownV2', หรือ 'None'" },
            scheduledPosts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING, description: "ไอดีอ้างอิงสั้นๆ เช่น post1, post2" },
                  time: { type: Type.STRING, description: "เวลาที่ต้องการให้โพสต์ (รูปแบบ HH:MM เช่น 09:00, 18:30)" },
                  content: { type: Type.STRING, description: "เนื้อหาข่าวสาร/คอนเทนต์ที่จัดแจงอย่างสวยงามพร้อมอีโมจิ" }
                },
                required: ["id", "time", "content"]
              },
              description: "แผนโพสต์คอนเทนต์ล่วงหน้า (Scheduled Posts) แนะนำ 2 รายการตัวอย่าง"
            }
          },
          required: ["autoSignature", "autoSignatureText", "enableFormatting", "scheduledPosts"]
        },
        adminPermissions: {
          type: Type.OBJECT,
          properties: {
            canDeleteMessages: { type: Type.BOOLEAN, description: "อนุญาตให้บอทลบข้อความสแปม/คำหยาบในกลุ่มแชต" },
            canBanUsers: { type: Type.BOOLEAN, description: "อนุญาตให้บอทเตะ/แบนผู้ทำผิดกฎในกลุ่มแชต" },
            canPinMessages: { type: Type.BOOLEAN, description: "อนุญาตให้บอทปักหมุดข้อความประชาสัมพันธ์/กฎในกลุ่ม" },
            canChangeGroupInfo: { type: Type.BOOLEAN, description: "อนุญาตให้บอทแก้ไขชื่อกลุ่มหรือคำอธิบายกลุ่ม" }
          },
          required: ["canDeleteMessages", "canBanUsers", "canPinMessages", "canChangeGroupInfo"]
        },
        privacySettings: {
          type: Type.OBJECT,
          properties: {
            allowDirectMessages: { type: Type.BOOLEAN, description: "อนุญาตให้สมาชิกทักมาคุยกับบอทแบบส่วนตัวตัวต่อตัว" },
            groupPrivacyMode: { type: Type.BOOLEAN, description: "โหมดแชร์สิทธิ์: true เพื่อเปิดให้อ่านเฉพาะคำสั่งที่นำหน้าด้วยสแลช, false เพื่อให้อ่านทุกข้อความ (จำเป็นสำหรับการสแกนสแปม)" },
            showPublicStats: { type: Type.BOOLEAN, description: "แสดงข้อมูลสถิติจำนวนข้อความสาธารณะหน้าแอดมินบอท" },
            hideBotCreator: { type: Type.BOOLEAN, description: "ซ่อนข้อมูลผู้สร้าง/แอดมินสูงสุดเพื่อความปลอดภัยเป็นส่วนตัว" }
          },
          required: ["allowDirectMessages", "groupPrivacyMode", "showPublicStats", "hideBotCreator"]
        },
        externalApis: {
          type: Type.OBJECT,
          properties: {
            webhookUrl: { type: Type.STRING, description: "ที่อยู่ Webhook ของลูกค้า (ตัวอย่างเช่น https://api.yourdomain.com/webhook-tele)" },
            googleSheetsUrl: { type: Type.STRING, description: "ลิงก์ Google Sheets สำหรับจัดเก็บสลิปหรือข้อมูลลูกค้า" },
            customApiUrl: { type: Type.STRING, description: "ลิงก์เชื่อมต่อ API เช็คสต๊อกสินค้าภายนอก" },
            apiAuthToken: { type: Type.STRING, description: "คีย์ Token สำหรับเข้าถึง API ภายนอกอย่างปลอดภัย" },
            sendLeadsToApi: { type: Type.BOOLEAN, description: "ส่งต่อคำขอซื้อหรือข้อมูลผู้กรอกข้อความเข้าสู่ API อัตโนมัติ" }
          },
          required: ["webhookUrl", "googleSheetsUrl", "customApiUrl", "apiAuthToken", "sendLeadsToApi"]
        }
      },
      required: ["name", "platform", "botSettings", "groupSettings", "channelSettings", "adminPermissions", "privacySettings", "externalApis"]
    };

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
    if (!configText) {
      throw new Error("โมเดลไม่ตอบสนองกรุณาลองใหม่อีกครั้ง");
    }

    const configJson = JSON.parse(configText.trim());
    res.json(configJson);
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

    const aiClient = getAi();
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
        needsTranslation: { type: Type.BOOLEAN, description: "มีผลต้องแปลหรือไม่ (ถ้าเป็นภาษาเป้าหมายอยู่แล้วให้ตอบ false, ถ้าเป็นภาษาอื่นให้ตอบ true)" },
        translatedText: { type: Type.STRING, description: "ข้อความที่ได้รับการแปลเป็นภาษาเป้าหมายแล้วอย่างสละสลวย เป็นธรรมชาติ และสุภาพ (หากเป็นภาษาเป้าหมายอยู่แล้วให้ใส่เป็นค่าว่าง)" }
      },
      required: ["detectedLanguage", "needsTranslation", "translatedText"]
    };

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
    if (!resultJsonStr) {
      throw new Error("โมเดลไม่ตอบสนองกรุณาลองใหม่อีกครั้ง");
    }

    const resultJson = JSON.parse(resultJsonStr.trim());
    res.json(resultJson);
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

    const aiClient = getAi();
    const systemPrompt = config.botSettings.aiPrompt || "You are a helpful Telegram Bot.";
    
    // Format history for chat
    const formattedHistory = (chatHistory || []).map((h: any) => {
      return {
        role: h.sender === "user" ? "user" : "model",
        parts: [{ text: h.text }]
      };
    });

    // Append the current message
    formattedHistory.push({
      role: "user",
      parts: [{ text: message }]
    });

    const response = await aiClient.models.generateContent({
      model: "gemini-3.5-flash",
      contents: formattedHistory,
      config: {
        systemInstruction: `${systemPrompt}\n\nคำแนะนำเพิ่มเติม: คุณกำลังจำลองตัวเองเป็นบอทชื่อ "${config.name || 'บอทอัจฉริยะ'}" บนหน้าต่างแชต Telegram โปรดตอบคำถามให้กระชับ เป็นมิตร ใช้ภาษาไทยที่เหมาะสม และใส่อีโมจิตามสมควร เพื่อให้ผู้ใช้รู้สึกเหมือนแชตใน Telegram จริงๆ`,
      }
    });

    res.json({ reply: response.text || "ขออภัยด้วยครับ ดูเหมือนระบบขัดข้องไปครู่หนึ่ง" });
  } catch (error: any) {
    console.error("AI simulator chat error:", error);
    res.status(500).json({ error: error.message || "เกิดข้อผิดพลาดในการประมวลผลแชตด้วย AI" });
  }
});

// API: AI Bot Avatar Generator using Imagen (gemini-3.1-flash-lite-image)
app.post("/api/ai/generate-avatar", async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "โปรดระบุคำอธิบายธีมหรือชื่อบอทเพื่อสร้างรูปภาพ" });
    }

    const aiClient = getAi();
    
    // We use gemini-3.1-flash-lite-image for general image generation tasks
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
          const base64EncodeString: string = part.inlineData.data;
          imageUrl = `data:image/png;base64,${base64EncodeString}`;
          break;
        }
      }
    }

    if (!imageUrl) {
      throw new Error("โมเดลไม่ส่งข้อมูลรูปภาพกลับมา กรุณาลองปรับเปลี่ยนคำอธิบายเล็กน้อยแล้วลองใหม่อีกครั้ง");
    }

    res.json({ imageUrl });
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
