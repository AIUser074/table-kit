# -*- coding: utf-8 -*-
"""낭독 대본 허브(aN/r/) — 진행 앱과 같은 잠금(같은 salt · 같은 키 기억)으로 공개 본편 낭독 대본을 폰에서 읽는 쪽.

각 작품의 app/build_app.py --site 가 앱 쪽을 만든 뒤 build_hub() → verify_hub() 순으로 부른다.
대본 데이터는 작품 build/reading_src.py 가 앱 data.json(앱이 쓰는 그 데이터)에서 뽑는다 — 내용 원본은 하나.
verify_hub(): 만든 허브와 만든 앱 페이지를 둘 다 복호화해, 앱 묶음에서 다시 뽑은 대본과 허브 대본을 줄마다 대조한다(다르면 SystemExit).
"""
import os, json
import mmkit

HERE = os.path.dirname(os.path.abspath(__file__))


def build_hub(out_path, *, kit, work, items, chars, roles, role_col, alias, legend, theme, md, skip_first_h, center_h):
    R = {"kit": kit, "work": work, "items": items, "chars": chars, "roles": roles, "roleCol": role_col,
         "alias": alias, "legend": legend, "theme": theme, "md": md, "skipFirstH": skip_first_h, "centerH": center_h}
    payload = {"R": R, "code": open(os.path.join(HERE, "hub.js"), encoding="utf-8").read()}
    css = open(os.path.join(HERE, "hub.css"), encoding="utf-8").read()
    return mmkit.build_site(out_path, payload=payload, pub={}, arg="PUB", css=css,
                            title=f"{work} · 낭독 대본", theme=theme["bg"], back="../../")


def _cmp(a, b):
    """두 대본 줄 목록 비교 → 첫 차이 설명(같으면 None)"""
    for i in range(max(len(a), len(b))):
        x = a[i] if i < len(a) else None
        y = b[i] if i < len(b) else None
        if x != y: return f"{i + 1}번째 줄 다름 (허브 {json.dumps(x, ensure_ascii=False)[:60]}… / 앱 {json.dumps(y, ensure_ascii=False)[:60]}…)"
    return None


def verify_hub(hub_path, app_path, RS, data_on_disk=None):
    """RS = 작품 reading_src 모듈. 허브 대본 == 앱 페이지 묶음(D)에서 뽑은 대본(줄마다) · 앱 원문 글자 그대로인지."""
    H = mmkit.unseal_html(open(hub_path, encoding="utf-8").read())["R"]
    A = mmkit.unseal_html(open(app_path, encoding="utf-8").read())["D"]
    want = RS.items(A)
    bad = []
    if [x["key"] for x in H["items"]] != [x["key"] for x in want]: bad.append(f"대본 목록 다름 {[x['key'] for x in H['items']]}")
    nline = 0
    for h, w in zip(H["items"], want):
        if h["title"] != w["title"]: bad.append(f"{w['key']} 제목 다름")
        d = _cmp(h["lines"], w["lines"])
        if d: bad.append(f"{w['key']}: {d}")
        if RS.hub_text(h["lines"]) != RS.raw_text(A, w["key"]): bad.append(f"{w['key']}: 앱 원문 글자와 다름")
        nline += len(h["lines"])
    if data_on_disk is not None and RS.items(data_on_disk) != want: bad.append("app/data.json 과 앱 페이지 묶음의 대본이 다름(앱 다시 빌드 필요)")
    if bad:
        raise SystemExit("낭독 허브 ≠ 앱 대본:\n  " + "\n  ".join(bad))
    print(f"hub check OK: {len(want)}편 · {nline}줄 — 앱 대본과 줄마다 같음")
    return True
