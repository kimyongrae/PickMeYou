# 픽미유 · PickMeYou

[운영 사이트](https://pickmeyou.dayrvia.com)에서 룰렛, 이름 추첨, 주사위, 6/45 조합, 1~100 숫자 카드를 제공합니다. 참가자 명단과 추첨 결과는 브라우저에 저장됩니다.

## 개발과 검증

Node.js 22.12 이상에서 `npm ci`, `npm run build`, `npm test`를 순서대로 실행합니다. `npm run dev`는 정적 파일을 빌드하고 로컬 서버를 시작합니다. Chrome 또는 Edge가 설치된 환경에서 `TEST_URL`을 서버 주소로 지정하고 `npm run test:browser`와 `npm run test:a11y`를 실행합니다. 브라우저 경로는 `BROWSER_PATH`로 지정할 수 있습니다.

## 페이지와 업데이트

`site/routes.js`에 기능과 언어를 정의하고, `site/content/`에 기능 설명·사용법·FAQ를, `site/editorial.json`에 운영 페이지를 작성합니다. 빌드는 언어별 HTML, canonical, 상호 hreflang, 사이트맵, 공유 이미지, robots 및 RSS를 함께 생성합니다. RSS에 게시할 실제 변경사항은 고정된 발행일과 고유 ID를 사용해 `site/updates.json`에 기록합니다.

`/{언어}/{기능}`이 공유 및 색인 주소입니다. 루트는 한국어 초기 HTML과 소유권 메타 태그를 제공하고, 브라우저에서 저장된 언어나 기본 언어로 연결합니다. 예전 `/numbers?game=cards&lang=fr-CA` 링크는 `/fr/cards`로 연결됩니다. 참가자 이름을 URL이나 분석 이벤트에 넣지 않습니다.

## 운영

`npm run deploy`는 빌드와 정적 검사를 거쳐 Cloudflare Pages 프로젝트 `pickmeyou-static`에 업로드합니다. 실행 환경에 Pages 배포 권한이 있는 `CLOUDFLARE_API_TOKEN`을 설정합니다. 공개 주소는 기존 사용자 정의 도메인을 사용합니다. 이전 주소는 정적 페이지에서 브라우저가 언어와 게임을 확인해 새 주소로 이동합니다. 별도 데이터베이스는 없습니다. `site/headers.txt`가 해시 파일과 일반 파일의 캐시 정책을 정의합니다.

운영 사이트의 개인정보처리방침에서 선택한 방문자만 Cloudflare Web Analytics에 포함됩니다. 운영자는 Cloudflare Web Analytics에서 페이지 경로와 유입 사이트를, 검색엔진의 인증된 웹마스터 계정에서 검색어와 노출을 확인할 수 있습니다. 통계 동의는 철회할 수 있으며 브라우저의 DNT/GPC 설정도 존중합니다.

AdSense를 사용할 때는 승인된 `ADSENSE_CLIENT`, `ADSENSE_SLOT`, 게시자 사이트에 등록한 인증 CMP의 `CMP_SCRIPT_URL`을 빌드 환경에 함께 지정합니다. 광고 게재 전 대상 지역별 동의·선택 철회 메시지를 CMP에서 설정하고 개인정보처리방침을 운영 환경에 맞게 검토하세요. 설정 시 ads.txt와 크기가 예약된 광고 영역이 생기고 유효한 동의 신호가 있어야 광고를 요청합니다. AdSense 승인과 광고 노출은 별도 절차입니다.

`GOOGLE_SITE_VERIFICATION`은 URL 접두어 속성용 선택 설정입니다. 기존 상위 도메인의 Google DNS 인증은 배포와 독립적입니다. 네이버·Bing 인증 태그는 초기 HTML에 있습니다. 관리 권한을 가진 계정에서 `https://pickmeyou.dayrvia.com/sitemap.xml`을 제출할 수 있습니다. 문의 주소는 운영사의 공개 연락처를 기본값으로 쓰고 `CONTACT_EMAIL`로 변경할 수 있습니다.

## 음원

박수는 Breviceps의 [Small applause](https://freesound.org/s/462362/), 주사위는 schoman3의 [Dice_Roll.mp3](https://freesound.org/s/506914/)를 사용합니다. 두 음원은 CC0입니다.
