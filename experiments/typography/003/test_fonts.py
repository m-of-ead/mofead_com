"""Browser acceptance for the self-hosted typography review. No credentials or external font URLs."""
import hashlib, json, math, threading, time
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

from fontTools.ttLib import TTFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
ART = ROOT / "qa-evidence"
ART.mkdir(exist_ok=True)
FONTS = {
    "bricolage-variable.woff2": "5cfb00e01fa459dd188c694de27028830acc9ce7",
    "instrument-serif-italic.woff2": "e1f3123a86f0196825de76d34f32fc02b6bb6b12",
    "plex-mono-regular.woff2": "8bdb4c4b3f8fae88cc2e3c9c744952dccf89b15a",
}
results = {}
def record(name, value):
    results[name] = value
    (ART / "results.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(name, json.dumps(value), flush=True)
def check_files():
    for name, expected in FONTS.items():
        data = (ROOT / "fonts" / name).read_bytes()
        assert data[:4] == b"wOF2", name
        sha = hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()
        assert sha == expected, (name, sha)
    with TTFont(ROOT / "fonts/bricolage-variable.woff2") as font:
        axes = {a.axisTag: [a.minValue, a.defaultValue, a.maxValue] for a in font["fvar"].axes}
        assert set(("wght", "wdth", "opsz")).issubset(axes)
        for axis,lo,hi in [("wght",200,800),("wdth",75,100),("opsz",12,96)]:
            assert axes[axis][0] <= lo and axes[axis][2] >= hi, (axis, axes)
        cmap = font.getBestCmap()
        assert all(ord(ch) in cmap for ch in "Explore.MofEAD0123456789")
        record("font_metadata", {"axes": axes, "Latin sample covered": True, "CJK U+4E2D covered": 0x4e2d in cmap})
    record("asset_integrity", "all three exact upstream blobs")

def ready(page):
    page.wait_for_function("document.documentElement.dataset.fontGate === 'ready'", timeout=15000)
    assert page.locator(".shell").is_visible()
    assert page.locator("#font-gate").is_hidden()
    assert page.locator(".font-status .ok").count() == 3
    faces = page.evaluate("""() => Array.from(document.fonts, f => ({family:f.family, status:f.status}))""")
    assert len(faces) == 3 and all(f["status"] == "loaded" for f in faces), faces
    return faces

def actual_font(page, cdp, selector, expected):
    root = cdp.send("DOM.getDocument")["root"]["nodeId"]
    node = cdp.send("DOM.querySelector", {"nodeId":root, "selector":selector})["nodeId"]
    assert node, selector
    fonts = cdp.send("CSS.getPlatformFontsForNode", {"nodeId":node})["fonts"]
    used = [f for f in fonts if f["glyphCount"] > 0]
    assert used and all(f["isCustomFont"] and expected.lower() in f["familyName"].lower().replace(" ", "") for f in used), (selector, used)
    return used

def overflow(page):
    return page.evaluate("""() => {
      const bad = [];
      if (document.documentElement.scrollWidth > innerWidth + 2) bad.push('document');
      for(const el of document.querySelectorAll('.intro h1,.stage-title,.stage-title span,.stage-caption,.pair h3,.sample .word')){
        if(el.scrollWidth > el.clientWidth+2) bad.push(el.className + ':' + el.textContent);
      }
      return bad;
    }""")

def variation(page):
    return page.evaluate("""() => {
      const probe=document.createElement('span');
      probe.textContent='Exploration. Intelligence. Design.';
      Object.assign(probe.style,{fontFamily:'Bricolage Grotesque',fontSize:'64px',display:'inline-block',whiteSpace:'nowrap',position:'absolute',left:'-10000px',top:'0',letterSpacing:'0',fontKerning:'normal'});
      document.body.append(probe);
      const width=(w,d,o)=>{probe.style.fontVariationSettings="'wght' "+w+",'wdth' "+d+",'opsz' "+o;return probe.getBoundingClientRect().width};
      const data={regular:width(400,100,64),condensed:width(400,75,64),heavy:width(800,100,64),textOptical:width(400,100,12),displayOptical:width(400,100,96)};
      probe.remove();return data;
    }""")

def run(browser,url,server):
    for w,h in [(1440,1000),(390,844),(320,768)]:
        context=browser.new_context(viewport={"width":w,"height":h},reduced_motion="reduce")
        page=context.new_page()
        errors=[]; external=[]; responses=[]
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type=="error" else None)
        page.on("request", lambda req: external.append(req.url) if not req.url.startswith(url) else None)
        page.on("response", lambda res: responses.append([res.url.rsplit("/",1)[-1],res.status]) if res.url.endswith(".woff2") else None)
        start=time.monotonic()
        page.goto(url,wait_until="domcontentloaded")
        faces=ready(page)
        cold=round((time.monotonic()-start)*1000)
        assert page.title().startswith("M of EAD")
        cdp=context.new_cdp_session(page)
        cdp.send("DOM.enable"); cdp.send("CSS.enable")
        actual={}
        for scene in ("open","question","resolve"):
            page.locator(f'.nav button[data-scene="{scene}"]').click()
            assert page.locator("#stage").get_attribute("data-scene")==scene
            assert not overflow(page), (w,scene,overflow(page))
            actual[scene]=actual_font(page,cdp,".stage-title span:first-child","bricolage")
            if scene=="question":
                actual["serif"]=actual_font(page,cdp,".stage-title .serif","instrumentserif")
            assert page.locator("html").get_attribute("data-motion")=="off"
            page.locator("#stage").screenshot(path=str(ART/f"{w}-{scene}.png"),animations="disabled")
        actual["mono"]=actual_font(page,cdp,"#axisLabel","ibmplexmono")
        widths=variation(page)
        assert widths["condensed"] < widths["regular"]-1, widths
        assert abs(widths["heavy"]-widths["regular"])>.5, widths
        assert abs(widths["textOptical"]-widths["displayOptical"])>.5, widths
        page.locator("#weight").fill("750")
        assert page.locator("#weightOut").text_content()=="750"
        page.locator("#reset").click()
        assert page.locator("#weightOut").text_content()=="640"
        assert not external,external
        assert not errors,errors
        assert {n for n,status in responses if status in (200,304)}==set(FONTS),responses
        page.reload(wait_until="domcontentloaded")
        ready(page)
        assert not errors, errors
        record(f"viewport_{w}",{"faces":faces,"actual_rendered_fonts":actual,"axis_measurements_px":widths,"cold_ready_ms_local_not_network_benchmark":cold,"warm_reload":"pass","console_errors":errors,"external_requests":external,"overflow":"pass","reduced_motion":"pass"})
        context.close()

    context=browser.new_context(viewport={"width":1280,"height":900})
    page=context.new_page()
    errors=[]
    page.on("pageerror",lambda err:errors.append(str(err)))
    # Delay actual HTTP responses on the threaded server rather than blocking the
    # synchronous Playwright route callback, which can mask the pending state.
    server.slow_fonts = True
    try:
        page.goto(url,wait_until="commit")
        page.locator(".shell").wait_for(state="attached")
        page.locator("#font-gate").wait_for(state="visible")
        assert page.locator("html").get_attribute("data-font-gate")=="pending"
        assert page.locator(".shell").is_hidden()
        assert not page.evaluate("() => [...document.fonts].every(f => f.status === 'loaded')")
        page.screenshot(path=str(ART/"font-loading.png"))
        ready(page)
    finally:
        server.slow_fonts = False
    page.locator("#play").click()
    page.wait_for_function("document.getElementById('stage').dataset.scene === 'question'",timeout=6500)
    page.locator("#play").click()
    assert page.locator("#play").get_attribute("aria-pressed")=="false"
    assert not errors,errors
    record("slow_font_and_motion", "pending gate -> loaded -> opt-in playback -> pause")
    context.close()

    context=browser.new_context()
    page=context.new_page()
    page.route("**/bricolage-variable.woff2",lambda route:route.abort())
    page.goto(url,wait_until="domcontentloaded")
    page.wait_for_function("document.documentElement.dataset.fontGate === 'failed'")
    assert page.locator(".shell").is_hidden()
    assert page.locator("#font-retry").is_visible()
    page.screenshot(path=str(ART/"font-failure.png"))
    page.unroute("**/bricolage-variable.woff2")
    page.locator("#font-retry").click()
    ready(page)
    record("failed_font_recovery","blocked font -> explicit failure -> retry -> loaded")
    context.close()

class FontReviewHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if getattr(self.server,"slow_fonts",False) and self.path.split("?")[0].endswith(".woff2"):
            time.sleep(2.5)
        super().do_GET()

if __name__=="__main__":
    check_files()
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(FontReviewHandler,directory=str(ROOT)))
    server.slow_fonts = False
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            try:
                run(browser,f"http://127.0.0.1:{server.server_port}/",server)
            finally:
                browser.close()
    finally:
        server.shutdown()
    record("status","PASS")
