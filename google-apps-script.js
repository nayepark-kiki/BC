const SHEET_NAMES = {
  employees: "직원정보",
  requests: "명함신청"
};

const EMPLOYEE_HEADERS = ["id", "name", "englishName", "email", "team", "title", "phone", "address", "createdAt", "updatedAt"];
const REQUEST_HEADERS = ["id", "type", "employeeEmail", "quantity", "memo", "changedFields", "pdfUrl", "htmlUrl", "status", "createdAt"];

function doPost(event) {
  const body = JSON.parse(event.postData.contents || "{}");
  if (PropertiesService.getScriptProperties().getProperty("WEBAPP_SECRET") && body.secret !== PropertiesService.getScriptProperties().getProperty("WEBAPP_SECRET")) {
    return json({ error: "Unauthorized" }, 401);
  }

  if (body.action === "searchEmployeesByName") {
    const employees = readObjects(SHEET_NAMES.employees, EMPLOYEE_HEADERS).filter((employee) => {
      const nameMatches = norm(employee.name) === norm(body.payload.name);
      const emailMatches = !body.payload.email || norm(employee.email) === norm(body.payload.email);
      return nameMatches && emailMatches;
    });
    return json({ employees });
  }

  if (body.action === "upsertEmployee") {
    const employee = upsertObject(SHEET_NAMES.employees, EMPLOYEE_HEADERS, body.payload.employee, "email");
    return json({ employee });
  }

  if (body.action === "appendRequest") {
    const request = body.payload.request;
    request.changedFields = Array.isArray(request.changedFields) ? request.changedFields.join(",") : request.changedFields;
    appendObject(SHEET_NAMES.requests, REQUEST_HEADERS, request);
    return json({ request: body.payload.request });
  }

  return json({ error: "Unknown action" }, 400);
}

function norm(value) {
  return String(value || "").trim().toLowerCase();
}

function json(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function sheet(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let target = ss.getSheetByName(name);
  if (!target) target = ss.insertSheet(name);
  if (target.getLastRow() === 0) target.appendRow(headers);
  return target;
}

function readObjects(name, headers) {
  const target = sheet(name, headers);
  const values = target.getDataRange().getValues();
  return values.slice(1).map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index] || ""])));
}

function appendObject(name, headers, object) {
  const target = sheet(name, headers);
  target.appendRow(headers.map((header) => object[header] || ""));
}

function upsertObject(name, headers, object, key) {
  const target = sheet(name, headers);
  const values = target.getDataRange().getValues();
  const now = new Date().toISOString();
  const rowIndex = values.findIndex((row, index) => index > 0 && norm(row[headers.indexOf(key)]) === norm(object[key]));
  const next = Object.assign({}, object, { id: object.id || Utilities.getUuid(), updatedAt: now });
  if (!next.createdAt) next.createdAt = now;
  const row = headers.map((header) => next[header] || "");
  if (rowIndex >= 0) {
    const existing = Object.fromEntries(headers.map((header, index) => [header, values[rowIndex][index] || ""]));
    next.id = existing.id || next.id;
    next.createdAt = existing.createdAt || next.createdAt;
    target.getRange(rowIndex + 1, 1, 1, headers.length).setValues([headers.map((header) => next[header] || "")]);
  } else {
    target.appendRow(row);
  }
  return next;
}
