# 배포

GitHub Pages: `main` 브랜치 루트 → https://aiuser074.github.io/table-kit/

## 구성
- `index.html` — 목록
- `a1/`, `a2/` … — 앱 한 개씩 (`aN/index.html` 한 파일)
- `a1/r/`, `a2/r/` … — 낭독 대본 허브(`aN/r/index.html`). 목록(index.html)에 링크하지 않는다 — 설정서 뒤 「낭독 대본」 QR 1개로만 들어온다.
- `a3/` 괴도 에이프릴 — `a3/` = 도라쿠 역 조회 앱(목록에 링크 없음, 설정서 QR로만), `a3/e/` = 엔딩 리더 + 점수, `a3/r/` = 도입 낭독. 목록 A3 카드에는 「엔딩」·「낭독」 두 링크만.
- `a4/` 소녀는 S에 빠진다 — `a4/e/` = 엔딩 리더 + 채점(목록 A4 카드에 「엔딩」 링크), `a4/c/` = 코드 입력(목록에 링크 없음, 카드 QR로만), `a4/` = 작품 허브(도입 낭독 · 엔딩 버튼, 규칙서 QR, 목록 「도입」), `a4/s/` = ★ 확인(목록에 없음, 카드 QR + 코드로만). 빌드 `python3 -I /home/claude/shojo/web/build.py`, 시험 `python3 /home/claude/shojo/web/test/test_a4.py`
- `kit.json` — 사이트 공용 salt · PBKDF2 반복 수 (공개 정보)
- `tools/` — 빌드 도구 (`mmkit.py`, `site_loader.js`, `site_shell.html`, `inflate.js`, 낭독 허브 `mmhub.py` · `hub.js` · `hub.css`)
- `robots.txt`, `.nojekyll`

암호화: 데이터 전체 → JSON → raw deflate → AES-256-GCM.
키 = PBKDF2-SHA256(비밀번호, kit.json salt, 600,000회). 모든 앱이 같은 salt를 써서 한 기기에서 한 번 열면 다 열림.
**비밀번호는 저장소에 넣지 않는다.** 빌드 시 다음 순서로 읽음: 환경변수 `MMKIT_PW` → `~/.mmkit_pw` 또는 `/home/claude/.mmkit_pw` → 입력 프롬프트.

## 다시 빌드
```sh
python3 -I /home/claude/arthur/app/build_app.py --site /home/claude/table-kit/a1/index.html
python3 -I /home/claude/ajaku/app/build_app.py  --site /home/claude/table-kit/a2/index.html
```
```sh
python3 -I /home/claude/april/web/build.py   # a3 (괴도 에이프릴): a3/ 조회 앱 · a3/r/ 낭독 · a3/e/ 엔딩 — 설명 /home/claude/april/web/SPEC.md
```
(옵션 없이 실행하면 예전처럼 아티팩트용 `app/index.html`만 만든다. 아자는 이때 `app/data.json`도 새로 쓰므로 **아티팩트 빌드 → `--site`** 순서로.)
`--site`는 앱 페이지와 함께 **낭독 허브 `aN/r/index.html`** 도 만든다:
- 대본 = 그 작품 `build/reading_src.py`가 앱 `data.json`(앱이 쓰는 그 데이터)에서 뽑은 공개 본편 대본만(아서: 오프닝 / 아자: 도입 · 막간 ① · 막간 ② · 추리 발표 · 투표). 엔딩 · 개인 화면 없음.
- 같은 잠금(같은 salt · 같은 키 기억) — 앱이든 허브든 한 기기에서 한 번 열면 다 열린다.
- 만든 직후 `mmhub.verify_hub()`가 허브와 앱 페이지를 둘 다 복호화해 대본을 줄마다 대조(+ 앱 원문 글자 대조). 다르면 빌드 실패.
빌드 의존성: Python 3, Pillow, `cryptography`.

## 시험 (사이트판)
```sh
cd /home/claude/table-kit && python3 -m http.server 8765 --bind 127.0.0.1 &
export MM_PW="$(cat /home/claude/.mmkit_pw)" S=http://127.0.0.1:8765
MM_APP=$S/a1/ python3 /home/claude/arthur/app/test/smoke.py
MM_APP=$S/a1/ python3 /home/claude/arthur/app/test/test_games.py 200
MM_APP="$S/a2/?test=1" python3 /home/claude/ajaku/app/test/smoke.py
MM_APP="$S/a2/?test=1" python3 /home/claude/ajaku/app/test/test_resume.py
MM_APP="$S/a2/?test=1" python3 /home/claude/ajaku/app/test/test_fuzz.py 300
MM_SITE_FILE=/home/claude/table-kit/a2/index.html MM_APP="$S/a2/?test=1" python3 /home/claude/ajaku/app/test/test_graph.py
```
a3: `python3 /home/claude/april/web/test/test_a3.py` (조회 키 전부 · 기본 응답 300 · 동명 · 보상 1번 · 잠금 · 엔딩 입력 조합 전부 · 낭독 줄 대조 · 평문 유출)
잠금 흐름 점검(목록 · 비밀번호 화면 · 오답 거부 · 새로고침 유지 · 메뉴 「잠금」): `/home/claude/tk_verify/verify_site.py`
낭독 허브 점검(잠금 · 공용 잠금 · 목록 · 대본 줄 대조 · 내 캐릭터 · 글자 크기 · 내 다음 줄 · 위치 기억 · 가로 넘침 · 평문 유출 표본 100줄): `/home/claude/tk_verify/verify_hub.py`

## 낭독 허브 (aN/r/)
- 목록(여러 편) → 탭하면 같은 페이지에서 대본(`#키`). 「이어서 보기」 · 「● 최근」 = 이 기기에서 마지막으로 연 편. 한 편뿐이면(아서) 바로 대본.
- 대본: 머리 띠(작품 · 제목 · 가− 가+) · 「내 캐릭터」 칩 7개 + 「낭독」 역할 칩 · 앱과 같은 낭독 표시 · 줄마다 화자 색 띠 + 이름(지문은 회색 띠) · 오른쪽 아래 「내 다음 줄 ▼」.
- 기기에 기억(localStorage `mmhub-aN-*`): 내 캐릭터(모든 편 공통) · 글자 크기 · 편마다 읽던 자리 · 마지막 연 편.
- 인쇄본: 설정서 7권의 「낭독 대본」 QR 1개 → `<사이트>/aN/r/` (각 작품 `build/readings_qr.py`, `check.py`가 다시 읽어 대조).

## 배포
```sh
cd /home/claude/table-kit && git add -A && git commit -m "update" && git push origin main
```

## 새 앱 추가 (aN)
1. 그 앱의 `build_app.py`에 `--site` 분기 추가: `mmkit.build_site(out, payload=…, pub=…, arg=…, css=…, title=…, theme=…)`
   — `payload['code']`에 앱 JS, 비밀 데이터·그림은 전부 payload/pub 안에.
2. `index.html` 목록에 카드 한 줄 추가. (낭독 허브를 둘 때: `mmhub.build_hub(<aN>/r/index.html, …)` → `mmhub.verify_hub(…)` — a1·a2 의 `site_hub()` 참고. 허브는 목록에 넣지 않는다.)
3. 앱 저장 키(localStorage)는 앱마다 다른 이름을 쓸 것. `mmkit-k1`은 잠금 키 전용.
4. 공개 전 평문 검사: 작품 데이터의 특징적인 문장 몇 개를 `grep -r`로 찾아 0건인지 확인(낭독 허브는 `verify_hub.py`가 100줄 표본으로 검사).

## 비밀번호 / salt 바꾸기
`MMKIT_PW`(또는 `~/.mmkit_pw`)를 바꾸고 모든 앱 다시 빌드. salt 교체는 `kit.json` 삭제 후 다시 빌드
(기기에 기억된 잠금은 salt가 바뀌면 자동으로 풀리고 다시 묻는다).
