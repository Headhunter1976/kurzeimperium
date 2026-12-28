# Składa projekt w jeden plik HTML, w dwóch językach. Przerywa, jeśli jakiś napis nie ma angielskiej wersji.
import re,pathlib,base64,json,subprocess,tempfile,sys
r=pathlib.Path(__file__).parent; sys.path.insert(0,str(r/'jezyki')); sys.dont_write_bytecode=True; import en
h=(r/'index.html').read_text(); LANGS=['data','logic','models','zaklad','waga','plac','scene','vr','main']
# napisy na samej stronie
body=re.sub(r'<(svg|script|style)\b.*?</\1>','',h[h.index('<body'):],flags=re.S); ALL={**en.T,**en.HTML}; H={}; miss=[]
for m in re.finditer(r'>([^<]+)<|(?:aria-label|placeholder)="([^"]+)"',body):
    t=(m[1] or m[2]).strip()
    if not re.search(r'[^\W\d_]',t): continue
    if t in ALL: H[t]=ALL[t]
    elif len(t)>1 or t.isalpha(): miss.append(t)
if miss: sys.exit('BRAK TŁUMACZENIA NA STRONIE:\n'+'\n'.join(miss))
d=pathlib.Path(tempfile.mkdtemp()); (d/'t.json').write_text(json.dumps({'T':en.T,'ZDANIA':en.ZDANIA})); mod=r.parent/'acorn_modules'
q=subprocess.run(['node',str(r/'narzedzia/tlumacz.js'),str(r),str(d/'t.json'),str(d),str(mod)],text=True,capture_output=True)
if q.returncode: sys.exit(q.stderr[:4000])
if q.stdout: print(q.stdout.strip()[:3000])
START='''<script>
window.LANG = (() => { try { const l = localStorage.getItem('kurze-jezyk'); if (l) return l; if (localStorage.getItem('kurze-realizm-1')) return 'pl'; } catch {} return /^pl/i.test(navigator.language || 'pl') ? 'pl' : 'en'; })();
const runLang = n => { const s = document.createElement('script'); s.textContent = document.getElementById(LANG + '-' + n).textContent; document.body.append(s); };
if (LANG === 'en') { const T = '''+json.dumps(H,ensure_ascii=False).replace('</','<\\/')+''', W = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); document.documentElement.lang = 'en'; document.title = 'Hen Empire';
  for (let n; n = W.nextNode();) { const k = n.data.trim(); if (T[k] && !/SCRIPT|STYLE/.test(n.parentNode.tagName)) n.data = n.data.replace(k, () => T[k]); } for (const e of document.querySelectorAll('[aria-label],[placeholder]')) for (const a of ['aria-label', 'placeholder']) { const v = e.getAttribute(a); if (T[v]) e.setAttribute(a, T[v]); } }
</script>\n'''
def js(m):
    p=m[1]; n=pathlib.Path(p).stem; s=(r/p).read_text()
    if p.startswith('js/') and n in LANGS: return f'<script type="text/plain" id="pl-{n}">\n{s}</script>\n<script type="text/plain" id="en-{n}">\n{(d/(n+".js")).read_text()}</script>\n<script>runLang("{n}")</script>'
    return '<script>\n'+s+'</script>'
h=re.sub(r'<link rel="stylesheet" href="(css/[^"]+)">',lambda m:'<style>\n'+(r/m[1]).read_text()+'</style>',h)
i=h.index('<script src='); h=h[:i]+START+h[i:]
h=re.sub(r'<script src="((?:js|lib)/[^"]+)"></script>',js,h)
(r.parent/'KurzeImperium-single.html').write_text(h)
