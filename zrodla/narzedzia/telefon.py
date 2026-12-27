# Wersja do wrzucenia na GitHub z telefonu: trzy pliki bez folderów
import json,pathlib,shutil,sys
r=pathlib.Path(__file__).parent.parent; o=pathlib.Path(sys.argv[1]); h=(r.parent/'KurzeImperium-single.html').read_text()
h=h.replace('</title>','</title>\n<link rel="manifest" href="manifest.json">\n<link rel="icon" href="ikona.png">\n<link rel="apple-touch-icon" href="ikona.png">\n<meta name="theme-color" content="#2c1a12">',1)
(o/'index.html').write_text(h); shutil.copy(r/'ikony/512.png',o/'ikona.png')
(o/'manifest.json').write_text(json.dumps({'name':'Kurze Imperium','short_name':'Kurze Imperium','lang':'pl','start_url':'./','scope':'./','display':'fullscreen','background_color':'#2c1a12','theme_color':'#2c1a12','icons':[{'src':'ikona.png','sizes':'512x512','type':'image/png','purpose':p} for p in ('any','maskable')]},ensure_ascii=False,indent=1))
