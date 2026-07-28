const searchForm = document.querySelector("#searchForm");
const detailForm = document.querySelector("#detailForm");
const matches = document.querySelector("#matches");
const statusBox = document.querySelector("#status");
const emailLookupLabel = document.querySelector("#emailLookupLabel");
const emailLookupInput = document.querySelector("#emailLookupInput");
const nameInput = document.querySelector("#nameInput");
const modeInput = document.querySelector("#mode");

function setStatus(message, type = "") {
  statusBox.textContent = message;
  statusBox.className = `status ${type}`.trim();
}

function fillForm(employee, mode) {
  modeInput.value = mode;
  for (const [key, value] of Object.entries(employee)) {
    const field = detailForm.elements[key];
    if (field) field.value = value || "";
  }
  detailForm.classList.remove("hidden");
}

function employeeFromNameOnly() {
  return {
    name: nameInput.value.trim(),
    englishName: "",
    emailLocal: emailLookupInput.value.trim(),
    team: "",
    title: "",
    phone: "",
    extension: ""
  };
}

function renderMatches(employees) {
  matches.innerHTML = "";
  matches.classList.remove("hidden");

  for (const employee of employees) {
    const item = document.createElement("article");
    item.className = "match";
    item.innerHTML = `
      <div>
        <strong>${employee.name} ${employee.englishName ? `/ ${employee.englishName}` : ""}</strong>
        <span>${employee.team || "-"} · ${employee.title || "-"}</span>
        <span>${employee.emailLocal ? `${employee.emailLocal}@deepfine.com` : "-"} · ${employee.phone || "-"}</span>
      </div>
      <button type="button">이 정보로 신청</button>
    `;
    item.querySelector("button").addEventListener("click", () => {
      const ok = window.confirm(`${employee.name}님의 기존 정보로 명함을 신청할까요?`);
      if (!ok) return;
      fillForm(employee, "existing");
      setStatus("기존 정보가 입력되었습니다. 필요하면 수정한 뒤 AI를 생성하세요.");
    });
    matches.appendChild(item);
  }
}

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "요청 처리 중 오류가 발생했습니다.");
  return data;
}

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = searchForm.querySelector("button");
  submit.disabled = true;
  detailForm.classList.add("hidden");
  matches.classList.add("hidden");
  matches.innerHTML = "";
  setStatus("직원 정보를 조회하고 있습니다.");

  try {
    const name = nameInput.value.trim();
    const emailLocal = emailLookupInput.value.trim();
    const data = await postJson("/api/search", { name, emailLocal });

    if (data.employees.length === 1) {
      renderMatches(data.employees);
      emailLookupLabel.classList.add("hidden");
      setStatus("일치하는 직원이 있습니다. 기존 정보로 신청할 수 있습니다.");
    } else if (data.employees.length > 1) {
      renderMatches(data.employees);
      emailLookupLabel.classList.remove("hidden");
      setStatus("동명이인이 있습니다. 이메일을 입력해 다시 조회하거나 아래 목록에서 선택하세요.", "warn");
    } else {
      emailLookupLabel.classList.remove("hidden");
      fillForm(employeeFromNameOnly(), "new");
      setStatus("일치하는 직원 정보가 없습니다. 신규 명함 정보를 입력해주세요.", "warn");
    }
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    submit.disabled = false;
  }
});

detailForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = detailForm.querySelector("button");
  submit.disabled = true;
  setStatus("Illustrator로 명함 AI를 생성하고 Slack 알림을 준비하고 있습니다.");

  try {
    const formData = new FormData(detailForm);
    const employee = Object.fromEntries(["name", "englishName", "emailLocal", "team", "title", "phone", "extension"].map((key) => [key, formData.get(key)]));
    const data = await postJson("/api/submit", {
      mode: modeInput.value,
      employee,
      quantity: formData.get("quantity"),
      memo: formData.get("memo")
    });
    const slackMessage = data.slack.sent ? "Slack으로 전달되었습니다." : "Slack Webhook 미설정으로 알림 내용이 파일로 저장되었습니다.";
    setStatus(`완료되었습니다. ${slackMessage} 아웃라인 AI: ${data.request.outlineAiUrl}`);
    window.open(data.request.outlineAiUrl, "_blank", "noopener");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    submit.disabled = false;
  }
});
