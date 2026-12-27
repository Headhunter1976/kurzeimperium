# Przenosi szkielet i ruch kury na pozostałe ptaki. Wynik: siatki z wagami + obroty kości dla każdej klatki.
import json,struct,io,sys,numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.interpolate import RBFInterpolator
SRC,OUT=sys.argv[1],sys.argv[2]
def load(f):
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[28+n:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']];k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        o=v.get('byteOffset',0)+a.get('byteOffset',0);sz=np.dtype(t).itemsize*k;st=v.get('byteStride',sz)
        r=np.frombuffer(B,np.uint8,offset=o)[:st*(a['count']-1)+sz];r=np.stack([r[q*st:q*st+sz] for q in range(a['count'])]) if st!=sz else r.reshape(a['count'],sz)
        r=r.copy().view(t).reshape(a['count'],k)
        return r/255. if t=='u1' and a.get('normalized') else r
    def img(i): v=j['bufferViews'][j['images'][i]['bufferView']];o=v.get('byteOffset',0);return Image.open(io.BytesIO(B[o:o+v['byteLength']])).convert('RGB')
    return j,acc,img
def tx(j,i): return j['textures'][i]['source']
def mesh(j,acc,img):
    p=j['meshes'][0]['primitives'][0];m=j['materials'][0]
    r=dict(P=acc(p['attributes']['POSITION']).astype(float),N=acc(p['attributes']['NORMAL']).astype(float),U=acc(p['attributes']['TEXCOORD_0']).astype(float),I=acc(p['indices']).reshape(-1).astype(int))
    r['C']=img(tx(j,m['pbrMetallicRoughness']['baseColorTexture']['index']));r['NM']=img(tx(j,m['normalTexture']['index']));return r,p
j,acc,img=load(SRC+'/farm.glb');farm,p=mesh(j,acc,img);FJ=acc(p['attributes']['JOINTS_0']).astype(int);FW=acc(p['attributes']['WEIGHTS_0']).astype(float)
sk=j['skins'][0]['joints'];nodes=j['nodes'];par={c:i for i,n in enumerate(nodes) for c in n.get('children',[])};idx={n:i for i,n in enumerate(sk)};parent=[idx.get(par.get(n),-1) for n in sk];nb=len(sk)
rest=np.array([nodes[n].get('translation',[0,0,0]) for n in sk]);G=np.zeros((nb,3))
order=[];
def add(i):
    if i in order:return
    if parent[i]>=0:add(parent[i])
    order.append(i)
for i in range(nb):add(i)
for i in order:G[i]=rest[i]+(G[parent[i]] if parent[i]>=0 else 0)
names=[nodes[n]['name'] for n in sk];print(names,parent)
W=np.zeros((len(farm['P']),nb))
for k in range(4):np.add.at(W,(np.arange(len(W)),FJ[:,k]),FW[:,k])
H=.42;gz=(np.array([[.471,.836],[.365,1],[.146,.69],[.345,.524],[-.033,.657],[-.451,.869],[-.298,.424],[0,.179],[-.02,.126],[.146,.007],[-.106,.007],[.285,.909],[.385,.763]]))
LM=dict(white=[[.4235,.844],[.305,.996],[.085,.71],[.374,.553],[-.08,.6876],[-.305,.8636],[-.294,.429],[-.025,.168],[-.03,.1265],[.118,.008],[-.099,.008],[.209,.91],[.341,.7646]],
 black=[[.532,.836],[.3675,.9956],[.202,.704],[.45,.5666],[-.0176,.6436],[-.4796,.8856],[-.3476,.498],[.065,.209],[.037,.1485],[.224,.011],[-.067,.011],[.271,.855],[.4555,.737]],
 cock=[[.418,.792],[.297,.9956],[.1265,.608],[.388,.525],[.0165,.572],[-.231,.8636],[-.088,.319],[.1265,.1815],[.1265,.121],[.256,.011],[.08,.011],[.264,.855],[.3685,.7096]])
size=dict(farm=.42,white=.42,black=.46,cock=.56)
# ruch: 30 klatek na sekundę, obroty lokalne + przesunięcie bioder
FPS=30;clips={};rows=[];hip=[]
def sample(a,ch,t):
    s=a['samplers'][ch['sampler']];x=acc(s['input'])[:,0];y=acc(s['output']).astype(float);i=np.clip(np.searchsorted(x,t)-1,0,len(x)-2);f=np.clip((t-x[i])/(x[i+1]-x[i]),0,1)
    q0,q1=y[i],y[i+1]
    if y.shape[1]==4 and q0@q1<0:q1=-q1
    q=q0*(1-f)+q1*f;return q/np.linalg.norm(q) if y.shape[1]==4 else q
for a in j['animations']:
    if a['name'] in('Attack','Hit','Die'):continue
    d=max(acc(s['input'])[-1,0] for s in a['samplers']);n=max(4,round(d*FPS));clips[a['name']]=[len(rows),n]
    for f in range(n):
        q=np.tile([0,0,0,1.],(nb,1));h=rest[0].copy()
        for c in a['channels']:
            t=c['target'];b=idx[t['node']]
            if t['path']=='rotation':q[b]=sample(a,c,f/n*d)
            elif t['path']=='translation':
                v=sample(a,c,f/n*d)
                if b==0:h=v
        rows.append(q);hip.append((h-rest[0])/H)
rows=np.array(rows);hip=np.array(hip);print(clips,rows.shape,'biodra',hip.min(0),hip.max(0))
meta=dict(names=names,parent=parent,clips=clips,frames=len(rows),birds={})
(np.round(rows*32767).astype('<i2')).tofile(OUT+'/anim.bin');np.round(hip*32767).astype('<i2').tofile(OUT+'/hip.bin')
tree=cKDTree(farm['P']/H)
for n in['farm','white','black','cock']:
    if n=='farm':m=farm;P=m['P']/H;w=W;jn=G/H
    else:
        jj,ac,im=load(f'{SRC}/{n}.glb');m,_=mesh(jj,ac,im);P=m['P'].copy();h=np.ptp(P[:,1]);P[:,1]-=P[:,1].min();P/=h
        L=np.array(LM[n]);fwd=RBFInterpolator(gz,L,kernel='thin_plate_spline',smoothing=1e-4);inv=RBFInterpolator(L,gz,kernel='thin_plate_spline',smoothing=1e-4)
        leg=P[:,1]<.1;fl=farm['P'][:,1]/H<.1;kx=np.abs(farm['P'][fl,0]/H).mean()/np.abs(P[leg,0]).mean();kb=np.percentile(np.abs(farm['P'][:,0]/H),98)/np.percentile(np.abs(P[:,0]),98)
        kk=np.where(P[:,1]<.18,kx,kb);Q=np.zeros_like(P);zy=inv(P[:,[2,1]]);Q[:,2],Q[:,1]=zy.T;Q[:,0]=P[:,0]*kk
        d,i=tree.query(Q,k=10);ww=1/(d+.004)**2;ww/=ww.sum(1,keepdims=True);w=(W[i]*ww[...,None]).sum(1)
        a=fwd((G/H)[:,[2,1]]);jn=np.stack([G[:,0]/H/kx,a[:,1],a[:,0]],1);print(n,'kx',kx.round(2),kb.round(2),'dyst',d[:,0].mean().round(3))
        for a,b in(('Left','Right'),('Right','Left')):   # nogi nie mogą się mieszać
            s=1 if a=='Left' else -1;bad=np.array([names[q].startswith(b) for q in range(nb)]);w[np.ix_(P[:,0]*s>.02,bad)]=0
        w/=w.sum(1,keepdims=True)
    o=np.argsort(-w,1)[:,:4];v=np.take_along_axis(w,o,1);v/=v.sum(1,keepdims=True)
    np.savez(f'{OUT}/{n}.npz',P=P,N=m['N'],U=m['U'],I=m['I'],J=o,W=v)
    for k,x in dict(P=P.astype('<f4'),N=m['N'].astype('<f4'),U=m['U'].astype('<f4'),I=m['I'].astype('<u4'),J=o.astype('u1'),W=v.astype('<f4')).items():x.tofile(f'{OUT}/{n}.{k}')
    m['C'].resize((1024,1024),Image.LANCZOS).save(f'{OUT}/{n}_c.webp',quality=80);m['NM'].resize((512,512),Image.LANCZOS).save(f'{OUT}/{n}_n.webp',quality=82)
    meta['birds'][n]=dict(size=size[n],joints=jn.round(5).tolist())
json.dump(meta,open(OUT+'/meta.json','w'))
