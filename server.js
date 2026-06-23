import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import crypto from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const DATA_DIR = path.join(__dirname, "data");
const OUTPUT_DIR = path.join(__dirname, "generated");
const STORE_PATH = path.join(DATA_DIR, "sheet-store.json");
const CHROME_PATH = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const EMPLOYEE_FIELDS = ["name", "englishName", "email", "team", "title", "phone", "address"];

function json(res, status, payload) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function cleanEmployee(input) {
  const employee = {};
  for (const field of EMPLOYEE_FIELDS) employee[field] = String(input[field] || "").trim();
  return employee;
}

function validateEmployee(employee) {
  const required = ["name", "email", "team", "title", "phone"];
  const missing = required.filter((field) => !employee[field]);
  if (missing.length) return `${missing.join(", ")} 항목을 입력해주세요.`;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(employee.email)) return "이메일 형식을 확인해주세요.";
  return null;
}

function diffEmployee(previous, next) {
  if (!previous) return [];
  return EMPLOYEE_FIELDS.filter((field) => normalize(previous[field]) !== normalize(next[field]));
}

async function ensureStore() {
  await mkdir(DATA_DIR, { recursive: true });
  await mkdir(OUTPUT_DIR, { recursive: true });
  if (!existsSync(STORE_PATH)) {
    await writeFile(
      STORE_PATH,
      JSON.stringify(
        {
          employees: [
            {
              id: crypto.randomUUID(),
              name: "김민지",
              englishName: "Minji Kim",
              email: "minji@example.com",
              team: "Brand",
              title: "Manager",
              phone: "010-1234-5678",
              address: "Seoul, Korea",
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            }
          ],
          requests: []
        },
        null,
        2
      )
    );
  }
}

async function readStore() {
  await ensureStore();
  return JSON.parse(await readFile(STORE_PATH, "utf8"));
}

async function writeStore(store) {
  await writeFile(STORE_PATH, JSON.stringify(store, null, 2));
}

async function callGoogleSheet(action, payload) {
  if (!process.env.GOOGLE_SHEET_WEBAPP_URL) return null;
  const response = await fetch(process.env.GOOGLE_SHEET_WEBAPP_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, payload, secret: process.env.GOOGLE_SHEET_WEBAPP_SECRET || "" })
  });
  if (!response.ok) throw new Error(`Google Sheet adapter failed: ${response.status}`);
  return response.json();
}

async function searchEmployeesByName(name, email = "") {
  const remote = await callGoogleSheet("searchEmployeesByName", { name, email });
  if (remote) return remote.employees || [];
  const store = await readStore();
  return store.employees.filter((employee) => {
    const nameMatches = normalize(employee.name) === normalize(name);
    const emailMatches = !email || normalize(employee.email) === normalize(email);
    return nameMatches && emailMatches;
  });
}

async function upsertEmployee(employee) {
  const remote = await callGoogleSheet("upsertEmployee", { employee });
  if (remote) return remote.employee;
  const store = await readStore();
  const now = new Date().toISOString();
  const index = store.employees.findIndex((item) => normalize(item.email) === normalize(employee.email));
  if (index >= 0) {
    store.employees[index] = { ...store.employees[index], ...employee, updatedAt: now };
  } else {
    store.employees.push({ id: crypto.randomUUID(), ...employee, createdAt: now, updatedAt: now });
  }
  await writeStore(store);
  return store.employees.find((item) => normalize(item.email) === normalize(employee.email));
}

async function appendRequest(request) {
  const remote = await callGoogleSheet("appendRequest", { request });
  if (remote) return remote.request;
  const store = await readStore();
  store.requests.push(request);
  await writeStore(store);
  return request;
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderCardHtml(employee, requestId) {
  const e = Object.fromEntries(Object.entries(employee).map(([key, value]) => [key, escapeHtml(value)]));
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>Business Card ${requestId}</title>
  <style>
    @page { size: 94mm 54mm; margin: 0; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      width: 94mm;
      height: 54mm;
      font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", Arial, sans-serif;
      color: #111;
      background: white;
    }
    .bleed {
      position: relative;
      width: 94mm;
      height: 54mm;
      padding: 7mm;
      border: 0.25pt solid transparent;
    }
    .brand {
      position: absolute;
      top: 7mm;
      left: 7mm;
      font-size: 12pt;
      font-weight: 800;
      letter-spacing: 0;
    }
    .name {
      position: absolute;
      left: 7mm;
      top: 22mm;
      font-size: 13pt;
      font-weight: 800;
      white-space: nowrap;
    }
    .english {
      margin-left: 2.5mm;
      font-size: 7pt;
      font-weight: 500;
      color: #555;
    }
    .meta {
      position: absolute;
      left: 7mm;
      top: 29mm;
      max-width: 38mm;
      font-size: 7.5pt;
      line-height: 1.45;
      color: #333;
    }
    .contact {
      position: absolute;
      right: 7mm;
      bottom: 7mm;
      width: 37mm;
      font-size: 6.7pt;
      line-height: 1.45;
      text-align: right;
      color: #333;
      word-break: break-word;
    }
    .rule {
      position: absolute;
      left: 7mm;
      right: 7mm;
      bottom: 18mm;
      height: 0.35pt;
      background: #111;
      opacity: 0.18;
    }
  </style>
</head>
<body>
  <main class="bleed">
    <div class="brand">BC</div>
    <div class="name">${e.name}<span class="english">${e.englishName}</span></div>
    <div class="meta">${e.team}<br />${e.title}</div>
    <div class="rule"></div>
    <div class="contact">${e.phone}<br />${e.email}<br />${e.address}</div>
  </main>
</body>
</html>`;
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr || `${command} exited with ${code}`));
    });
    child.on("error", reject);
  });
}

async function generatePdf(employee, requestId) {
  const htmlPath = path.join(OUTPUT_DIR, `${requestId}.html`);
  const pdfPath = path.join(OUTPUT_DIR, `${requestId}.pdf`);
  await writeFile(htmlPath, renderCardHtml(employee, requestId));
  if (!existsSync(CHROME_PATH)) throw new Error("Chrome을 찾을 수 없어 PDF를 생성하지 못했습니다.");
  await run(CHROME_PATH, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    `--print-to-pdf=${pdfPath}`,
    "--print-to-pdf-no-header",
    `file://${htmlPath}`
  ]);
  return { htmlPath, pdfPath, htmlUrl: `/generated/${requestId}.html`, pdfUrl: `/generated/${requestId}.pdf` };
}

async function sendSlackNotification({ employee, request, pdfUrl }) {
  const publicBaseUrl = process.env.PUBLIC_BASE_URL || `http://${HOST}:${PORT}`;
  const text = [
    "*새 명함 신청이 접수되었습니다.*",
    `이름: ${employee.name}${employee.englishName ? ` / ${employee.englishName}` : ""}`,
    `팀/직함: ${employee.team} / ${employee.title}`,
    `이메일: ${employee.email}`,
    `신청유형: ${request.type}`,
    `PDF: ${publicBaseUrl}${pdfUrl}`
  ].join("\n");

  if (!process.env.SLACK_WEBHOOK_URL) {
    await writeFile(path.join(OUTPUT_DIR, `${request.id}.slack.txt`), text);
    return { sent: false, reason: "SLACK_WEBHOOK_URL is not configured" };
  }

  const response = await fetch(process.env.SLACK_WEBHOOK_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text })
  });
  if (!response.ok) throw new Error(`Slack notification failed: ${response.status}`);
  return { sent: true };
}

async function handleApi(req, res) {
  try {
    if (req.method === "POST" && req.url === "/api/search") {
      const body = await readBody(req);
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim();
      if (!name) return json(res, 400, { error: "이름을 입력해주세요." });
      const employees = await searchEmployeesByName(name, email);
      return json(res, 200, { employees });
    }

    if (req.method === "POST" && req.url === "/api/submit") {
      const body = await readBody(req);
      const mode = body.mode === "existing" ? "existing" : "new";
      const employee = cleanEmployee(body.employee || {});
      const validationError = validateEmployee(employee);
      if (validationError) return json(res, 400, { error: validationError });

      const matches = await searchEmployeesByName(employee.name, employee.email);
      const previous = matches[0] || null;
      const savedEmployee = await upsertEmployee(employee);
      const requestId = crypto.randomUUID();
      const generated = await generatePdf(savedEmployee, requestId);
      const request = {
        id: requestId,
        type: mode === "existing" && previous ? "기존 직원 명함 신청" : "신규 직원 명함 신청",
        employeeEmail: savedEmployee.email,
        quantity: Number(body.quantity || 1),
        memo: String(body.memo || "").trim(),
        changedFields: diffEmployee(previous, savedEmployee),
        pdfUrl: generated.pdfUrl,
        htmlUrl: generated.htmlUrl,
        status: "PDF 생성 및 Slack 전달",
        createdAt: new Date().toISOString()
      };
      await appendRequest(request);
      const slack = await sendSlackNotification({ employee: savedEmployee, request, pdfUrl: generated.pdfUrl });
      return json(res, 200, { employee: savedEmployee, request, slack });
    }

    json(res, 404, { error: "Not found" });
  } catch (error) {
    console.error(error);
    json(res, 500, { error: error.message || "서버 오류가 발생했습니다." });
  }
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  const baseDir = url.pathname.startsWith("/generated/") ? OUTPUT_DIR : path.join(__dirname, "public");
  const relative = url.pathname.startsWith("/generated/")
    ? url.pathname.replace("/generated/", "")
    : url.pathname === "/"
      ? "index.html"
      : url.pathname.slice(1);
  const filePath = path.normalize(path.join(baseDir, relative));
  if (!filePath.startsWith(baseDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  try {
    const content = await readFile(filePath);
    const ext = path.extname(filePath);
    const type = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "application/javascript; charset=utf-8",
      ".pdf": "application/pdf"
    }[ext] || "application/octet-stream";
    res.writeHead(200, { "content-type": type });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}

const server = createServer((req, res) => {
  if (req.url?.startsWith("/api/")) handleApi(req, res);
  else serveStatic(req, res);
});

await ensureStore();
server.listen(PORT, HOST, () => {
  console.log(`Business card automation running at http://${HOST}:${PORT}`);
});
