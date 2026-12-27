// Odchudza siatki do trzech poziomów szczegółów i pakuje
import fs from 'fs';import {MeshoptSimplifier as S,MeshoptEncoder as E} from 'meshoptimizer';await S.ready;await E.ready;S.useExperimentalFeatures=true;
const O=process.argv[2],f=(n,k,T)=>{const b=fs.readFileSync(`${O}/${n}.${k}`);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};const meta=JSON.parse(fs.readFileSync(O+'/meta.json'));
for(const n of Object.keys(meta.birds)){meta.birds[n].lod=[];const parts=[];let off=0;
for(const[t,far]of(process.argv[3]?[[7000,0],[2200,1],[600,1]]:[[5200,0],[1500,1],[380,1]])){const q=far?'w':'',P=f(n,q+'P',Float32Array),N=f(n,q+'N',Float32Array),I=f(n,q+'I',Uint32Array),J=f(n,q+'J',Uint8Array),W=f(n,q+'W',Float32Array),U=far?f(n,'wC',Uint8Array):f(n,'U',Float32Array),c=P.length/3,K=far?6:5,A=new Float32Array(c*K);
for(let i=0;i<c;i++){A.set(N.subarray(i*3,i*3+3),i*K);if(far)for(let k=0;k<3;k++)A[i*K+3+k]=U[i*3+k]/255;else A.set(U.subarray(i*2,i*2+2),i*K+3)}
const[ix,err]=S.simplifyWithAttributes(I,P,3,A,K,far?[.25,.25,.25,.5,.5,.5]:[.35,.35,.35,.6,.6],null,t*3,1,[]);
const map=new Map(),idx=new Uint16Array(ix.length);ix.forEach((v,i)=>{let k=map.get(v);if(k===undefined)map.set(v,k=map.size);idx[i]=k});const v=map.size,buf=Buffer.alloc(v*24+idx.length*2+(idx.length%2)*2);
for(const[s,d]of map){const o=d*24;for(let k=0;k<3;k++)buf.writeInt16LE(Math.round(P[s*3+k]*30000/1.2),o+k*2);for(let k=0;k<3;k++)buf.writeInt8(Math.max(-127,Math.min(127,Math.round(N[s*3+k]*127))),o+8+k);if(far)for(let k=0;k<3;k++)buf[o+12+k]=U[s*3+k];else for(let k=0;k<2;k++)buf.writeUInt16LE(Math.max(0,Math.min(65535,Math.round(U[s*2+k]*65535))),o+12+k*2);let w=[0,1,2,3].map(k=>Math.round(W[s*4+k]*255));w[0]+=255-w.reduce((a,b)=>a+b);for(let k=0;k<4;k++){buf[o+16+k]=J[s*4+k];buf[o+20+k]=w[k]}}
Buffer.from(idx.buffer).copy(buf,v*24);meta.birds[n].lod.push({o:off,v,i:idx.length});off+=buf.length;parts.push(buf);console.log(n,'tri',idx.length/3,'verts',v,'blad',err.toFixed(3))}
fs.writeFileSync(`${O}/${n}.bin`,Buffer.concat(parts))}fs.writeFileSync(O+'/meta.json',JSON.stringify(meta));
