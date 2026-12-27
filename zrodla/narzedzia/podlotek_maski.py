from PIL import Image,ImageFilter
import numpy as np
from scipy import ndimage as nd
im=Image.open('ark_podlotek.jpg').convert('RGB');print(im.size);k=im.size[0]/2000
B=dict(front=(30,112,400,553),left=(1208,112,1578,553),right=(1600,112,1970,553),rear=(30,615,400,1056),top=(815,615,1185,1056))
W=Image.new('RGB',(1850,900))
for i,(n,b) in enumerate(B.items()):
    c=im.crop([round(v*k) for v in b]).resize((740,882),Image.LANCZOS);a=np.asarray(c).astype(float);s=a[...,0]-a[...,2];m=(s>17)|((a.max(-1)>190)&(a[...,0]-a[...,2]>8));m=nd.binary_closing(m,iterations=3);m=nd.binary_fill_holes(m);l,q=nd.label(m);m=l==1+np.argmax(nd.sum(m,l,range(1,q+1)));m=nd.binary_opening(m,iterations=2)
    ys,xs=np.where(m);print(n,'x',xs.min(),xs.max(),'y',ys.min(),ys.max());c.save(f'pv_{n}.png');np.save(f'pm_{n}.npy',m)
    o=a.copy();e=m^nd.binary_erosion(m,iterations=2);o[e]=(255,0,0);d=Image.fromarray(o.astype('u1'))
    W.paste(d.resize((370,441)),(370*i,0));
    for y in range(60,860,40):
        r=np.where(m[y])[0];print(y,(r.min(),r.max()) if len(r) else '',end=' | ')
    print()
im2=Image.open('pv_left.png').resize((740,882));W.paste(im2.resize((385,459)),(0,441));W.paste(Image.open('pv_front.png').resize((385,459)),(400,441));W.save('../msk.png')
