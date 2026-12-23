# -*- coding: utf-8 -*-
"""Site build kit: seal an app payload with AES-256-GCM (key = PBKDF2-SHA256(password, salt)) and
write a self-contained page that asks for the password before decrypting.

The password is never stored in this repository. It is read from, in order:
  1) env MMKIT_PW   2) file ~/.mmkit_pw or /home/claude/.mmkit_pw   3) interactive prompt
"""
import base64, hashlib, json, os, secrets, zlib

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
CFG_PATH = os.path.join(SITE, "kit.json")          # public: salt + iteration count only
ITER = 600_000


def b64(b): return base64.b64encode(b).decode("ascii")


def load_cfg(new_salt=False):
    """Site-wide salt (shared by every app, so one unlock per device covers all apps)."""
    if os.path.exists(CFG_PATH) and not new_salt:
        c = json.load(open(CFG_PATH, encoding="utf-8"))
        if c.get("iter", 0) >= ITER and len(base64.b64decode(c["salt"])) >= 16:
            return c
    c = {"salt": b64(secrets.token_bytes(16)), "iter": ITER}
    json.dump(c, open(CFG_PATH, "w", encoding="utf-8"), indent=1)
    return c


def password():
    pw = os.environ.get("MMKIT_PW")
    if pw: return pw
    for p in (os.path.expanduser("~/.mmkit_pw"), "/home/claude/.mmkit_pw"):
        if os.path.exists(p):
            pw = open(p, encoding="utf-8").read().strip()
            if pw: return pw
    import getpass
    return getpass.getpass("site password: ")


def derive(pw, cfg):
    return hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), base64.b64decode(cfg["salt"]), cfg["iter"], 32)


def seal(obj, key):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    raw = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    co = zlib.compressobj(9, zlib.DEFLATED, -15)
    z = co.compress(raw) + co.flush()
    iv = secrets.token_bytes(12)
    return b64(iv), b64(AESGCM(key).encrypt(iv, z, None))


def unseal_html(html, pw=None):
    """Decrypt a built site page back to its payload (used by tests)."""
    import re
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    m = re.search(r"const CFG = (\{.*?\});\s*//CFG", html, re.S)
    c = json.loads(m.group(1))
    key = derive(pw or password(), c)
    z = AESGCM(key).decrypt(base64.b64decode(c["iv"]), base64.b64decode(c["ct"]), None)
    return json.loads(zlib.decompress(z, -15).decode("utf-8"))


def esc(s): return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def build_site(out_path, *, payload, pub, arg, css, title, theme="#15110e", new_salt=False, back="../"):
    """payload: dict holding everything secret, including payload['code'] (the app's JS).
    pub: object passed to the app as its 2nd argument (named `arg`); it is encrypted too.
    css: the app's stylesheet (UI chrome only), kept in plain text."""
    cfg = load_cfg(new_salt)
    key = derive(password(), cfg)
    P = dict(payload); P["__pub"] = pub
    iv, ct = seal(P, key)
    conf = {"salt": cfg["salt"], "iter": cfg["iter"], "iv": iv, "ct": ct, "arg": arg}
    js = open(os.path.join(HERE, "site_loader.js"), encoding="utf-8").read()
    js = js.replace("/*__INFLATE__*/", open(os.path.join(HERE, "inflate.js"), encoding="utf-8").read())
    js = js.replace("__CFG__", json.dumps(conf, separators=(",", ":")))
    html = open(os.path.join(HERE, "site_shell.html"), encoding="utf-8").read()
    html = (html.replace("__TITLE__", esc(title)).replace("__THEME__", theme)
                .replace("__BACK__", back).replace("/*__CSS__*/", css).replace("/*__JS__*/", js))
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    open(out_path, "w", encoding="utf-8").write(html)
    print("site:", out_path, len(html.encode()), "bytes")
    return out_path
