# 배포

GitHub Pages: `main` 브랜치 루트 → https://aiuser074.github.io/table-kit/

## 구성
- `index.html` — 목록
- `a1/`, `a2/` … — 앱 한 개씩 (`aN/index.html` 한 파일)
- `kit.json` — 사이트 공용 salt · PBKDF2 반복 수 (공개 정보)
- `tools/` — 빌드 도구 (`mmkit.py`, `site_loader.js`, `site_shell.html`, `inflate.js`)
- `robots.txt`, `.nojekyll`

암호화: 데이터 전체 → JSON → raw deflate → AES-256-GCM.
키 = PBKDF2-SHA256(비밀번호, kit.json salt, 600,000회). 모든 앱이 같은 salt를 써서 한 기기에서 한 번 열면 다 열림.
**비밀번호는 저장소에 넣지 않는다.** 빌드 시 다음 순서로 읽음: 환경변수 `MMKIT_PW` → `~/.mmkit_pw` 또는 `/home/claude/.mmkit_pw` → 입력 프롬프트.

## 다시 빌드
```sh
python3 -I /home/claude/arthur/app/build_app.py --site /home/claude/table-kit/a1/index.html
python3 -I /home/claude/ajaku/app/build_app.py  --site /home/claude/table-kit/a2/index.html
```
(옵션 없이 실행하면 예전처럼 아티팩트용 `app/index.html`만 만든다.)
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
잠금 흐름 점검(목록 · 비밀번호 화면 · 오답 거부 · 새로고침 유지 · 메뉴 「잠금」): `/home/claude/tk_verify/verify_site.py`

## 배포
```sh
cd /home/claude/table-kit && git add -A && git commit -m "update" && git push origin main
```

## 새 앱 추가 (aN)
1. 그 앱의 `build_app.py`에 `--site` 분기 추가: `mmkit.build_site(out, payload=…, pub=…, arg=…, css=…, title=…, theme=…)`
   — `payload['code']`에 앱 JS, 비밀 데이터·그림은 전부 payload/pub 안에.
2. `index.html` 목록에 카드 한 줄 추가.
3. 앱 저장 키(localStorage)는 앱마다 다른 이름을 쓸 것. `mmkit-k1`은 잠금 키 전용.
4. 공개 전 평문 검사: 작품 데이터의 특징적인 문장 몇 개를 `grep -r`로 찾아 0건인지 확인.

## 비밀번호 / salt 바꾸기
`MMKIT_PW`(또는 `~/.mmkit_pw`)를 바꾸고 모든 앱 다시 빌드. salt 교체는 `kit.json` 삭제 후 다시 빌드
(기기에 기억된 잠금은 salt가 바뀌면 자동으로 풀리고 다시 묻는다).
