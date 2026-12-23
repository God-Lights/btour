# btour

고척 스카이돔을 모티브로 만든 비공식 팬메이드 3D 야구 게임입니다. Three.js 경기장, 자유 탐험, 개인 연습, 3이닝 경기, 종합 랭킹, 멀티플레이 방과 관전을 지원합니다.

**[게임 실행](https://gocheok.officialgl.com) · [멀티플레이 지연 분석 및 재현](MULTIPLAYER.md)**

현재 배포본의 게임 소스 스냅샷입니다. GitHub에 커밋해도 운영 사이트에는 자동으로 반영되지 않습니다.

## 빌드 및 테스트

Node.js 24에서 확인했습니다. 클라이언트 라이브러리는 저장소에 포함되어 있습니다.

```sh
node build.mjs
node tests/auth.mjs
node tests/room.mjs
node tests/ai.mjs
node tests/single.mjs
node tests/login.mjs
node tests/ping.mjs 220
node tests/ping.mjs 300
```

전체 테스트는 `npm test`로 실행할 수 있습니다. 빌드 결과는 `dist/server/index.js`입니다. 운영 환경에서는 Workers 호환 런타임, `DB`라는 D1 바인딩, `ROOMS`라는 Durable Object 바인딩(클래스 `Room`)을 사용합니다. 설정 예시는 [wrangler.example.toml](wrangler.example.toml)입니다. 별도 환경에서는 빈 DB에 `drizzle/*.sql`을 번호 순서로 적용하세요. 테스트는 외부 계정이나 운영 DB 없이 실행됩니다.

## 멀티플레이 계정과 프로필

멀티플레이는 GL Account(account.officialgl.com)로 본인 확인을 하고, 서비스가 자체 세션과 프로필을 갖습니다.

- **로그인**: 버튼을 눌러야만 시작합니다. GL에 이미 로그인되어 있어도 자동으로 로그인되지 않습니다. 버튼 → `/auth/login`(일회용 state 쿠키 발급) → GL → `/auth/callback`에서 state를 검사하고 GL에 한 번 확인한 뒤 `btour_session` 쿠키(3일, HttpOnly)를 발급합니다. 사용자 식별자는 `user.id`입니다.
- **프로필**: 처음 로그인하면 닉네임(1~10자, 중복 불가·대소문자 무시), 등번호(0~99), 팀 컬러(8색)를 정해 가입합니다. 팀 컬러에 따라 유니폼(상의·소매·모자·가슴 번호)이 바뀌고 다른 플레이어에게도 같은 색으로 보입니다.
- **탈퇴**: 프로필 화면의 "탈퇴하기"가 프로필과 이 서비스의 모든 로그인을 삭제합니다. GL Account와 솔로 랭킹은 건드리지 않습니다. 로그아웃은 이 서비스의 세션만 지웁니다.
- **설정**: Worker 시크릿 `GL_ACCOUNT_KEY`, 선택 변수 `SERVICE_ORIGINS`(기본 `btour`·`gocheok`의 officialgl.com 주소), `ADMIN_USER_IDS`(서버 관리자 GL 계정 ID, 솔로 게임 사용 권한. 저장소에는 넣지 않고 GitHub 시크릿 `ADMIN_USER_ID`로 배포 때 Worker 시크릿에 등록). GL 쪽에 서비스 등록과 두 도메인 허용이 필요합니다. DB는 `drizzle/0006_profiles.sql`이 필요합니다.
- 솔로 게임은 기존 학번 로그인을 그대로 씁니다. 발표회에서 한 기기로 돌아가며 하는 것을 기준으로, 끝난 경기는 먼저 기기에 보관하고(`gocheokQueue`) 연결되면 `op:'record'`로 보냅니다. 같은 기록을 두 번 보내도 결과는 같습니다. 큰 순위 화면은 `순위 화면` 버튼이나 `/#board`로 엽니다(관리자만).

## CI와 배포

[ci.yml](.github/workflows/ci.yml)은 푸시마다 `npm test`를 실행하고 번들을 아티팩트로 올립니다. [deploy.yml](.github/workflows/deploy.yml)은 Actions 탭에서 수동으로만 실행되며, 시크릿 `CLOUDFLARE_API_TOKEN` 하나만 필요합니다. Worker 이름(`btour`), D1(`btour-db`), 계정 ID는 기본값이 들어 있고 같은 이름의 저장소 변수로 덮어쓸 수 있습니다.

## 주요 파일

| 파일 | 역할 |
|---|---|
| [client/game.mjs](client/game.mjs) | 경기장 생성, 물리, 입력, 멀티플레이 동기화 |
| [client/control.mjs](client/control.mjs) | 클라이언트와 서버의 공통 판정 로직 |
| [client/index.html](client/index.html) | HUD, 메뉴, 터치 UI |
| [worker.mjs](worker.mjs) | 로그인, 랭킹, 로비 목록, WebSocket 연결 인증 |
| [client/room.mjs](client/room.mjs) | 방 하나를 담당하는 Durable Object. 위치 릴레이, 경기 규칙, 관전. 싱글 모드는 같은 파일을 브라우저에서 실행 |
| [client/ai.mjs](client/ai.mjs) | 싱글 모드의 AI 상대와 브라우저 안 방 연결 |
| [drizzle](drizzle) | 테이블 생성 SQL |
| [build.mjs](build.mjs) | 정적 파일과 공통 모듈을 Worker로 묶는 스크립트 |

운영 데이터, 세션, 배포용 프로젝트 설정과 인증 정보는 포함하지 않았습니다. Three.js 및 글꼴 라이선스는 [client/LICENSE](client/LICENSE)와 [client/font-license.txt](client/font-license.txt)에 있습니다.
