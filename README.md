# 픽미유 · PickMeYou

[운영 사이트](https://pickmeyou.dayrvia.com)에서 룰렛, 이름 추첨, 주사위, 6/45 조합, 1~100 숫자 카드를 제공합니다. 참가자 명단과 추첨 결과는 브라우저에 저장됩니다.

## 개발과 검증

Node.js 22.12 이상에서 `npm ci`, `npm run build`, `npm test`를 순서대로 실행합니다. `npm run dev`는 정적 파일을 빌드하고 로컬 서버를 시작합니다. Chrome 또는 Edge가 설치된 환경에서 `TEST_URL`을 서버 주소로 지정하고 `npm run test:browser`와 `npm run test:a11y`를 실행합니다. 브라우저 경로는 `BROWSER_PATH`로 지정할 수 있습니다.

## 페이지와 업데이트

`npm run edit:copy`를 실행하고 터미널에 표시된 `/edit-copy` 주소를 열면 사이트 문구를 수정할 수 있습니다. 언어와 화면을 선택하거나 문구를 검색하세요. 저장하면 `site/copy-overrides.json`에 수정 내용이 기록되고 로컬 미리보기가 갱신됩니다. 운영 사이트에 적용하려면 이 파일을 포함해 빌드하고 배포하세요.

`site/routes.js`에 기능과 언어를 정의하고, `site/content/`에 기능 설명·사용법·FAQ를, `site/editorial.json`에 운영 페이지를 작성합니다. 빌드는 언어별 HTML, canonical, 상호 hreflang, 사이트맵, 공유 이미지와 robots를 함께 생성합니다.

`/{언어}/{기능}`이 공유 및 색인 주소입니다. 루트는 한국어 초기 HTML과 소유권 메타 태그를 제공하고, 브라우저에서 저장된 언어나 기본 언어로 연결합니다. 예전 `/numbers?game=cards&lang=fr-CA` 링크는 `/fr/cards`로 연결됩니다. 참가자 이름을 URL이나 분석 이벤트에 넣지 않습니다.

룰렛 주제는 `/ko/menu`, `/ko/cafe`, `/ko/choice`로, 추첨 명단은 `/ko/personal`, `/ko/group`, `/ko/team`, `/ko/speech`로 바로 열 수 있습니다. 다른 언어도 같은 경로를 사용합니다. 짧은 주소 `/team`은 브라우저에서 선택한 언어에 맞춰 이동합니다. 링크에는 편집한 명단이 포함되지 않습니다.

게임 코드는 모든 언어가 공유하며 해당 언어의 문구 파일만 불러옵니다. 빌드 결과에는 짧은 주소와 정적 자산을 포함한 업로드 파일 수, 전체 용량, 가장 큰 파일 크기가 표시됩니다. [Cloudflare Pages 무료 한도](https://developers.cloudflare.com/pages/platform/limits/)인 20,000개 또는 파일당 25 MiB를 넘으면 빌드가 중단됩니다.

## 국가별 검색어 조사

2026년 12월 7일에 조회한 대표 검색어입니다. 검색량은 각 시장의 월간 검색 횟수 추정치입니다. KD는 해당 국가의 자연검색 상위 결과에 진입하기 어려운 정도를 추정한 지표입니다. 같은 숫자라도 도구에 따라 산식과 등급이 다릅니다. 아래 난이도에는 광고 입찰 경쟁 지수를 사용하지 않았습니다.

| 시장 | 검색어 | 월간 검색량 | 자연검색 난이도와 자료 |
|---|---|---:|---|
| 미국 | online dice roller | 12,000 | 높음 · 78, [KWS Trends](https://www.kwstrends.com/keywords/us/dice-roller) |
| 미국 | random number generator 1 to 100 | 7,900 | 중간 · 45, [KWS Trends](https://www.kwstrends.com/keywords/us/random-number-generator) |
| 미국 | rolling dice | 8,100 | 낮음 · 28, [KWS Trends](https://www.kwstrends.com/keywords/us/dice-roller) |
| 영국 | random name picker | 9,900 | 높음 · 63, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=gb&input=random%20name%20picker) |
| 캐나다 | tirage au sort | 6,600 | 높음 · 34, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=ca&input=tirage%20au%20sort) |
| 캐나다 | random name picker | 5,400 | 높음 · 63, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=ca&input=random%20name%20picker) |
| 호주 | online dice roller | 1,600 | 매우 높음 · 73, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=au&input=online%20dice%20roller) |
| 한국 | 룰렛 돌리기 | 22,200 | 높음 · 64, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=kr&input=룰렛%20돌리기) |
| 한국 | 랜덤 숫자 뽑기 | 6,600 | 낮음 · 3, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=kr&input=랜덤%20숫자%20뽑기) |
| 한국 | 온라인 주사위 | 170 | 높음 · 71, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=kr&input=온라인%20주사위) |
| 한국 | 저메추 룰렛 | 구글 1,000 / 네이버 5천~1만 | 네이버는 8월 자료. 블로그 문서 경쟁 C, [블로키](https://blokey.co.kr/k/%EC%A0%80%EB%A9%94%EC%B6%94%2B%EB%A3%B0%EB%A0%9B) |
| 일본 | ルーレットメーカー | 1,600 | 높음 · 32, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=jp&input=ルーレットメーカー) |
| 독일 | Glücksrad online | 22,200 | 중간 · 15, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=de&input=Gl%C3%BCcksrad%20online) |
| 오스트리아 | Glücksrad online | 2,400 | 중간 · 16, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=at&input=Gl%C3%BCcksrad%20online) |
| 스위스 | Glücksrad online | 1,000 | 중간 · 38, [Semrush](https://www.semrush.com/free-tools/keyword-search-volume-checker/) |
| 스페인 | ruleta aleatoria | 301,000 | 높음 · 46, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=es&input=ruleta%20aleatoria) |
| 멕시코 | ruleta aleatoria | 165,000 | 높음 · 44, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=mx&input=ruleta%20aleatoria). [Semrush 9월 검색량](https://es.semrush.com/website/betmaster.com.mx/overview/) |
| 콜롬비아 | ruleta aleatoria | 90,500 | 높음 · 40, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=co&input=ruleta%20aleatoria). [Semrush 8월 검색량](https://www.semrush.com/website/codere.com.co/overview/) |
| 아르헨티나 | sorteo de nombres | 880 | 낮음 · 9, [AISEO](https://aiseo.ai/tools/keyword-volume-checker) |
| 프랑스 | roue de la chance | 110,000 | 중간 · 20, [Ahrefs](https://ahrefs.com/keyword-difficulty/?country=fr&input=roue%20de%20la%20chance) |
| 벨기에 | roue de la chance | 6,600 | 중간 · 44, [Semrush](https://www.semrush.com/free-tools/keyword-search-volume-checker/) |
| 브라질 | sorteio de nomes | 60,500 | 낮음 · 12, [AISEO](https://aiseo.ai/tools/keyword-volume-checker) |
| 포르투갈 | sorteio de nomes | 1,000 | 중간 · 48, [Semrush](https://www.semrush.com/free-tools/keyword-search-volume-checker/) |

영국·캐나다·호주·일본·독일·스페인·프랑스의 검색량은 KWS Trends의 Google Ads Keyword Planner 일괄 조회에서 확인했습니다. 국가를 선택하고 현지어 검색어를 입력했으며, 도구의 언어 설정은 영어로 고정됩니다. 오스트리아 검색량은 Semrush의 국가별 분포, 한국·브라질·아르헨티나의 Google 검색량은 AISEO의 DataForSEO 자료를 사용했습니다. 중남미의 스페인어 시장은 멕시코·콜롬비아·아르헨티나를 조사했습니다. [KWS 일괄 조회](https://www.kwstrends.com/google-ads-keyword-tool) · [Semrush 조회](https://www.semrush.com/free-tools/keyword-search-volume-checker/) · [AISEO 조회](https://aiseo.ai/tools/keyword-volume-checker)

검색 의도가 넓은 표현은 해당 기능의 제목에, 구체적인 사용법은 설명이나 FAQ에 반영했습니다. 영어 주사위는 제목에서 ‘Online dice roller’를 유지하고 FAQ에서 ‘rolling dice’로 같은 눈의 연속 출현을 설명합니다. 한국어 이름 추첨은 ‘발표 순서 뽑기’, 일본어 룰렛은 ‘二択ルーレット’, 스페인어 룰렛은 ‘ruleta de sí o no’를 다룹니다. 지역별 수요는 기존 7개 언어 URL에 반영했습니다.

## 운영

`npm run deploy`는 빌드와 정적 검사를 거쳐 Cloudflare Pages 프로젝트 `pickmeyou-static`에 업로드합니다. 실행 환경에 Pages 배포 권한이 있는 `CLOUDFLARE_API_TOKEN`을 설정합니다. 공개 주소는 기존 사용자 정의 도메인을 사용합니다. 이전 주소는 정적 페이지에서 브라우저가 언어와 게임을 확인해 새 주소로 이동합니다. 별도 데이터베이스는 없습니다. `site/headers.txt`가 해시 파일과 일반 파일의 캐시 정책을 정의합니다.

운영 도메인에서 하단의 ‘익명 방문 통계에 참여’를 선택하면 Cloudflare Web Analytics가 시작됩니다. 개인정보처리방침에서도 선택을 변경할 수 있습니다. 동의는 같은 브라우저의 언어와 페이지 간에 공유되며 DNT/GPC가 켜지면 수집을 중지합니다. 운영자는 Cloudflare에서 페이지 경로와 유입 사이트를, 검색엔진의 웹마스터 계정에서 검색어와 노출을 확인할 수 있습니다.

로컬 미리보기 방문은 운영 통계에서 제외됩니다. `npm run test:browser`는 운영 주소를 로컬 빌드로 연결한 독립 브라우저에서도 동의와 철회를 검증합니다. `CF_BEACON_FIXTURE`에 Cloudflare 공식 `beacon.min.js`의 로컬 경로를 지정하면 실제 비콘이 생성한 페이지 측정 요청까지 확인합니다. 테스트 브라우저 안에서 수집 요청을 가로채므로 대시보드에 테스트 방문이 쌓이지 않습니다.

빌드 시 AdSense 게시자 ID(`ca-pub-1260998752478544`, `ADSENSE_CLIENT`로 변경 가능)를 인증 메타 태그와 `ads.txt`에 반영합니다. 운영 도메인의 추첨 페이지에서만 자동 광고 스크립트를 불러옵니다. 리디렉션 중이거나 DNT/GPC가 켜져 있으면 건너뜁니다. AdSense에서 `dayrvia.com`의 승인 상태와 자동 광고 설정을 확인하고 ‘개인정보 보호 및 메시지’에서 지역별 동의 메시지를 설정하세요.

수동 광고를 쓰려면 `ADSENSE_SLOT`과 인증 CMP의 `CMP_SCRIPT_URL`을 함께 지정하세요. 이 경우 CMP에서 동의 신호를 받은 뒤 지정한 광고 단위를 요청합니다.

`GOOGLE_SITE_VERIFICATION`은 URL 접두어 속성용 선택 설정입니다. 기존 상위 도메인의 Google DNS 인증은 배포와 독립적입니다. 네이버·Bing 인증 태그는 초기 HTML에 있습니다. 관리 권한을 가진 계정에서 `https://pickmeyou.dayrvia.com/sitemap.xml`을 제출할 수 있습니다. 문의 주소는 운영사의 공개 연락처를 기본값으로 쓰고 `CONTACT_EMAIL`로 변경할 수 있습니다.

## 음원

박수는 Breviceps의 [Small applause](https://freesound.org/s/462362/), 주사위는 schoman3의 [Dice_Roll.mp3](https://freesound.org/s/506914/)를 사용합니다. 두 음원은 CC0입니다.
