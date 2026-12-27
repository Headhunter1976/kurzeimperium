# Tnie obraz z Gemini na 4 tekstury, usuwa szwy, liczy mapy wypukłości i robi z drewna wersję malowaną
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
SRC,O=sys.argv[1],sys.argv[2];im=np.asarray(Image.open(SRC).convert('RGB')).astype(float)/255;h=im.shape[0]//2;k=im.shape[0]/1932
def rs(a,n=1024):return np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype('u1')).resize((n,n),Image.LANCZOS)).astype(float)/255
def flat(a,s):   # wyrównuje jasność dużych plam, żeby powtórzenia nie rzucały się w oczy
    l=np.stack([G(a[...,i],s,mode='wrap') for i in range(3)],-1);return np.clip(a/l*a.mean((0,1)),0,1)
def seam(a,ax,w=.16):
    n=a.shape[ax];b=np.roll(a,n//2,ax);t=np.abs((np.arange(n)+.5)/n-.5)*2;m=np.clip((t-(1-2*w))/(2*w),0,1);m=m*m*(3-2*m)
    # przy krawędziach bierzemy przesunięty obraz, którego krawędzie do siebie pasują
    sh=[1,1,1];sh[ax]=n;m=m.reshape(sh);return a*(1-m)+b*m
p=8;q={'grass':im[p:h-p,p:h-p],'wood':im[p:h-p,h+p:-p],'dirt':im[h+p:-p,h+p:-p],'roof':im[int(1078*k):int(1822*k),int(5*k):int(893*k)]}
q['grass']=seam(seam(flat(rs(q['grass']),70),0),1);q['dirt']=seam(seam(flat(rs(q['dirt']),110),0),1);q['wood']=seam(flat(rs(q['wood']),200),0,.1);q['roof']=rs(q['roof'])
L=lambda a:a@[.3,.59,.11]
g=L(q['wood']);d=g/G(g,30);w=np.clip(.80+.26*(d-1)*1.6,0,1);wear=G(np.random.default_rng(3).random(g.shape),9,mode='wrap');wear=(wear-wear.min())/np.ptp(wear);m=np.clip((wear*.6+(1-d)*.9-.52)*7,0,1)[...,None]*.55
q['paint']=np.clip(w[...,None]*(1-m)+q['wood']*1.5*m,0,1)
for n,a in q.items():
    Image.fromarray((a*255).astype('u1')).save(f'{O}/t_{n}.webp',quality=dict(grass=66,dirt=68).get(n,74))
    if n=='paint':continue
    hh=G(L(a),1.1,mode='wrap')*.6+G(L(a),4,mode='wrap')*1.6;s=dict(grass=5,wood=9,dirt=7,roof=10)[n];gx=(np.roll(hh,-1,1)-np.roll(hh,1,1))*s;gy=(np.roll(hh,-1,0)-np.roll(hh,1,0))*s
    v=np.stack([-gx,gy,np.ones_like(gx)],-1);v/=np.linalg.norm(v,axis=-1,keepdims=True);Image.fromarray(((v*.5+.5)*255).astype('u1')).resize((512,512),Image.LANCZOS).save(f'{O}/n_{n}.webp',quality=84)
    print(n,a.mean((0,1)).round(2))
W=Image.new('RGB',(2000,800))
for i,(n,a) in enumerate(q.items()):
    x=Image.fromarray((a*255).astype('u1')).resize((200,200))
    for u in range(2):
        for v in range(2):W.paste(x,(i*400+u*200,v*200))
    if n!='paint':W.paste(Image.open(f'{O}/n_{n}.webp').resize((400,400)),(i*400,400))
W.save(O+'/pod.png')
