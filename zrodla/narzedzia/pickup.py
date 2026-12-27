# Pickup: trzy "kości" (nadwozie i dwie osie), żeby koła się kręciły
import sys,json,numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation as Q
SRC,O=sys.argv[1],sys.argv[2];sp=open(__file__.replace('pickup.py','rig.py')).read();ns={'sys':type('s',(),{'argv':['',SRC,O]})};exec(sp[:sp.index("j,acc,img=load(SRC+'/farm.glb')")],ns)
j,a,im=ns['load'](SRC+'/pickup.glb');m,_=ns['mesh'](j,a,im);P=m['P'].copy();P[:,1]-=P[:,1].min();h=P[:,1].max();P/=h
AX=[]
for s in(1,-1):   # środek koła = środek najniższych punktów po bokach
    q=(P[:,1]<.03)&(np.sign(P[:,2])==s);z=np.median(P[q,2]);w=(abs(P[:,2]-z)<.2)&(P[:,1]<.36)&(abs(P[:,0])>.3);AX.append(z);print('oś',z.round(3),q.sum())
r=.176;J=np.zeros((len(P),4),int);W=np.zeros((len(P),4));W[:,0]=1
for i,z in enumerate(AX):J[(np.hypot(P[:,1]-r,P[:,2]-z)<r*1.03)&(abs(P[:,0])>.25),0]=i+1
print('koła',(J[:,0]>0).sum(),'dł',np.ptp(P[:,2]).round(2))
np.savez(O+'/pickup.npz',P=P,N=m['N'],U=m['U'],I=m['I'],J=J,W=W)
for k,x in dict(P=P.astype('<f4'),N=m['N'].astype('<f4'),U=m['U'].astype('<f4'),I=m['I'].astype('<u4'),J=J.astype('u1'),W=W.astype('<f4')).items():np.ascontiguousarray(x).tofile(f'{O}/pickup.{k}')
m['C'].resize((1024,1024),Image.LANCZOS).save(O+'/pickup_c.webp',quality=82);n=24
rows=np.array([[[0,0,0,1]]+[Q.from_euler('x',360*f/n,degrees=True).as_quat()]*2 for f in range(n)]);np.round(rows*32767).astype('<i2').tofile(O+'/anim.bin');np.zeros((n,3),'<i2').tofile(O+'/hip.bin')
json.dump(dict(names=['b','f','r'],parent=[-1,0,0],clips=dict(Stop=[0,1],Roll=[0,n]),frames=n,birds=dict(pickup=dict(size=2.05,joints=[[0,0,0]]+[[0,r,float(z)] for z in AX]))),open(O+'/meta.json','w'))
