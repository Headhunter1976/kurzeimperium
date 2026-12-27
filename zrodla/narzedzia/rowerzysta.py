# Poza na rowerze: ręce na chwytach, stopy na pedałach. Podmienia klatki ruchu "Bike" w anim.bin (te same wymiary co makeBike w js/models.js).
import sys,json,numpy as np
from scipy.spatial.transform import Rotation as Q
O=sys.argv[1];m=json.load(open(O+'/meta.json'));N=m['names'];PAR=m['parent'];ix={n:i for i,n in enumerate(N)};S=m['birds']['man']['size'];J=np.array(m['birds']['man']['joints'])*S;s0,n=m['clips']['Bike']
A=np.fromfile(O+'/anim.bin','<i2').reshape(-1,len(N),4).copy();H=np.fromfile(O+'/hip.bin','<i2').reshape(-1,3).copy()
BB=np.array([0,.29,-.08]);CR=.165;SEAT=np.array([0,.955,-.25]);GRIP=np.array([.262,1.075,.235]);rx=lambda a:Q.from_euler('x',a,degrees=True)
def ab(a,b):   # najkrótszy obrót a na b
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b);d=a@b;q=np.append(c,1+d);return Q.from_quat(q/np.linalg.norm(q))
def mid(P,T,l1,l2,bend):
    d=T-P;L=min(np.linalg.norm(d),(l1+l2)*.999);u=d/np.linalg.norm(d);a=(l1*l1-l2*l2+L*L)/(2*L);h=np.sqrt(max(0,l1*l1-a*a));b=bend-u*(bend@u);b/=np.linalg.norm(b);return P+u*a+b*h,P+u*L
mx=0
for f in range(n):
    th=2*np.pi*f/n;G=[None]*len(N);X=[None]*len(N);loc={'Hips':rx(12)*Q.from_euler('z',1.5*np.sin(th),degrees=True),'Spine':rx(7),'Chest':rx(5),'Neck':rx(-10),'Head':rx(-13)};q=[loc.get(k,Q.identity()) for k in N];h=SEAT-J[0]
    def fk(i):
        p=PAR[i];G[i]=q[i] if p<0 else G[p]*q[i];X[i]=J[i]+h if p<0 else X[p]+G[p].apply(J[i]-J[p])
    for i in range(5):fk(i)
    for s,sg,o in(('L',1,0),('R',-1,np.pi)):
        a,b,c=ix[s+'Leg'],ix[s+'Shin'],ix[s+'Foot'];p=PAR[a];X[a]=X[p]+G[p].apply(J[a]-J[p]);ped=BB+np.array([sg*.115,CR*np.cos(th+o),CR*np.sin(th+o)]);tilt=8+10*np.sin(th+o-.5);foot=rx(tilt);T=ped-foot.apply(np.array([0,-.105,.085]))
        l1=np.linalg.norm(J[b]-J[a]);l2=np.linalg.norm(J[c]-J[b]);K,E=mid(X[a],T,l1,l2,np.array([sg*.12,.35,1.]));mx=max(mx,np.linalg.norm(E-T));G[a]=ab(J[b]-J[a],K-X[a]);G[b]=ab(J[c]-J[b],E-K);G[c]=foot;q[a]=G[p].inv()*G[a];q[b]=G[a].inv()*G[b];q[c]=G[b].inv()*G[c]
        a,b,c=ix[s+'Arm'],ix[s+'Fore'],ix[s+'Hand'];p=PAR[a];X[a]=X[p]+G[p].apply(J[a]-J[p]);T=GRIP*np.array([sg,1,1])+np.array([sg*.005,.035,-.075])
        l1=np.linalg.norm(J[b]-J[a]);l2=np.linalg.norm(J[c]-J[b]);K,E=mid(X[a],T,l1,l2,np.array([sg*.55,-1.,-.25]));mx=max(mx,np.linalg.norm(E-T));G[a]=ab(J[b]-J[a],K-X[a]);G[b]=ab(J[c]-J[b],E-K);G[c]=rx(-62)*Q.from_euler('y',sg*10,degrees=True);q[a]=G[p].inv()*G[a];q[b]=G[a].inv()*G[b];q[c]=G[b].inv()*G[c]
    A[s0+f]=np.round(np.array([x.as_quat() for x in q])*32767);H[s0+f]=np.round(h/S*32767)
A.astype('<i2').tofile(O+'/anim.bin');H.astype('<i2').tofile(O+'/hip.bin');print('największy brak zasięgu cm',round(mx*100,2))
