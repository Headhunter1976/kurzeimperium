# Zamienia pliki z warsztatu na js/assets-data.js, żeby gra działała też z dysku
import base64,json,sys,pathlib
O=pathlib.Path(sys.argv[1]);D=pathlib.Path(sys.argv[2]);b=lambda f:base64.b64encode((O/f).read_bytes()).decode();w=lambda f:'data:image/webp;base64,'+b(f)
def zestaw(p):
    m=json.loads((O/p/'meta.json').read_text());return dict(meta=m,anim=b(p+'/anim.bin'),hip=b(p+'/hip.bin'),bins={n:b(f'{p}/{n}.bin') for n in m['birds']},tex={n:w(f'{p}/{n}_c.webp') for n in m['birds']})
d=dict(birds=zestaw('out'),chick=zestaw('pis'),teen=zestaw('pod'),people=zestaw('ppl'),car=zestaw('car'),maps={n:w('out/t_'+n+'.webp') for n in['grass','wood','dirt','roof','paint']},normals={n:w('out/n_'+n+'.webp') for n in['grass','wood','dirt','roof']})
D.write_text('// Modele i tekstury (wygenerowane przez narzedzia/pakuj.py)\nconst DATA = '+json.dumps(d,separators=(',',':'))+';\n');print(D.stat().st_size//1024,'KB')
