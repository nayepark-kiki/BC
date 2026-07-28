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
const ILLUSTRATOR_APP_PATH = process.env.ILLUSTRATOR_APP_PATH || "/Applications/Adobe Illustrator 2025/Adobe Illustrator.app";
const ILLUSTRATOR_TEMPLATE_AI = process.env.ILLUSTRATOR_TEMPLATE_AI || "/Users/eunjeelee/Desktop/인쇄물/2026 명함/김용민.ai";
const ILLUSTRATOR_REPLACE_SCRIPT = path.join(__dirname, "tools", "illustrator-replace-save.jsx");
const ILLUSTRATOR_OUTLINE_SCRIPT = path.join(__dirname, "tools", "illustrator-copy-outline-lower.jsx");
const ILLUSTRATOR_DATA_PATH = path.join(OUTPUT_DIR, "illustrator-card-data.json");

const EMPLOYEE_FIELDS = ["name", "englishName", "emailLocal", "team", "title", "phone", "extension"];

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
  const required = ["name", "emailLocal", "team", "title", "phone", "extension"];
  const missing = required.filter((field) => !employee[field]);
  if (missing.length) return `${missing.join(", ")} 항목을 입력해주세요.`;
  if (!/^[^\s@]+$/.test(employee.emailLocal)) return "이메일은 @deepfine.com 앞부분만 입력해주세요.";
  return null;
}

function fullEmail(employee) {
  if (!employee.emailLocal) return "";
  if (employee.emailLocal.includes("@")) return employee.emailLocal;
  return `${employee.emailLocal}@deepfine.com`;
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
              emailLocal: "minji",
              team: "Brand",
              title: "Manager",
              phone: "010-1234-5678",
              extension: "070-1234-5678",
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

async function searchEmployeesByName(name, emailLocal = "") {
  const remote = await callGoogleSheet("searchEmployeesByName", { name, emailLocal });
  if (remote) return remote.employees || [];
  const store = await readStore();
  return store.employees.filter((employee) => {
    const nameMatches = normalize(employee.name) === normalize(name);
    const emailMatches = !emailLocal || normalize(employee.emailLocal) === normalize(emailLocal);
    return nameMatches && emailMatches;
  });
}

async function upsertEmployee(employee) {
  const remote = await callGoogleSheet("upsertEmployee", { employee });
  if (remote) return remote.employee;
  const store = await readStore();
  const now = new Date().toISOString();
  const index = store.employees.findIndex((item) => normalize(item.emailLocal) === normalize(employee.emailLocal));
  if (index >= 0) {
    store.employees[index] = { ...store.employees[index], ...employee, updatedAt: now };
  } else {
    store.employees.push({ id: crypto.randomUUID(), ...employee, createdAt: now, updatedAt: now });
  }
  await writeStore(store);
  return store.employees.find((item) => normalize(item.emailLocal) === normalize(employee.emailLocal));
}

async function appendRequest(request) {
  const remote = await callGoogleSheet("appendRequest", { request });
  if (remote) return remote.request;
  const store = await readStore();
  store.requests.push(request);
  await writeStore(store);
  return request;
}

function run(command, args, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ...env } });
    let stderr = "";
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr || `${command} exited with ${code}`));
    });
    child.on("error", reject);
  });
}

function safeFileName(value) {
  return String(value || "card").replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_");
}

async function runIllustratorScript(scriptPath) {
  await run("osascript", [
    "-e",
    `tell application id "com.adobe.illustrator" to do javascript file POSIX file "${scriptPath}"`
  ]);
}

async function generateIllustratorFiles(employee, requestId) {
  if (!existsSync(ILLUSTRATOR_TEMPLATE_AI)) throw new Error("Illustrator 명함 템플릿 AI 파일을 찾을 수 없습니다.");
  if (!existsSync(ILLUSTRATOR_APP_PATH)) throw new Error("Adobe Illustrator 앱을 찾을 수 없습니다.");

  const baseName = `${safeFileName(employee.emailLocal)}-${requestId}`;
  const editableAiPath = path.join(OUTPUT_DIR, `${baseName}.editable.ai`);
  const outlineAiPath = path.join(OUTPUT_DIR, `${baseName}.outline.ai`);
  const dataPath = path.join(OUTPUT_DIR, `${requestId}.json`);
  const data = {
    templateAi: ILLUSTRATOR_TEMPLATE_AI,
    outputAi: editableAiPath,
    editableAi: editableAiPath,
    outlineAi: outlineAiPath,
    ...employee
  };

  await writeFile(dataPath, JSON.stringify(data, null, 2));
  await writeFile(ILLUSTRATOR_DATA_PATH, JSON.stringify(data, null, 2));
  await run("open", ["-a", ILLUSTRATOR_APP_PATH]);
  await runIllustratorScript(ILLUSTRATOR_REPLACE_SCRIPT);
  await runIllustratorScript(ILLUSTRATOR_OUTLINE_SCRIPT);

  return {
    dataPath,
    editableAiPath,
    outlineAiPath,
    editableAiUrl: `/generated/${path.basename(editableAiPath)}`,
    outlineAiUrl: `/generated/${path.basename(outlineAiPath)}`
  };
}

async function sendSlackNotification({ employee, request }) {
  const publicBaseUrl = process.env.PUBLIC_BASE_URL || `http://${HOST}:${PORT}`;
  const text = [
    "*새 명함 신청이 접수되었습니다.*",
    `이름: ${employee.name}${employee.englishName ? ` / ${employee.englishName}` : ""}`,
    `팀/직함: ${employee.team} / ${employee.title}`,
    `이메일: ${fullEmail(employee)}`,
    `내선번호: ${employee.extension}`,
    `신청유형: ${request.type}`,
    `편집용 AI: ${publicBaseUrl}${request.editableAiUrl}`,
    `아웃라인 AI: ${publicBaseUrl}${request.outlineAiUrl}`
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
      const emailLocal = String(body.emailLocal || "").trim();
      if (!name) return json(res, 400, { error: "이름을 입력해주세요." });
      const employees = await searchEmployeesByName(name, emailLocal);
      return json(res, 200, { employees });
    }

    if (req.method === "POST" && req.url === "/api/submit") {
      const body = await readBody(req);
      const mode = body.mode === "existing" ? "existing" : "new";
      const employee = cleanEmployee(body.employee || {});
      const validationError = validateEmployee(employee);
      if (validationError) return json(res, 400, { error: validationError });

      const matches = await searchEmployeesByName(employee.name, employee.emailLocal);
      const previous = matches[0] || null;
      const savedEmployee = await upsertEmployee(employee);
      const requestId = crypto.randomUUID();
      const generated = await generateIllustratorFiles(savedEmployee, requestId);
      const request = {
        id: requestId,
        type: mode === "existing" && previous ? "기존 직원 명함 신청" : "신규 직원 명함 신청",
        employeeEmail: fullEmail(savedEmployee),
        quantity: Number(body.quantity || 1),
        memo: String(body.memo || "").trim(),
        changedFields: diffEmployee(previous, savedEmployee),
        pdfUrl: "",
        htmlUrl: "",
        editableAiUrl: generated.editableAiUrl,
        outlineAiUrl: generated.outlineAiUrl,
        status: "AI 생성 및 Slack 전달",
        createdAt: new Date().toISOString()
      };
      await appendRequest(request);
      const slack = await sendSlackNotification({ employee: savedEmployee, request });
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
