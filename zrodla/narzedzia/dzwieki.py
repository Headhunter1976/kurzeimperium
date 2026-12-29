# Wycina i czyści nagrania (oryginały CC0 z freesound.org, spis w ZRODLA.txt) i zapisuje js/sounds-data.js
import sys,subprocess,base64,json,pathlib,numpy as np,scipy.io.wavfile as W,scipy.signal as S
SRC=pathlib.Path(sys.argv[1]); OUT=pathlib.Path(sys.argv[2]); R=44100
def load(f):
    r,x=W.read(SRC/f); x=x.astype(float)/32768; x=x if x.ndim==1 else x.mean(1); assert r==R; return x
def filt(x,hp=0,lp=0):
    if hp: x=S.sosfiltfilt(S.butter(3,hp,'hp',fs=R,output='sos'),x)
    if lp: x=S.sosfiltfilt(S.butter(3,lp,'lp',fs=R,output='sos'),x)
    return x
def gate(x,db=14,prof=None):   # odejmuje stały szum tła, mierzony w najcichszych miejscach
    f,t,Z=S.stft(x,R,nperseg=1024,noverlap=768); A=np.abs(Z); n=np.percentile(A,12,axis=1,keepdims=True)*1.9 if prof is None else prof
    g=np.clip((A-n)/np.maximum(A,1e-9),10**(-db/20),1); g=S.convolve2d(g,np.ones((3,3))/9,mode='same',boundary='symm'); _,y=S.istft(Z*g,R,nperseg=1024,noverlap=768); return y[:len(x)]
def cut(f,a,b,hp=150,lp=0,g=0,fi=.006,fo=.05,peak=.85):
    x=load(f); x=filt(x,hp,lp); x=gate(x,g) if g else x; x=x[int(a*R):int(b*R)].copy(); i,o=int(fi*R),int(fo*R); x[:i]*=np.linspace(0,1,i); x[-o:]*=np.linspace(1,0,o)**1.5; return x/np.abs(x).max()*peak
def bed(f,hp,lp=0,g=0,rms=.09,a=0,b=5):
    x=load(f)[int(a*R):int(b*R)]; x=filt(x,hp,lp); x=gate(x,g) if g else x; x=x/np.sqrt(np.mean(x**2))*rms; return np.tanh(x*1.2)/1.2
def around(f,t,hp=200,g=12,before=.03,mx=.3):   # jedno gdaknięcie wokół chwili t: od ciszy do ciszy
    x=filt(load(f),hp); x=gate(x,g); e=np.convolve(np.abs(x),np.ones(441)/441,'same'); i=int(t*R); w=e[max(0,i-3500):i+3500]; p=max(0,i-3500)+int(w.argmax()); th=e[p]*.09; a=p; b=p
    while a>0 and e[a]>th and p-a<.14*R: a-=1
    while b<len(e)-1 and e[b]>th and b-p<mx*R: b+=1
    y=x[max(0,a-200):b+500].copy(); n=min(300,len(y)//5); y[:n]*=np.linspace(0,1,n); y[-n*2:]*=np.linspace(1,0,n*2); return y/np.abs(y).max()*.85
C={}
for i,(f,t) in enumerate([('3-187549-A-6.wav',.52),('3-187549-A-6.wav',.76),('3-187549-A-6.wav',1.25),('3-187549-B-6.wav',.48),('3-187549-B-6.wav',.70),('4-197103-A-6.wav',.30),('4-197103-A-6.wav',.55),('4-197103-A-6.wav',3.42),('4-197103-A-6.wav',3.90),('4-232495-A-6.wav',2.18),('4-232495-A-6.wav',2.58)]): C[f'kl{i+1}']=around(f,t)
C['jajo1']=cut('4-232495-A-6.wav',.82,1.52,g=10); C['jajo2']=cut('4-232495-A-6.wav',1.96,3.42,g=10); C['jajo3']=cut('4-197103-A-6.wav',.0,2.9,g=10,fo=.12)
C['pieje1']=cut('5-200334-B-1.wav',.52,2.55,fo=.2); C['pieje2']=cut('5-200339-A-1.wav',1.3,3.4,fo=.25); C['pieje3']=cut('5-233160-A-1.wav',.25,2.0,fo=.15); C['pieje4']=cut('2-71162-A-1.wav',1.12,3.4,fo=.25)
x=filt(load('3-116135-A-1.wav'),2300); P=[(2.92,3.16),(3.10,3.30),(3.36,3.62),(3.62,3.82),(3.85,4.20),(4.42,4.62)]
for i,(a,b) in enumerate(P):
    y=x[int(a*R):int(b*R)].copy(); n=int(.015*R); y[:n]*=np.linspace(0,1,n); y[-n*2:]*=np.linspace(1,0,n*2); C[f'pisk{i+1}']=y/np.abs(y).max()*.8
C['drozd']=cut('2-122616-A-14.wav',2.45,4.5,hp=1200,g=8,fo=.3,peak=.7); C['ptak1']=cut('3-181132-A-14.wav',.35,.75,hp=1500,g=16,peak=.6); C['ptak2']=cut('3-181132-A-14.wav',3.2,3.55,hp=1500,g=16,peak=.6); C['ptak3']=cut('4-187769-B-14.wav',1.55,2.7,hp=1300,g=14,fo=.2,peak=.6)
C['stado']=bed('4-200330-A-6.wav',260,7000,9); C['stado2']=bed('4-234879-A-6.wav',260,7000,10,b=3.4)
C['ptaki']=bed('4-182795-A-14.wav',1400,0,9,.06); C['swierszcze']=bed('4-202749-A-13.wav',1800,0,3,.06); C['wiatr']=bed('3-117504-A-16.wav',90,1800,0,.09)
C['diesel']=bed('5-243773-A-44.wav',35,5000,0,.12); C['auto']=bed('3-154758-A-44.wav',35,4500,0,.12); C['ciezarowka']=bed('3-128160-A-44.wav',35,4500,0,.12)
C['drzwi']=cut('3-94355-A-33.wav',1.2,2.85,g=8,fo=.15,peak=.6); C['skrzyp']=cut('2-91912-B-33.wav',2.3,3.45,g=10,fo=.1,peak=.6)
OUT.mkdir(exist_ok=True); D={}
for k,x in C.items():
    W.write(OUT/f'{k}.wav',R,(np.clip(x,-1,1)*32767).astype('int16')); br='80k' if k.startswith(('kl','pisk','pt','dr','sw')) else '64k'
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',OUT/f'{k}.wav','-ac','1','-ar','44100','-b:a',br,OUT/f'{k}.mp3'],check=True); D[k]=base64.b64encode((OUT/f'{k}.mp3').read_bytes()).decode()
    print(k,round(len(x)/R,2),end='  ')
(pathlib.Path(__file__).parent.parent/'js/sounds-data.js').write_text('// Nagrania w MP3. Powstają z narzedzia/dzwieki.py\nconst CLIPS = '+json.dumps(D)+';\n'); print('\nrazem KB',sum(map(len,D.values()))//1024)
