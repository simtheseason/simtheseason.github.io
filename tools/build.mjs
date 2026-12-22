// Build the Sim The Season Games website from the Claude artifact's page.
// usage: node build.mjs <artifact.html> <outdir> <siteUrl>
import fs from 'fs'; import path from 'path'; import {minify} from 'terser'; import * as acorn from 'acorn';
const [,, src, out, U='https://simtheseason.github.io/'] = process.argv;
let s = fs.readFileSync(src,'utf8');
const a = s.indexOf('<!DOCTYPE html>'); const b = s.lastIndexOf('</html>');
if (a >= 0 && b > a) s = s.slice(a, b + 7);
s = s.replace(/<meta name="claude:search"[^>]*>\n?/g,'').replace(/<meta name="description"[^>]*>\n?/g,'');
const head = `<meta name="description" content="Daily football games from Sim The Season: Guess the Player, Beat THE SIM, Then vs Now, Football Grid, Higher or Lower, Imposter, Penalties and Budget XI. New puzzles every day.">
<link rel="canonical" href="${U}">
<link rel="icon" href="favicon-32.png" sizes="32x32">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta property="og:type" content="website"><meta property="og:url" content="${U}">
<meta property="og:title" content="Sim The Season Games">
<meta property="og:description" content="8 daily football games: Guess the Player, Beat THE SIM, Football Grid, Penalties and more. New puzzles every day.">
<meta property="og:image" content="${U}og-image.png"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="style.css">`;
fs.mkdirSync(out,{recursive:true});
// styles -> style.css
let css=''; s = s.replace(/<style>([\s\S]*?)<\/style>\n?/g,(m,c)=>{css+=c+'\n';return '';});
css = css.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\s*\n\s*/g,'\n');
fs.writeFileSync(path.join(out,'style.css'),css);
s = s.replace('</title>','</title>\n'+head);
// scripts -> minified chunks (<60 KB each, split only between top-level statements)
const LIMIT=63000; let n=0; const files=[];
const scripts=[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)];
for (const m of scripts){
  let code=m[1];
  try{ const A=acorn.parse(code,{ecmaVersion:'latest'}); const st=A.body;
    if(st.length===1&&st[0].type==='ExpressionStatement'&&st[0].expression.type==='CallExpression'&&!st[0].expression.arguments.length){
      const f=st[0].expression.callee; if((f.type==='ArrowFunctionExpression'||f.type==='FunctionExpression')&&!f.params.length&&!f.async&&f.body.type==='BlockStatement'&&code.length>60000){
        const inner=f.body.body; if(!inner.some(x=>x.type==='ReturnStatement')) code=code.slice(f.body.start+1,f.body.end-1); } } }catch(e){}
  console.error('script',code.length);
  const min=(await minify(code,{ecma:2020,compress:{passes:2,sequences:false,join_vars:false},mangle:true,format:{comments:false}})).code;
  const ast=acorn.parse(min,{ecmaVersion:'latest'}); let chunk='',tags='';
  const flush=()=>{ if(!chunk) return; const f=`js${++n}.js`; fs.writeFileSync(path.join(out,f),chunk); files.push([f,chunk.length]); tags+=`<script src="${f}"></script>`; chunk=''; };
  for (const st of ast.body){ const t=min.slice(st.start,st.end); const tb=Buffer.byteLength(t); if(tb>LIMIT) throw new Error('statement too big: '+tb+' bytes'); if(Buffer.byteLength(chunk)+tb+1>LIMIT) flush(); chunk+=t+'\n'; }
  flush(); s = s.replace(m[0], tags);
}
s=s.replace('<div id="app">','<div id="app" role="main">').replace('<canvas id="shards">','<canvas id="shards" aria-hidden="true">').replace('<canvas id="ripples">','<canvas id="ripples" aria-hidden="true">');
fs.writeFileSync(path.join(out,'index.html'),s);
console.log(JSON.stringify({index:s.length,css:css.length,files}));
