# Podlotek (5 tygodni): bryła dopasowana do sylwetek z arkusza (przód, bok, tył), kolory przeniesione ze zdjęć, na wierzchu włoski. Najpierw uruchom podlotek_maski.py.
import sys,json,shutil,numpy as np
from skimage import measure
from scipy import ndimage as nd
from PIL import Image
SRC,O=sys.argv[1],sys.argv[2];meta=json.load(open(SRC+'/meta.json'));N,PAR=meta['names'],meta['parent'];ix={n:i for i,n in enumerate(N)};rng=np.random.default_rng(7)
J=dict(Hips=(0,.46,-.1),Spine=(0,.5,-.02),Chest=(0,.54,.08),Neck1=(0,.68,.2),Neck2=(0,.75,.25),Head=(0,.81,.29),Tail1=(0,.54,-.2),Tail2=(0,.58,-.26),Tail3=(0,.62,-.33))
for s,x in(('Left',1),('Right',-1)):J.update({s+'UpperLeg':(x*.12,.42,-.05),s+'LowerLeg':(x*.125,.33,.0),s+'Foot':(x*.125,.235,-.062),s+'Toes':(x*.165,.045,.035)})
J=np.array([J[n] for n in N])
# --- ciało ---
PX=663;ZC=420;ysz=lambda py:(805-py)/PX
mF,mL=np.load('pm_front.npy'),np.load('pm_left.npy');py=np.arange(140,664);wx=[];zc=[];wz=[]
for r in py:
    f=np.where(mF[r])[0];l=np.where(mL[r])[0]
    if len(f)<6 or len(l)<6:wx.append(0);zc.append(np.nan);wz.append(0);continue
    a,b=l.min(),l.max();w=(f.max()-f.min())/2/PX
    if r<318:a=max(a,np.interp(r,[140,152,165,180,200,220,240,262,285,305,318],[205,185,160,138,120,111,109,116,140,157,160]))     # głowa bez dzioba, grzebienia i korali
    if r<160:w=min(w,.02+.09*max(0,(r-146)/14)**.5)
    if 318<r<500:b=min(b,np.interp(r,[318,330,360,400,440,480,500],[430,545,590,612,624,632,636]))   # bez ogona
    if r>345:w=min(w,.232)
    if r>562:
        k=np.sqrt(max(0,1-((r-562)/82)**2));w=.225*k;m0=np.interp(r,[562,640],[425,452]);h0=172*k;a,b=max(a,m0-h0),min(b,m0+h0)
        if b<=a:a,b=m0-1,m0+1
    wx.append(w);zc.append((ZC-(a+b)/2)/PX);wz.append((b-a)/2/PX)
wx,wz,zc=map(np.array,(wx,wz,zc));q=~np.isnan(zc);zc=np.interp(py,py[q],zc[q]);SH=.01;G=lambda a:nd.gaussian_filter1d(a,7,mode='nearest')
Y=ysz(py)[::-1];wx=np.maximum(G(wx)-SH,.004)[::-1];wz=np.maximum(G(wz)-SH,.004)[::-1];zc=G(zc)[::-1]
YT=Y[np.where((wx>.05)&(wz>.075))[0].max()]   # czubek głowy: płaskie ścięcie schowane pod puchem
E=[]
for x in(1,-1):E+=[((x*.205,.565,-.03),(.05,.125,.235)),((x*.14,.37,-.06),(.095,.13,.11))]
E+=[((0,.61,-.3),(.05,.075,.13)),((0,.655,-.34),(.035,.06,.1))]
def sdf(p):
    y=p[...,1];w=np.interp(y,Y,wx);d0=np.interp(y,Y,wz);z=np.interp(y,Y,zc);rel=np.clip((p[...,2]-z)/d0,-1.6,1.6);hd=np.clip((y-.78)/.06,0,1);t=np.where(rel>0,1-(.12+.3*hd)*rel,1-(.3-.2*hd)*rel*rel);t=np.clip(t,.3,1.05)
    d=(np.sqrt((p[...,0]/(w*t))**2+rel*rel)-1)*np.minimum(w,d0);d=np.maximum(d,np.maximum(y-YT,Y[0]-y))
    for c,r in E:
        q=(p-np.array(c))/np.array(r);e=(np.linalg.norm(q,axis=-1)-1)*min(r);h=np.clip(.5+.5*(d-e)/.035,0,1);d=d*(1-h)+e*h-.035*h*(1-h)
    return d
e=1e-3
def grad(p):
    G=np.stack([sdf(p+np.eye(3)[i]*e)-sdf(p-np.eye(3)[i]*e) for i in range(3)],-1);G=np.nan_to_num(G)+np.array([0,1e-7,0]);return G/np.linalg.norm(G,axis=-1,keepdims=True)
def cialo(h):
    lo=np.array([-.34,.18,-.5]);n=((np.array([.36,1.04,.56])-lo)/h).astype(int);g=np.stack(np.meshgrid(*[lo[i]+h*np.arange(n[i]) for i in range(3)],indexing='ij'),-1);V,F,_,_=measure.marching_cubes(sdf(g),0,spacing=(h,)*3);V=V+lo;NV=grad(V);a=V[F];fn=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]);return V,(F[:,::-1] if (fn*NV[F[:,0]]).sum()<0 else F),NV
A=[ix[k] for k in('Hips','Spine','Chest','Neck1','Neck2','Head','Tail1','Tail2')];B=[ix[k] for k in('Spine','Chest','Neck1','Neck2','Head','Head','Tail2','Tail3')]
a0,b0=J[A],J[B].copy();b0[5]=(0,.92,.33)
def body_w(P):
    d=b0-a0;t=np.clip(((P[:,None]-a0)*d).sum(-1)/(d*d).sum(-1),0,1);D=np.linalg.norm(P[:,None]-(a0+d*t[...,None]),axis=-1);w=1/(D+.03)**5;W=np.zeros((len(P),len(N)))
    for k,i in enumerate(A):W[:,i]+=w[:,k]
    W/=W.sum(1,keepdims=True);hd=np.clip((P[:,1]-.775)/.06,0,1)[:,None];W=W*(1-hd);W[:,ix['Head']]+=hd[:,0]
    for s,x in(('Left',1),('Right',-1)):
        k=np.clip((.4-P[:,1])/.1,0,1)*np.clip(x*P[:,0]/.05,0,1)*.9;W*=(1-k)[:,None];W[:,ix[s+'UpperLeg']]+=k
    return W
# --- obrazki z arkusza: tło zamalowane kolorem najbliższego puchu, oczy i dziób (z przodu) usunięte ---
S=512
def kafel(n,era=(),grow=13):
    a=np.asarray(Image.open(f'pv_{n}.png').convert('RGB')).astype(float);m=nd.binary_erosion(np.load(f'pm_{n}.npy'),iterations=grow)
    yy,xx=np.mgrid[0:882,0:740]
    if n=='left':m|=nd.binary_erosion(np.load(f'pm_{n}.npy'),iterations=2)&((yy>650)|((xx<150)&(yy<310)&(yy>215)))
    for cx,cy,rx,ry in era:m&=((xx-cx)/rx)**2+((yy-cy)/ry)**2>1
    i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True);b=a[i[0],i[1]];g=np.stack([nd.gaussian_filter(b[...,k],5) for k in range(3)],-1);b=np.where(m[...,None],b,g);return Image.fromarray(b.astype('u1'))
KAF=dict(side=kafel('left',[(166,218,27,27)],8),front=kafel('front',[(318,214,27,27),(420,214,27,27),(370,215,30,100),(370,268,52,42)],8),rear=kafel('rear',[(370,125,20,30)],8))
AT=Image.new('RGB',(2*S,2*S));OFF=dict(side=(0,0),front=(S,0),rear=(0,S))
for k,im in KAF.items():
    b=np.asarray(im.resize((S,S),Image.LANCZOS)).astype(float);l=b.mean(-1,keepdims=True);bl=nd.gaussian_filter(l[...,0],38)[...,None];b=b*(185/bl)**.62;l=b.mean(-1,keepdims=True);b=(l+(b-l)*1.2)*.93;AT.paste(Image.fromarray(np.clip(b,0,255).astype('u1')),OFF[k])
KOL=dict(eye=(16,13,10),rim=(150,122,70),glint=(255,255,255),claw=(206,186,160));KP={}
for i,(k,c) in enumerate(KOL.items()):AT.paste(c,(S+i*64,S,S+i*64+64,S+64));KP[k]=((S+i*64+32)/2/S,(S+32)/2/S)
ATA=np.asarray(AT).astype(float)
def uvv(P,view):
    y=805-np.minimum(P[:,1],.965 if view!='side' else 9)*PX;y=np.where((view=='side')&(np.abs(P[:,0])>.013)&(P[:,2]>.2),np.maximum(y,np.interp(ZC-P[:,2]*PX,[90,110,130,150,176,250],[250,236,214,197,184,184])),y);x={'side':ZC-P[:,2]*PX,'front':370-P[:,0]*PX,'rear':370+P[:,0]*PX}[view];o=OFF[view];return np.stack([(o[0]+np.clip(x/740,.004,.996)*S)/2/S,(o[1]+np.clip(y/882,.004,.996)*S)/2/S],-1)
def widok(n,P):
    hd=P[:,1]>.77;w=np.stack([np.abs(n[:,0])*1.15+.12*np.abs(n[:,1]),np.maximum(n[:,2],0)*np.where(hd,.9,1.05),np.maximum(-n[:,2],0)],1);return np.argmax(w,1)
VW=['side','front','rear']
def uvn(P,n):
    v=widok(n,P);U=np.zeros((len(P),2))
    for k,nm in enumerate(VW):U[v==k]=uvv(P[v==k],nm)
    return U
kol=lambda U:ATA[np.clip((U[:,1]*2*S).astype(int),0,2*S-1),np.clip((U[:,0]*2*S).astype(int),0,2*S-1)]
fz=[(rng.normal(0,1,3),rng.random()*6.28) for _ in range(9)]
def szum(P,k):return sum(np.sin(P@(d*k)+f) for d,f in fz)/3
parts=[]
def add(P,I,c,bone,center=None,nr=None,sh=1.):   # c: 'side' = kolor ze zdjęcia z boku, inaczej jednolity
    P=np.array(P,float);I=np.array(I);nn=nr if nr is not None else P-np.array(center);nn=nn/(np.linalg.norm(nn,axis=1,keepdims=True)+1e-9);W=np.zeros((len(P),len(N)));W[:,ix[bone]]=1
    a=P[I];q=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]);fl=(q*nn[I].mean(1)).sum(1)<0;I[fl]=I[fl][:,::-1];parts.append((P,nn,uvv(P,'side') if c=='side' else np.tile(KP[c],(len(P),1)),I,W,np.full(len(P),sh)))
def tube(p,q,r0,r1,k=7):
    p,q=np.array(p,float),np.array(q,float);d=(q-p)/np.linalg.norm(q-p);u=np.cross(d,[.3,.1,1]);u/=np.linalg.norm(u);v=np.cross(d,u);an=np.arange(k)*2*np.pi/k;ring=np.cos(an)[:,None]*u+np.sin(an)[:,None]*v
    P=np.vstack([p+ring*r0,q+ring*r1,[q+d*r1*.8]]);I=[t for i in range(k) for t in((i,(i+1)%k,k+i),((i+1)%k,k+(i+1)%k,k+i),(k+i,k+(i+1)%k,2*k))];return P,I,np.vstack([ring,ring,[d]])
def ball(c,r,a=10,b=7):
    P=[];I=[]
    for i in range(b+1):
        for j in range(a):t=np.pi*i/b;f=2*np.pi*j/a;P.append((np.sin(t)*np.cos(f)*r[0]+c[0],np.cos(t)*r[1]+c[1],np.sin(t)*np.sin(f)*r[2]+c[2]))
    for i in range(b):
        for j in range(a):x=i*a+j;y=i*a+(j+1)%a;I+=[(x,y,x+a),(y,y+a,x+a)]
    return P,I
# dziób: przekroje od nasady do czubka, wygięty jak na zdjęciu (góra i dół osobno)
for sg in(1,-1):
    k=9;an=np.linspace(0,np.pi,k);P=[];st=[(.43,.846,.045,.032,0),(.472,.842,.036,.028,0),(.506,.834,.026,.022,0),(.53,.824,.015,.014,0)] if sg>0 else [(.43,.832,.04,.022,0),(.472,.828,.03,.018,0),(.505,.822,.018,.011,0)]
    for z,y,w,hh,_ in st:P+=[(np.cos(t)*w,y+sg*np.sin(t)*hh-(.012 if sg<0 else 0),z) for t in an]
    P.append((0,.811 if sg>0 else .814,.546 if sg>0 else .522));n=len(st);I=[t for r in range(n-1) for i in range(k-1) for t in((r*k+i,r*k+i+1,r*k+k+i),(r*k+i+1,r*k+k+i+1,r*k+k+i))]+[((n-1)*k+i,(n-1)*k+i+1,n*k) for i in range(k-1)];add(P,I,'side','Head',(0,.835,.43))
def oko(x):   # punkt na powierzchni głowy tam, gdzie oko na zdjęciu
    a,b=0,.3
    for _ in range(30):
        m=(a+b)/2
        if sdf(np.array([[m,.885,.383]]))[0]<0:a=m
        else:b=m
    return np.array((x*a,.885,.383))
for x in(1,-1):
    c=oko(x);n=grad(c[None])[0];u=c-n*.0045;P,I=ball(c-n*.013,(.028,.028,.028),14,9);add(P,I,'rim','Head',c-n*.013);P,I=ball(u,(.0215,.0215,.0215),14,9);add(P,I,'eye','Head',u);c2=u+n*.019+np.array((0,.008,.004));P,I=ball(c2,(.004,.0045,.0045),6,4);add(P,I,'glint','Head',c2)
    s='Left' if x>0 else 'Right';hx=J[ix[s+'LowerLeg']];ft=J[ix[s+'Foot']];to=J[ix[s+'Toes']]
    P,I,q=tube(hx+(0,.02,0),ft,.036,.027,9);add(P,I,'side',s+'LowerLeg',nr=q);P,I,q=tube(ft+(0,.01,0),to,.025,.021,9);add(P,I,'side',s+'Foot',nr=q)
    for an,L in((x*.12,.15),(x*.95,.14),(-x*.75,.13),(np.pi-x*.3,.075)):
        d=np.array((np.sin(an),0,np.cos(an)));m=to+d*L*.5+(0,-.006,0);kn=to+d*L*.88+(0,-.022,0)
        for a,b,r0,r1,c in((to+(0,-.002,0),m,.018,.015,'side'),(m,kn,.015,.011,'side'),(kn,to+d*L*1.06+(0,-.036,0),.009,.002,'claw')):
            P,I,q=tube(a,b,r0,r1,7);k=len(parts);add(P,I,c,s+'Toes',nr=q)
            if c=='side':g=parts[k];parts[k]=(g[0],g[1],np.tile(uvv(np.array([[0,.075,.02]]),'side'),(len(P),1))+(P[:,[0,1]]-to[[0,1]])*.05,*g[3:])
# grzebień: cienka płytka o zarysie wziętym prosto ze zdjęcia; korale: dwie kropelki
xs=np.arange(90,178,4);top=np.array([np.where(mL[:300,x])[0].min() if mL[:300,x].any() else 240 for x in xs]);bot=np.interp(xs,[90,110,130,150,176],[240,226,203,184,170])+8;top=np.minimum(top,bot-4)
P=[];TH=.0075
for x,a,b in zip(xs,top,bot):z=(ZC-x)/PX;P+=[(-TH*1.8,ysz(b),z),(-TH*.7,ysz(a),z),(TH*.7,ysz(a),z),(TH*1.8,ysz(b),z)]
I=[]
for i in range(len(xs)-1):
    for a in range(3):q=i*4+a;I+=[(q,q+1,q+4),(q+1,q+5,q+4)]
P=np.array(P);nr=np.array([(-1,.1,0),(-.6,.8,0),(.6,.8,0),(1,.1,0)]*len(xs),float);add(P,I,'side','Head',nr=nr)
for x in(1,-1):P,I=ball((x*.026,.79,.418),(.011,.03,.026),10,7);add(P,I,'side','Head',(x*.026,.79,.418))
def wlosy(V,F,H,sz,dl):   # cienkie włoski w kępkach; kolor ze zdjęcia, u nasady ciemniej
    ar=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1);fi=rng.choice(len(F),H,p=ar/ar.sum());r=rng.random((H,2));r=np.where(r.sum(1,keepdims=True)>1,1-r,r);T=V[F[fi]];p=T[:,0]+(T[:,1]-T[:,0])*r[:,:1]+(T[:,2]-T[:,0])*r[:,1:];nr=grad(p);ap=np.abs(p)
    skrz=(ap[:,0]>.165)&(np.abs(p[:,2]+.03)<.25)&(np.abs(p[:,1]-.565)<.125);keep=~((p[:,2]>.38)&(np.abs(p[:,1]-.835)<.05)&(ap[:,0]<.06))&~((ap[:,0]<.02)&(p[:,1]>.86)&(p[:,2]>.33))&(np.linalg.norm(ap-oko(1),axis=1)>.034)&(~skrz|(rng.random(len(p))<.12));p,nr,ap=p[keep],nr[keep],ap[keep]
    glowa=p[:,1]>.7;back=np.stack([0*p[:,0],np.where(glowa,-.25,-.75),-1.+.3*(p[:,2]>.2)],-1);back-=nr*(back*nr).sum(1,keepdims=True);cl=np.stack([szum(p+k,24) for k in(0,3.1,7.7)],-1);d=nr*.34+back*np.where(p[:,2]<-.3,1.6,.95)[:,None]+np.array([0,.5,0])*(p[:,2]<-.3)[:,None]+cl*.17+rng.normal(0,.11,p.shape);d/=np.linalg.norm(d,axis=1,keepdims=True)
    L=dl*(.65+.6*rng.random(len(p)))*np.where(glowa,.72,1)*np.where(glowa&(p[:,2]>.36),.45,1)*np.where(p[:,2]<-.3,3.2,1);side=np.cross(d,nr+rng.normal(0,.6,p.shape));side/=np.linalg.norm(side,axis=1,keepdims=True);wd=(sz*(.7+.6*rng.random(len(p)))*np.where(p[:,2]<-.3,1.9,1))[:,None]
    q=np.stack([p-side*wd-nr*.01,p+side*wd-nr*.01,p+d*L[:,None]],1).reshape(-1,3);u=np.repeat(uvn(p+d*L[:,None]*.3,nr),3,0);k=1+rng.normal(0,.05,len(p));sh=np.stack([k*.86,k*.86,k*1.1],1).reshape(-1);tn=nr+d*.25;return q,np.repeat(tn/np.linalg.norm(tn,axis=1,keepdims=True),3,0),u,np.arange(len(q)).reshape(-1,3),np.repeat(body_w(p),3,0),sh
det=parts;buf=b'';lod=[]
for li,(h,H,sz,dl) in enumerate(((.03,6800,.0075,.05),(.05,1900,.014,.055),(.09,0,0,0))):
    V,F,NV=cialo(h);c=V[F].mean(1);fn=NV[F].mean(1);vw=widok(fn,c);pp=[]
    for k,nm in enumerate(VW):   # każdy trójkąt bierze kolor z tego zdjęcia, na którym widać go najlepiej
        f=F[vw==k]
        if len(f):u,inv=np.unique(f,return_inverse=True);pp.append((V[u],NV[u],uvv(V[u],nm),inv.reshape(-1,3),body_w(V[u]),np.full(len(u),.93 if H else 1.)))
    pp+=det if li<2 else [d for d in det if len(d[0])>14 and not(d[2][0]==KP['rim']).all()]
    if H:pp.append(wlosy(V,F,H,sz,dl))
    P,NN,U,W,SHD=[np.concatenate([p[k] for p in pp]) for k in(0,1,2,4,5)];I=[];o=0
    for p in pp:I.append(np.array(p[3])+o);o+=len(p[0])
    I=np.vstack(I).reshape(-1);nn=NN/(np.linalg.norm(NN,axis=1,keepdims=True)+1e-9);assert len(P)<65536
    o=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,o,1);w=np.round(w/w.sum(1,keepdims=True)*255).astype(int);w[:,0]+=255-w.sum(1)
    a=np.zeros(len(P),dtype=[('p','<i2',3),('_','<i2'),('n','i1',3),('sh','u1'),('c','u1',4),('j','u1',4),('w','u1',4)]);a['p']=np.round(P*30000/1.2);a['n']=np.round(nn*127);a['j']=o;a['w']=w;a['sh']=np.clip(SHD*200,0,255)
    if li:a['c'][:,:3]=np.clip(kol(U)*SHD[:,None],0,255)
    else:a['c']=np.round(np.clip(U,0,1)*65535).astype('<u2').view('u1').reshape(-1,4)
    lod.append(dict(o=len(buf),v=len(P),i=len(I)));buf+=a.tobytes()+I.astype('<u2').tobytes();buf+=b'\0'*(-len(buf)%4);print('trójkątów',len(I)//3,'wierzchołków',len(P))
open(O+'/teen.bin','wb').write(buf);AT.save(O+'/teen_c.webp',quality=86)
json.dump(dict(names=N,parent=PAR,clips=meta['clips'],frames=meta['frames'],birds=dict(teen=dict(size=.42,joints=J.round(5).tolist(),lod=lod))),open(O+'/meta.json','w'))
for f in('anim.bin','hip.bin'):shutil.copy(SRC+'/'+f,O)
print('czubek',YT,'dziury (krawędzie bez pary):',end=' ')
V,F,_=cialo(.03);ed=np.sort(np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1);u,c=np.unique(ed,axis=0,return_counts=True);b=V[u[c==1].reshape(-1)];print((c==1).sum(),b.min(0) if len(b) else '',b.max(0) if len(b) else '')
