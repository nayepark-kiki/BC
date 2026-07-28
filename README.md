# 명함 신청 자동화 MVP

웹에서 이름으로 직원을 조회하고, 기존 직원이면 명함 신청 이력을 기록하며, 신규 직원이면 직원정보와 신청 이력을 함께 저장한 뒤 Illustrator 명함 AI 파일을 생성해 Slack으로 전달하는 MVP입니다.

## 실행

```bash
npm start
```

브라우저에서 `http://localhost:3000`을 엽니다.

## 흐름

1. 신청자가 웹에서 이름 입력
2. 직원정보에서 이름 검색
3. 동명이인이 있으면 이메일 아이디를 추가 입력해 보조 검색
4. 기존 직원이면 확인 얼럿 후 명함 신청 이력 기록
5. 신규 직원이면 입력 폼을 노출하고 직원정보/신청 이력에 동시 기록
6. Illustrator 원본 AI 템플릿에서 직원별 텍스트를 교체
7. 하단 `Font Outline 적용` 영역의 기존 텍스트 아웃라인을 새 정보로 재생성
8. Slack Webhook이 있으면 의진님 채널로 전달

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

## 직원정보 필드

Google Sheet의 `직원정보` 탭은 아래 헤더를 사용합니다.

```text
id | name | englishName | emailLocal | team | title | phone | extension | createdAt | updatedAt
```

`emailLocal`에는 `@deepfine.com` 앞부분만 입력합니다. 예를 들어 `yongmin@deepfine.com`이면 `yongmin`만 입력합니다.

## Illustrator 템플릿

현재 명함 생성은 `/Users/eunjeelee/Desktop/인쇄물/2026 명함/김용민.ai`를 원본으로 사용합니다. 서버는 Illustrator를 열어 상단 편집용 텍스트를 교체하고, 하단 `Font Outline 적용` 영역의 기존 아웃라인 텍스트를 삭제한 뒤 새 텍스트 복사본만 outline 처리한 AI 파일을 만듭니다.

생성 결과는 요청마다 두 파일로 저장됩니다.

```text
*.editable.ai  # 상단 텍스트 편집 가능
*.outline.ai   # 하단 아웃라인 영역 재생성
```

Git 테스트용 문서 업데이트입니다.
