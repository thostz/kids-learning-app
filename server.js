// เซิร์ฟเวอร์เล็ก ๆ: เสิร์ฟไฟล์หน้าเว็บในโฟลเดอร์ public และมี API /api/check ให้ AI ตรวจคำตอบ
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkAnswer } from "./ai.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(here, "public");
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const MAX_BODY = 16 * 1024;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": MIME[".json"], "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function handleCheck(req, res) {
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch {
    return sendJson(res, 400, { error: "ข้อมูลไม่ถูกต้อง" });
  }
  const input = {
    kind: body.kind === "followup" ? "followup" : "main",
    grade: str(body.grade, 10),
    subject: str(body.subject, 60),
    question: str(body.question, 500),
    expected: str(body.expected, 500),
    answer: str(body.answer, 500),
    previousQuestion: str(body.previousQuestion, 500),
    previousAnswer: str(body.previousAnswer, 500),
  };
  if (!input.question || !input.answer) {
    return sendJson(res, 400, { error: "ต้องมีคำถามและคำตอบ" });
  }
  const result = await checkAnswer(input);
  sendJson(res, 200, result);
}

async function serveStatic(req, res) {
  const url = new URL(req.url, "http://localhost");
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith("/")) rel += "index.html";
  const filePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  try {
    const data = await fs.readFile(filePath);
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("ไม่พบหน้า");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/api/check") return await handleCheck(req, res);
    if (req.method === "GET" || req.method === "HEAD") return await serveStatic(req, res);
    res.writeHead(405);
    res.end();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) sendJson(res, 500, { error: "เกิดข้อผิดพลาด" });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`แอปพร้อมใช้งานที่ http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
});
