// Podmienia polskie napisy w kodzie na angielskie. Wejście: katalog gry, plik z tłumaczeniem (JSON), katalog wyjściowy, moduły acorn
const fs=require('fs');const [,,G,TJ,O,M]=process.argv;const acorn=require(M+'/acorn'),walk=require(M+'/acorn-walk'),{T,ZDANIA}=JSON.parse(fs.readFileSync(TJ));
const PL=/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/,miss=[],used=new Set();
for(const f of ['data','logic','models','zaklad', 'waga','plac','scene','vr','main']){let s=fs.readFileSync(`${G}/js/${f}.js`,'utf8');
for(const [a,b] of ZDANIA[f]||[]){const n=s.split(a).length-1;if(n!==1)miss.push(`${f}: zdanie ${n}x: ${a.slice(0,70)}`);s=s.replace(a,()=>b)}
const E=[];walk.full(acorn.parse(s,{ecmaVersion:'latest'}),n=>{let v;if(n.type==='Literal'&&typeof n.value==='string')v=n.value;else if(n.type==='TemplateElement')v=n.value.raw;else return;const key=n.type==='Literal'?v:v;
if(Object.hasOwn(T,key)){used.add(key);E.push([n.start,n.end,n.type==='Literal'?JSON.stringify(T[key]):T[key]])}else if(PL.test(v)&&!/uniform|precision/.test(v))miss.push(`${f}: ${JSON.stringify(v)}`)});
E.sort((a,b)=>b[0]-a[0]);for(const [a,b,t] of E)s=s.slice(0,a)+t+s.slice(b);acorn.parse(s,{ecmaVersion:'latest'});fs.writeFileSync(`${O}/${f}.js`,s)}
if(miss.length){console.error('BRAK TŁUMACZENIA:\n'+miss.join('\n'));process.exit(1)}
const un=Object.keys(T).filter(k=>!used.has(k));if(un.length)console.log('nieużyte:',un.map(k=>JSON.stringify(k)).join(' '));
