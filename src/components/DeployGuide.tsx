import { useState } from "react";
import { Check, Copy, Bot, Users, Megaphone, Terminal, FileCode, Play, PlusCircle } from "lucide-react";
import { BotConfig } from "../types";
import { generateNodeJsCode, generatePythonCode } from "../utils/codeGenerator";

interface DeployGuideProps {
  config: BotConfig;
}

export default function DeployGuide({ config }: DeployGuideProps) {
  const [lang, setLang] = useState<'node' | 'python'>('node');
  const [copied, setCopied] = useState(false);

  const nodeCode = generateNodeJsCode(config);
  const pythonCode = generatePythonCode(config);
  const currentCode = lang === 'node' ? nodeCode : pythonCode;

  const handleCopy = () => {
    navigator.clipboard.writeText(currentCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Code Export Box */}
      <div className="bg-[#16161A] border border-white/10 rounded-2xl overflow-hidden shadow-lg flex flex-col">
        {/* Code Header Tab */}
        <div className="bg-[#111114] px-4 py-3 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-slate-200 font-semibold text-xs">
            <FileCode className="w-4 h-4 text-indigo-400" />
            <span>ซอร์สโค้ดบอทจำลอง (Bot Source Code)</span>
          </div>
          <div className="flex items-center gap-2">
            {/* Language toggle selector */}
            <div className="bg-black/30 p-0.5 rounded-lg border border-white/5 flex gap-0.5">
              <button
                onClick={() => setLang('node')}
                className={`px-3 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer ${lang === 'node' ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30' : 'text-slate-400 hover:text-slate-200'}`}
              >
                Node.js (Telegraf)
              </button>
              <button
                onClick={() => setLang('python')}
                className={`px-3 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer ${lang === 'python' ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30' : 'text-slate-400 hover:text-slate-200'}`}
              >
                Python (telebot)
              </button>
            </div>

            <button
              onClick={handleCopy}
              className="bg-[#111114] hover:bg-white/5 border border-white/5 text-slate-300 hover:text-white px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span className="text-emerald-400">คัดลอกแล้ว!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 text-indigo-400" />
                  <span>คัดลอกโค้ด</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Code Content Container */}
        <div className="relative flex-1">
          <pre className="p-4 overflow-x-auto text-[11px] font-mono text-slate-300 bg-[#0A0A0B]/85 h-[280px] custom-scrollbar leading-relaxed">
            <code>{currentCode}</code>
          </pre>
        </div>
      </div>

      {/* Code-free Thai Deploy Instructions */}
      <div className="bg-[#16161A] border border-white/10 rounded-2xl p-6 shadow-sm">
        <h3 className="text-sm font-bold text-slate-200 mb-4 flex items-center gap-2 border-b border-white/5 pb-2">
          <Terminal className="w-4 h-4 text-indigo-400" />
          คู่มือการสร้างและเปิดใช้งานบอทสำหรับมือใหม่ (ทีละขั้นตอน)
        </h3>

        <div className="space-y-6">
          {/* Step 1 */}
          <div className="flex gap-4">
            <div className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 font-extrabold w-8 h-8 rounded-full flex items-center justify-center text-xs flex-shrink-0">
              1
            </div>
            <div className="space-y-1 flex-1">
              <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-indigo-400" />
                คุยกับ @BotFather เพื่อสร้างบอทฟรี
              </h4>
              <p className="text-[11px] text-gray-400 leading-relaxed">
                เข้าแอป Telegram แล้วค้นหาแชตไอดีพิมพ์ <strong className="text-indigo-400 font-semibold">@BotFather</strong> ซึ่งเป็นบัญชีทางการของ Telegram ในการควบคุมดูแลและสร้างบอทใหม่
              </p>
              <ul className="list-disc pl-4 text-[10px] text-gray-500 space-y-1 mt-1 leading-relaxed">
                <li>พิมพ์ส่งข้อความ <strong className="text-slate-300">/newbot</strong> เพื่อขอสร้างบอทใหม่</li>
                <li>ตั้งชื่อบอทของคุณ (เช่น <span className="italic text-gray-400">My Support Bot</span>)</li>
                <li>ตั้งชื่อยูสเซอร์เนมบอท โดยลงท้ายด้วยคำว่า <strong className="text-slate-300">_bot</strong> (เช่น <span className="italic text-gray-400">my_support_bot</span>)</li>
                <li>คุณจะได้รับข้อความต้อนรับพร้อมรหัสความปลอดภัยยาวๆ ที่เรียกว่า <strong className="text-indigo-400 font-semibold">HTTP API Token</strong> ให้คัดลอกรหัสนี้เก็บไว้</li>
              </ul>
            </div>
          </div>

          {/* Step 2 */}
          <div className="flex gap-4">
            <div className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 font-extrabold w-8 h-8 rounded-full flex items-center justify-center text-xs flex-shrink-0">
              2
            </div>
            <div className="space-y-1 flex-1">
              <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <PlusCircle className="w-4 h-4 text-indigo-400" />
                เชิ่อมต่อ Token และปรับแต่ง
              </h4>
              <p className="text-[11px] text-gray-400 leading-relaxed">
                นำรหัส Token ที่ได้จาก @BotFather ไปใส่ในช่อง <strong>"รหัส Bot Token"</strong> ในหัวข้อข้อมูลพื้นฐานของแอปนี้เพื่อเชื่อมระบบ
              </p>
            </div>
          </div>

          {/* Step 3 */}
          <div className="flex gap-4">
            <div className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 font-extrabold w-8 h-8 rounded-full flex items-center justify-center text-xs flex-shrink-0">
              3
            </div>
            <div className="space-y-1 flex-1">
              <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Play className="w-4 h-4 text-indigo-400" />
                วิธีรันบอททำงานบนเครื่องคอมพิวเตอร์ หรือบนคลาวด์ฟรี
              </h4>
              <p className="text-[11px] text-gray-400 leading-relaxed">
                คุณสามารถนำโค้ดที่คัดลอกจากด้านบนไปรันใช้งานได้ฟรีตลอด 24 ชั่วโมง โดยมีตัวเลือกยอดนิยมสำหรับคนไม่รู้โค้ดดังนี้:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
                <div className="bg-[#111114] p-3 rounded-xl border border-white/5">
                  <span className="text-[10px] font-bold text-slate-300 block mb-1">ตัวเลือก A: รันผ่านเว็บบนคลาวด์ Replit (แนะนำสำหรับคนไม่เขียนโค้ด)</span>
                  <p className="text-[9px] text-gray-500 leading-relaxed">
                    สมัครสมาชิกที่ <a href="https://replit.com" target="_blank" rel="noreferrer" className="text-indigo-400 underline hover:text-indigo-300">replit.com</a> ฟรี จากนั้นสร้างโปรเจกต์ (Repl) เลือกภาษา Node.js หรือ Python แล้ววางโค้ดที่คัดลอกจากเว็บนี้ลงในหน้าจอหลัก จากนั้นสร้างไฟล์ชื่อ <code className="bg-black/40 px-1 py-0.5 rounded text-rose-400 text-[8px] font-mono border border-white/5">.env</code> เพื่อกรอก Bot Token ของคุณ กดปุ่ม <span className="font-bold text-emerald-500">Run</span> บอทจะเริ่มทำงานทันที!
                  </p>
                </div>
                <div className="bg-[#111114] p-3 rounded-xl border border-white/5">
                  <span className="text-[10px] font-bold text-slate-300 block mb-1">ตัวเลือก B: รันผ่านคอมพิวเตอร์ตัวเอง (Local run)</span>
                  <p className="text-[9px] text-gray-500 leading-relaxed">
                    ติดตั้ง {lang === 'node' ? 'Node.js' : 'Python'} บนคอมพิวเตอร์ของคุณ จากนั้นนำโค้ดไปใส่ในไฟล์ {lang === 'node' ? 'index.js' : 'bot.py'} สร้างไฟล์ <code className="bg-black/40 px-1 py-0.5 rounded text-rose-400 text-[8px] font-mono border border-white/5">.env</code> บรรจุข้อมูล Token แล้วเปิด Terminal พิมพ์รันตามที่อธิบายไว้ในหัวโค้ด บอทจะทำหน้าที่ให้บริการจากคอมพิวเตอร์ของคุณทันที!
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Step 4 */}
          <div className="flex gap-4">
            <div className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 font-extrabold w-8 h-8 rounded-full flex items-center justify-center text-xs flex-shrink-0">
              4
            </div>
            <div className="space-y-1 flex-1">
              <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-indigo-400" />
                การแต่งตั้งสิทธิ์และเพิ่มบอทลงกลุ่มหรือแชนแนล
              </h4>
              <p className="text-[11px] text-gray-400 leading-relaxed">
                หากคุณต้องการนำบอทไปช่วยต้อนรับ คุมกลุ่ม หรือโพสต์แชนแนลข่าวสาร:
              </p>
              <ul className="list-disc pl-4 text-[10px] text-gray-500 space-y-1 leading-relaxed">
                <li>เปิดแชตกลุ่มหรือแชนแนลของคุณ</li>
                <li>ไปที่ตัวเลือกสมาชิก (Members) กดปุ่ม <strong className="text-slate-300">Add Member / Add Administrator</strong></li>
                <li>ค้นหาชื่อยูสเซอร์เนมบอทของคุณ และกดเพิ่มเข้ามาในฐานะผู้ดูแล (Administrator)</li>
                <li><strong>สำคัญมาก:</strong> บอทต้องการสิทธิ์ <strong className="text-indigo-400 font-semibold">Delete Messages</strong> (เพื่อลบลิงก์สแปม/คำหยาบ) และสิทธิ์ <strong className="text-indigo-400 font-semibold">Ban Users</strong> (เพื่อเตะคนออกจากกลุ่มเมื่อทำผิดกฎครบจำนวนครั้ง)</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
