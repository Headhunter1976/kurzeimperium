# Dla dalszych poziomów: kolor z tekstury zapisany w wierzchołkach, siatka zszyta w jedną całość
import sys,numpy as np
from PIL import Image
from scipy.spatial import cKDTree
O=sys.argv[1]
for n in sys.argv[2].split(','):
    d=np.load(f'{O}/{n}.npz');P,U,I=d['P'],d['U'],d['I'];C=np.asarray(Image.open(f'{O}/{n}_c.webp').convert('RGB')).astype(float);s=C.shape[0]
    xy=np.clip((U*s).astype(int),0,s-1);c=C[xy[:,1],xy[:,0]]
    key=np.round(P*4000).astype(int);u,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.reshape(-1);k=len(u);cnt=np.bincount(inv,minlength=k)[:,None]
    f=lambda a:np.stack([np.bincount(inv,a[:,i],minlength=k) for i in range(a.shape[1])],1)
    WP=f(P)/cnt;WN=f(d['N']);WN/=np.linalg.norm(WN,axis=1,keepdims=True)+1e-9;WC=f(c)/cnt
    J=np.zeros((k,4),'u1');W=np.zeros((k,4),'f4');J[inv]=d['J'];W[inv]=d['W'];T=inv[I].reshape(-1,3);T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
    for q,x in dict(P=WP.astype('<f4'),N=WN.astype('<f4'),C=np.round(WC).astype('u1'),I=T.astype('<u4').reshape(-1),J=J,W=W).items():np.ascontiguousarray(x).tofile(f'{O}/{n}.w{q}')
    print(n,k,len(T))
