// Executa todas as suítes em sequência e resume o resultado (cada suíte grava results/<nome>.json)
const {spawnSync}=require('child_process');const fs=require('fs'),path=require('path');
const only=process.argv.slice(2);const S=['board','sync','training','learn','openings','academy','lessons','tree','plans','adaptive','repertoire','models','accuracy','ui','upgrade'].filter(s=>!only.length||only.includes(s));
const out=[];for(const s of S){console.log(`\n=== ${s} ===`);const t=Date.now();const r=spawnSync(process.execPath,[path.join(__dirname,s+'.js')],{stdio:'inherit'});out.push({s,code:r.status,sec:Math.round((Date.now()-t)/1000)})}
console.log('\n=== resumo ===');for(const o of out){let n='';try{const j=JSON.parse(fs.readFileSync(path.join(__dirname,'results',o.s+'.json'),'utf8'));n=`${j.results.filter(r=>r.c).length}/${j.results.length}`}catch(e){}console.log(`${o.code===0?'OK   ':'FALHA'} ${o.s.padEnd(9)} ${n.padEnd(7)} ${o.sec} s`)}
process.exit(out.some(o=>o.code!==0)?1:0);
