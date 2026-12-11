# Burning Front

턴제 헥스 전술 게임 (모바일 가로 화면, HTML 한 파일). 턴·전투 방식은 Burning Bridges, 유닛·무기 특성은 CoH3를 참고합니다.

## 지금 상태
- `legacy/` — 지금까지 플레이하던 v214 게임. 그대로 보존(동결)하고, 새 코드가 같은 수치를 내는지 비교하는 기준으로 씁니다.
  빌드: `node legacy/build.js` → `legacy/dist/burning_front_v214.html`
- `src/` — 처음부터 다시 쓰는 새 코드. 시스템마다 폴더 하나, 세 계층으로 나뉩니다.
- `data/` — 숫자·이름 데이터(JSON). 코드와 분리되어 있어 밸런스 조정은 데이터만 고치면 됩니다.

## 내 컴퓨터에서 최신 버전 실행하기
필요한 것: [Node.js](https://nodejs.org) 20 이상(설치 외 다른 패키지는 필요 없음)과 git. 최신 작업은 `main`이 아니라
`claude/quirky-meitner-j1qzka` 브랜치에 있습니다.

```bash
git clone https://github.com/thomaslsh633/Burning-Front.git
cd Burning-Front
git checkout claude/quirky-meitner-j1qzka
node tools/greybox/serve.js 8080
```

브라우저에서 `http://localhost:8080/game.html` 을 엽니다(파일을 직접 더블클릭하면 데이터를 못 읽으므로 반드시 서버로).
- 이미 받아 둔 폴더를 최신으로: `git pull` 후 서버를 다시 켜고, 브라우저에서 새로고침(Ctrl+Shift+R / ⌘+Shift+R).
- 같은 Wi-Fi의 휴대폰: 컴퓨터 IP로 `http://<컴퓨터 IP>:8080/game.html`.
- 바로 전투: `game.html?map=test32&ai=red` (빨강을 컴퓨터가 조종), 미션은 `?mission=<id>`, 그 밖에 `blue`·`red`(진영), `seed`.
- 배포용 묶음: `npm run build:web` → `dist/web` (`node tools/greybox/serve.js 8080 dist/web`).
- PC 키: Space 턴 종료, Tab 다음 유닛, A 공격, Z 되돌리기, Q/E 회전, +/- 확대, Esc 뒤로.

## 구조 (자세한 내용: `docs/ARCHITECTURE.md`, 점검 결과: `docs/architecture-audit.md`)
| 계층 | 폴더 | 하는 일 |
| --- | --- | --- |
| 입력/표현 | `src/presentation/` | 입력(input), 입력 해석(controller), 그리기(render), 애니메이션, UI, 사운드 |
| 게임 로직 | `src/logic/` | 상태(state, store), 명령, 규칙 시스템(이동·시야·전투·점령·경제·건설·스킬·턴·승리), AI |
| 데이터/서비스 | `src/services/` | 데이터 로딩, 에셋 관리, 저장/불러오기, 저장소, 난수, 시간, 텍스트(i18n) |
| 연결 | `src/app/` | 부팅, 각 계층 연결, 화면 흐름 |

각 폴더의 `README.md`에 그 시스템이 맡는 일과 하면 안 되는 일이 적혀 있습니다.

## 확인 명령
- `npm run check` — 계층 규칙 검사 (로직이 화면·시간·무작위를 직접 쓰지 않는지, 시스템 사이 순환 import가 없는지 등)
- `npm test` — 테스트 실행
