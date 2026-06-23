# 명함 신청 자동화 MVP

웹에서 이름으로 직원을 조회하고, 기존 직원이면 명함 신청 이력을 기록하며, 신규 직원이면 직원정보와 신청 이력을 함께 저장한 뒤 PDF를 생성해 Slack으로 전달하는 MVP입니다.

## 실행

```bash
npm start
```

브라우저에서 `http://localhost:3000`을 엽니다.

## 흐름

1. 신청자가 웹에서 이름 입력
2. 직원정보에서 이름 검색
3. 동명이인이 있으면 이메일을 추가 입력해 보조 검색
4. 기존 직원이면 확인 얼럿 후 명함 신청 이력 기록
5. 신규 직원이면 입력 폼을 노출하고 직원정보/신청 이력에 동시 기록
6. Chrome headless로 인쇄용 PDF 생성
7. Slack Webhook이 있으면 의진님 채널로 전달

## 운영 연결

로컬 개발에서는 `data/sheet-store.json`을 Google Sheet처럼 사용합니다.

운영에서 Google Sheet를 쓰려면:

1. Google Sheet를 만들고 Apps Script에 `google-apps-script.js` 내용을 붙여넣습니다.
2. 웹앱으로 배포합니다.
3. 서버 환경변수에 아래 값을 설정합니다.

```bash
GOOGLE_SHEET_WEBAPP_URL="https://script.google.com/macros/s/..."
GOOGLE_SHEET_WEBAPP_SECRET="원하는-비밀값"
SLACK_WEBHOOK_URL="https://hooks.slack.com/services/..."
PUBLIC_BASE_URL="https://명함앱주소"
npm start
```

Apps Script에도 Script Property `WEBAPP_SECRET`을 같은 값으로 넣으면 외부 오남용을 줄일 수 있습니다.

## 템플릿 교체

현재 명함 PDF는 `server.js`의 `renderCardHtml()`에 있는 임시 BC 템플릿입니다. 기존 Illustrator 명함 파일에서 인쇄소용 PDF를 export한 뒤, 그 PDF 기준으로 크기, 로고, 폰트, 텍스트 위치를 이 HTML/CSS에 반영하면 됩니다.
