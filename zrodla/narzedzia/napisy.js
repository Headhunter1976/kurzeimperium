// Wyciąga z kodu wszystkie napisy, które widzi gracz (node napisy.js <katalog gry> <katalog z acorn>)
const fs=require('fs'),path=require('path');const G=process.argv[2],A=process.argv[3];const acorn=require(path.join(A,'node_modules/acorn')),walk=require(path.join(A,'node_modules/acorn-walk'));
const PL=/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/,out={};
for(const f of ['data','logic','models','scene','zaklad','real','vr','main']){const s=fs.readFileSync(`${G}/js/${f}.js`,'utf8'),L=[];
walk.full(acorn.parse(s,{ecmaVersion:'latest'}),n=>{let v,a,b;if(n.type==='Literal'&&typeof n.value==='string'){v=n.value;a=n.start;b=n.end}else if(n.type==='TemplateElement'){v=n.value.raw;a=n.start;b=n.end}else return;L.push([a,b,v])});L.sort((x,y)=>x[0]-y[0]);out[f]=L}
fs.writeFileSync(process.argv[4],JSON.stringify(out));
