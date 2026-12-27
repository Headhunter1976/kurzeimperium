# Ludzie: szkielet dobrany do sylwetki, wagi z Blendera (automatic weights), ruchy liczone wzorami.
import sys,json,importlib.util,numpy as np,bpy
from PIL import Image
from scipy.spatial.transform import Rotation as Q
SRC,O=sys.argv[1],sys.argv[2]
sp=open(__file__.replace('ludzie.py','rig.py')).read();ns={'sys':type('s',(),{'argv':['',SRC,O]})};exec(sp[:sp.index("j,acc,img=load(SRC+'/farm.glb')")],ns);load,mesh=ns['load'],ns['mesh']
N=['Hips','Spine','Chest','Neck','Head']+[s+b for s in('L','R') for b in('Arm','Fore','Hand','Leg','Shin','Foot')]
PAR=[-1,0,1,2,3, 2,5,6,0,8,9, 2,11,12,0,14,15];ix={n:i for i,n in enumerate(N)}
# piksele z rzutów: x od osi, wysokość od ziemi, z do przodu (510 px = wzrost)
def sk(hip,sh,el,wr,leg,kn,an,z,rs=None):
    J=[(0,hip,z[0]),(0,hip+50,z[1]),(0,hip+108,z[2]),(0,z[7],z[3]),(0,z[7]+24,z[4])];out=J
    for s in(1,-1):
        S,E,W=(rs if rs and s<0 else (sh,el,wr));out=out+[(s*S[0],S[1],S[2]),(s*E[0],E[1],E[2]),(s*W[0],W[1],W[2]),(s*leg[0],leg[1],leg[2]),(s*kn[0],kn[1],kn[2]),(s*an[0],an[1],an[2])]
    return np.array(out,float)/510
SK=dict(man=sk(268,(66,412,-15),(76,338,-15),(86,258,5),(32,262,-5),(40,148,-2),(45,36,-20),(-3,-5,-8,-12,-2,0,0,434)),
 woman=sk(272,(54,404,-12),(71,320,-10),(85,264,0),(28,262,-6),(32,150,-4),(33,36,-10),(-8,-4,0,-3,3,0,0,432)),
 farmer=sk(258,(60,396,-18),(80,322,-15),(101,278,0),(32,250,-4),(42,145,-5),(47,42,-14),(-4,-6,-8,-8,0,0,0,424),rs=((60,396,-18),(76,306,-25),(102,316,42))),
 lady=sk(262,(58,396,-20),(103,346,-44),(64,298,2),(32,256,-6),(38,155,-6),(48,42,-14),(-6,-6,-8,-10,0,0,0,428)))
tall=dict(man=1.78,woman=1.68,farmer=1.84,lady=1.76)
META=dict(names=N,parent=PAR,birds={});prep={}
for n in SK:
    j,a,im=load(f'{SRC}/{n}.glb');m,_=mesh(j,a,im);P=m['P'].copy();P[:,1]-=P[:,1].min();P/=P[:,1].max()
    key=np.round(P*3000).astype(int);u,f,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);V=P[f];F=inv[m['I']].reshape(-1,3);F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
    bpy.ops.wm.read_factory_settings(use_empty=True);me=bpy.data.meshes.new(n);me.from_pydata([(p[0],-p[2],p[1]) for p in V*2],[],F.tolist());me.update();ob=bpy.data.objects.new(n,me);bpy.context.collection.objects.link(ob)
    ar=bpy.data.armatures.new('a');ao=bpy.data.objects.new('a',ar);bpy.context.collection.objects.link(ao);bpy.context.view_layer.objects.active=ao;bpy.ops.object.mode_set(mode='EDIT');J=SK[n];tip={'Head':(0,.14,0),'Hand':(0,-.07,.01),'Foot':(0,-.05,.11)}
    B=lambda p:(p[0]*2,-p[2]*2,p[1]*2)
    for i,k in enumerate(N):
        e=ar.edit_bones.new(k);e.head=B(J[i]);c={'Hips':'Spine','Spine':'Chest','Chest':'Neck','Neck':'Head','LArm':'LFore','LFore':'LHand','LLeg':'LShin','LShin':'LFoot','RArm':'RFore','RFore':'RHand','RLeg':'RShin','RShin':'RFoot'}.get(k)
        t=J[ix[c]] if c else J[i]+np.array(next(v for q,v in tip.items() if k.endswith(q)));e.tail=B(t)
        if PAR[i]>=0:e.parent=ar.edit_bones[N[PAR[i]]]
    bpy.ops.object.mode_set(mode='OBJECT');ob.select_set(True);ao.select_set(True);bpy.context.view_layer.objects.active=ao
    try:bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    except Exception as x:print('auto',x)
    W=np.zeros((len(V),len(N)));gi={g.index:ix[g.name] for g in ob.vertex_groups if g.name in ix}
    for v in me.vertices:
        for g in v.groups:
            if g.group in gi:W[v.index,gi[g.group]]=g.weight
    bad=W.sum(1)<.05;print(n,'wierzch.',len(V),'bez wag',bad.sum())
    if bad.any():   # odcinki kości, najbliższa
        A=[];E=[]
        for i,k in enumerate(N):
            ch=[q for q in range(len(N)) if PAR[q]==i];A.append(J[i]);E.append(J[ch[0]] if ch else J[i]+np.array(next((v for q,v in tip.items() if k.endswith(q)),(0,.05,0))))
        A,E=np.array(A),np.array(E);p=V[bad][:,None];d=E-A;t=np.clip(((p-A)*d).sum(-1)/(d*d).sum(-1),0,1);D=np.linalg.norm(p-(A+d*t[...,None]),axis=-1);w=1/(D+.01)**6;W[bad]=w/w.sum(1,keepdims=True)
    X,Y,Z=(V*510).T
    if n=='farmer':   # widły trzymają się dłoni
        fork=((X<-70)&(Y>330)&(Z>26))|((X<-86)&(X>-112)&(Y<292)&(Z>18));W[fork]=0;W[fork,ix['RHand']]=1;print('widły',fork.sum())
    for s,o in(('L','R'),('R','L')):   # nogi osobno
        side=(X>4) if s=='L' else (X<-4);cols=[ix[o+k] for k in('Leg','Shin','Foot')];W[np.ix_(side&(Y<235),cols)]=0
    W/=W.sum(1,keepdims=True)+1e-9;w=W[inv];o=np.argsort(-w,1)[:,:4];v=np.take_along_axis(w,o,1);v/=v.sum(1,keepdims=True)
    np.savez(f'{O}/{n}.npz',P=P,N=m['N'],U=m['U'],I=m['I'],J=o,W=v)
    for k,x in dict(P=P.astype('<f4'),N=m['N'].astype('<f4'),U=m['U'].astype('<f4'),I=m['I'].astype('<u4'),J=o.astype('u1'),W=v.astype('<f4')).items():np.ascontiguousarray(x).tofile(f'{O}/{n}.{k}')
    m['C'].resize((1024,1024),Image.LANCZOS).save(f'{O}/{n}_c.webp',quality=80);META['birds'][n]=dict(size=tall[n],joints=J.round(5).tolist())
# --- ruchy ---
D=np.pi/180;rx=lambda a:Q.from_euler('x',a*D);e=lambda x=0,y=0,z=0:Q.from_euler('YXZ',[y*D,x*D,z*D]);bell=lambda p,c,w:np.exp(-((((p-c+.5)%1)-.5)/w)**2)
J0=SK['man'];SOLE=[(0,-36/510,-.02),(0,-36/510,.12)]
def fk(q,h):
    G=[None]*len(N);T=[None]*len(N)
    for i in range(len(N)):
        if PAR[i]<0:G[i]=q[i];T[i]=J0[i]+h
        else:G[i]=G[PAR[i]]*q[i];T[i]=T[PAR[i]]+G[PAR[i]].apply(J0[i]-J0[PAR[i]])
    return G,T
def ground(q,h):   # stopy zawsze dotykają ziemi
    G,T=fk(q,h);lo=min((T[ix[s+'Foot']]+G[ix[s+'Foot']].apply(p))[1] for s in'LR' for p in SOLE);h=h.copy();h[1]-=lo;return h
def legs(q,pit,off=0,both=None):pass
clips={};rows=[];hips=[]
def clip(name,n,f,stand=True):
    clips[name]=[len(rows),n]
    for k in range(n):
        q=[Q.identity() for _ in N];h=np.zeros(3);h=f(k/n,q,h);h=np.zeros(3) if h is None else h
        if stand:h=ground(q,h)
        rows.append([x.as_quat() for x in q]);hips.append(h)
S=lambda p,k=1,o=0:np.sin(2*np.pi*(p*k+o));C=lambda p,k=1,o=0:np.cos(2*np.pi*(p*k+o))
def arms(q,l=0,r=0,fl=-10,fr=-10,inn=4):
    q[ix['LArm']]=e(l,0,-inn);q[ix['RArm']]=e(r,0,inn);q[ix['LFore']]=rx(fl);q[ix['RFore']]=rx(fr)
def idle(p,q,h):
    b=S(p,2);sw=S(p);q[0]=e(0,0,sw*1.2);q[1]=e(.8*b,0,-sw*1.2);q[2]=e(.8*b,2*sw,0);q[4]=e(1.5*S(p,1,.2),13*S(p,1,.1),0);arms(q,1.5*b,1.5*b,-9-1.5*b,-9-1.5*b);q[ix['LLeg']]=e(0,0,-sw*1.2);q[ix['RLeg']]=e(0,0,-sw*1.2);return np.array([sw*.006,0,0])
clip('Idle',90,idle)
def walk(p,q,h):
    for s,o in(('L',0),('R',.5)):
        f=(p+o)%1;q[ix[s+'Leg']]=rx(-24*C(f)-4);q[ix[s+'Shin']]=rx(4+60*bell(f,.73,.105)+15*bell(f,.13,.08));q[ix[s+'Foot']]=rx(20*bell(f,.6,.07)-10*bell(f,.93,.12)+6*bell(f,.06,.05))
    q[0]=e(2,-6*C(p),-2.2*S(p));q[1]=e(1,5*C(p),1.5*S(p));q[2]=e(0,6*C(p),.8*S(p));q[4]=e(-2,-5*C(p),0);arms(q,20*C(p),-20*C(p),-16+9*C(p),-16-9*C(p),3)
clip('Walk',30,walk)
def work(p,q,h):
    k=.5-.5*C(p);k=min(1,k*1.5);q[0]=e(26*k);q[1]=e(20*k);q[2]=e(14*k);q[4]=e(-14*k,4*S(p,2),0)
    for s in'LR':q[ix[s+'Leg']]=rx(-26*k-26*k);q[ix[s+'Shin']]=rx(44*k);q[ix[s+'Foot']]=rx(-18*k)
    m=6*S(p,4)*k;arms(q,-62*k+m,-62*k-m,-12-12*k,-12-12*k,6);return np.array([0,0,-.07*k])
clip('Work',60,work)
def talk(p,q,h):
    idle(p,q,h);k=np.clip(2.2*np.sin(np.pi*p)**2,0,1);q[ix['RArm']]=e(-34*k,0,4-10*k);q[ix['RFore']]=e(-9-(62+13*S(p,4))*k,0,0);q[ix['RHand']]=e(-10*k,0,0);q[4]=e(4*S(p,3),6*S(p),3*S(p,1,.3))
clip('Talk',90,talk)
def bike(p,q,h):
    q[0]=e(14);q[1]=e(8);q[2]=e(6);q[3]=e(-8);q[4]=e(-16);arms(q,-78,-78,-14,-14,-3)
    for s,o in(('L',0),('R',.5)):a=C(p,1,o);b=S(p,1,o);q[ix[s+'Leg']]=e(-66-22*a-0,0,0);q[ix[s+'Shin']]=rx(72+24*a+10*b);q[ix[s+'Foot']]=rx(-6+8*b)
clip('Bike',30,bike,False)
rows=np.array(rows);np.round(rows*32767).astype('<i2').tofile(O+'/anim.bin');np.round(np.array(hips)*32767).astype('<i2').tofile(O+'/hip.bin');META.update(clips=clips,frames=len(rows));json.dump(META,open(O+'/meta.json','w'));print(clips)
