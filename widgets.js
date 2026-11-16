/* Interactive tools used in study mode. Depends on core.js helpers (esc, mx, fm, wordsUpTo, sl, cnt). */
(function(){
const TOOLS = {};

/* --- language operations calculator --- */
TOOLS.lang = el => {
  el.innerHTML = `<div class="tt">מחשבון פעולות על שפות</div>
  <div class="td">כתבו שפה סופית (מילים מופרדות בפסיק, «ε» למילה הריקה), בחרו פעולה, וקבלו את כל המילים בתוצאה עד אורך 6.</div>
  <div class="fields"><div><label for="lg-in">השפה L</label><input type="text" id="lg-in" value="a, ab"></div>
  <div><label for="lg-op">פעולה</label><select id="lg-op"><option value="sq">L·L</option><option value="cube">L·L·L</option><option value="star" selected>L* (עד אורך 6)</option><option value="plus">L+ (עד אורך 6)</option><option value="rev">היפוך L^R</option><option value="pre">כל הרישות</option><option value="sub">כל תתי-המילים</option></select></div></div>
  <div class="out" id="lg-out"></div>`;
  const inp=el.querySelector('#lg-in'), op=el.querySelector('#lg-op'), out=el.querySelector('#lg-out');
  const run=()=>{
    const L=[...new Set(inp.value.split(',').map(s=>s.trim()).map(s=>s==='ε'||s==='e'?'':s.replace(/\s/g,'')))];
    const MAX=6; let R=new Set();
    const cat=(A,B)=>{const S=new Set();A.forEach(x=>B.forEach(y=>{if((x+y).length<=MAX)S.add(x+y);}));return S;};
    if(op.value==='sq') R=cat(L,L);
    else if(op.value==='cube') R=cat([...cat(L,L)],L);
    else if(op.value==='star'||op.value==='plus'){ let cur=new Set(op.value==='star'?['']:L.filter(w=>w.length<=MAX)); R=new Set(cur); if(op.value==='plus'){} for(let k=0;k<MAX+1;k++){ const nx=cat([...cur],L); let grew=false; nx.forEach(w=>{if(!R.has(w)){R.add(w);grew=true;}}); cur=nx; if(!grew)break; } }
    else if(op.value==='rev') L.forEach(w=>R.add([...w].reverse().join('')));
    else if(op.value==='pre') L.forEach(w=>{for(let i=0;i<=w.length;i++)R.add(w.slice(0,i));});
    else if(op.value==='sub') L.forEach(w=>{for(let i=0;i<=w.length;i++)for(let j=i;j<=w.length;j++)R.add(w.slice(i,j));});
    const arr=[...R].sort((a,b)=>a.length-b.length||a.localeCompare(b));
    out.innerHTML=`<div class="counter">${arr.length} מילים${(op.value==='star'||op.value==='plus')?' (עד אורך 6, השפה עצמה אינסופית אם יש בה מילה לא ריקה)':''}:</div><div class="wordlist">${arr.map(w=>`<span>${esc(sl(w))}</span>`).join('')||'∅'}</div>`;
  };
  inp.oninput=run; op.onchange=run; run();
};

/* --- DFA runner --- */
const DFAS = [
 {n:'מספר זוגי של b-ים', S:['E','O'], s:'E', F:['E'], al:'ab', d:{E:{a:'E',b:'O'},O:{a:'O',b:'E'}}},
 {n:'מסתיימות ב-ab', S:['q0','q1','q2'], s:'q0', F:['q2'], al:'ab', d:{q0:{a:'q1',b:'q0'},q1:{a:'q1',b:'q2'},q2:{a:'q1',b:'q0'}}},
 {n:'מכילות aa', S:['q0','q1','q2'], s:'q0', F:['q2'], al:'ab', d:{q0:{a:'q1',b:'q0'},q1:{a:'q2',b:'q0'},q2:{a:'q2',b:'q2'}}},
 {n:'#a mod 3 = 0', S:['0','1','2'], s:'0', F:['0'], al:'ab', d:{'0':{a:'1',b:'0'},'1':{a:'2',b:'1'},'2':{a:'0',b:'2'}}},
 {n:'כל רישא: |#a−#b| ≤ 1', S:['-1','0','+1','trap'], s:'0', F:['-1','0','+1'], al:'ab', d:{'-1':{a:'0',b:'trap'},'0':{a:'+1',b:'-1'},'+1':{a:'trap',b:'0'},'trap':{a:'trap',b:'trap'}}},
 {n:'a^m b^k, (m+k) mod 3 = 0', S:['A0','A1','A2','B0','B1','B2','trap'], s:'A0', F:['A0','B0'], al:'ab', d:{A0:{a:'A1',b:'B1'},A1:{a:'A2',b:'B2'},A2:{a:'A0',b:'B0'},B0:{a:'trap',b:'B1'},B1:{a:'trap',b:'B2'},B2:{a:'trap',b:'B0'},trap:{a:'trap',b:'trap'}}},
 {n:'#a > 1 וגם #b < 2', S:['a0b0','a1b0','a2b0','a0b1','a1b1','a2b1','trap'], s:'a0b0', F:['a2b0','a2b1'], al:'ab', d:{a0b0:{a:'a1b0',b:'a0b1'},a1b0:{a:'a2b0',b:'a1b1'},a2b0:{a:'a2b0',b:'a2b1'},a0b1:{a:'a1b1',b:'trap'},a1b1:{a:'a2b1',b:'trap'},a2b1:{a:'a2b1',b:'trap'},trap:{a:'trap',b:'trap'}}}
];
TOOLS.dfa = el => {
  el.innerHTML = `<div class="tt">מריץ אס״ד צעד-אחר-צעד</div>
  <div class="td">בחרו אוטומט, כתבו מילה, ולחצו "צעד" כדי לראות איך הזיכרון מתעדכן בכל אות. השורה המודגשת היא המצב הנוכחי, והתא הצהוב הוא המעבר הבא.</div>
  <div class="fields"><div><label for="df-p">אוטומט</label><select id="df-p">${DFAS.map((d,i)=>`<option value="${i}">${esc(d.n)}</option>`).join('')}</select></div>
  <div><label for="df-w">מילה</label><input type="text" id="df-w" value="abba"></div></div>
  <div class="row"><button type="button" class="btn" id="df-step">צעד ←</button><button type="button" class="btn ghost" id="df-all">הרץ עד הסוף</button><button type="button" class="btn ghost" id="df-reset">איפוס</button></div>
  <div class="out" id="df-out"></div>`;
  const sel=el.querySelector('#df-p'), w=el.querySelector('#df-w'), out=el.querySelector('#df-out');
  let pos=0;
  const render=()=>{
    const A=DFAS[+sel.value]; const word=w.value.replace(/[^ab]/g,'');
    if(word!==w.value) w.value=word;
    let q=A.s; const path=[q]; for(let i=0;i<pos;i++){ q=A.d[q][word[i]]; path.push(q); }
    const nextC = pos<word.length?word[pos]:null;
    let t=`<div class="tscroll"><table class="ttab"><tr><th>מצב</th>${[...A.al].map(c=>`<th>${c}</th>`).join('')}</tr>`;
    A.S.forEach(s=>{ t+=`<tr class="${s===q?'cur':''}"><td>${s===A.s?'→':''}${A.F.includes(s)?'*':''}${esc(s)}</td>${[...A.al].map(c=>`<td class="${s===q&&c===nextC?'hit':''}">${esc(A.d[s][c])}</td>`).join('')}</tr>`; });
    t+=`</table></div>`;
    let p='<b>'+esc(path[0])+'</b>'; for(let i=0;i<pos;i++) p+=` –${word[i]}→ <b>${esc(path[i+1])}</b>`;
    const read = `<span style="font-family:var(--f-mono);direction:ltr;unicode-bidi:isolate"><b>${esc(word.slice(0,pos))}</b>${esc(word.slice(pos))}</span>`;
    let v=''; if(pos===word.length){ const acc=A.F.includes(q); v=`<p class="verdict ${acc?'y':'n'}">${acc?'✓ המילה מתקבלת':'✗ המילה נדחית'} (הריצה הסתיימה ב-${esc(q)}, ${acc?'שהוא מקבל':'שאינו מקבל'})</p>`; }
    out.innerHTML = `<p>נקרא עד עכשיו: ${read} (${pos}/${word.length})</p><div class="path">${p}</div>${t}${v}`;
    el.querySelector('#df-step').disabled = pos>=word.length;
  };
  el.querySelector('#df-step').onclick=()=>{pos++;render();};
  el.querySelector('#df-all').onclick=()=>{pos=w.value.length;render();};
  el.querySelector('#df-reset').onclick=()=>{pos=0;render();};
  sel.onchange=()=>{pos=0;render();}; w.oninput=()=>{pos=0;render();};
  render();
};

/* --- regex tester --- */
TOOLS.regex = el => {
  el.innerHTML = `<div class="tt">בודק ביטויים רגולריים</div>
  <div class="td">כתבו ביטוי בסימון של הקורס («+» = או, «*» = כוכב, ε = ריקה; אין צורך בסימון חזקה, «a^+» כותבים «aa*»). מוצגות כל המילים שהביטוי מקבל עד האורך שנבחר. זו דרך טובה לבדוק ביטוי שכתבתם.</div>
  <div class="fields"><div style="grid-column:1/-1"><label for="rx-in">ביטוי</label><input type="text" id="rx-in" value="(a+ba*b)*ba*"></div>
  <div><label for="rx-len">אורך מקסימלי</label><select id="rx-len"><option>3</option><option>4</option><option selected>5</option><option>6</option></select></div>
  <div><label for="rx-w">בדיקת מילה</label><input type="text" id="rx-w" value="abab"></div></div>
  <div class="row" style="margin-bottom:6px">${['(a+ba*b)*ba*','(0+10)*1*','(0+10+110)*(ε+1+11)','(b+aa*bb)*(a*+aa*b)','(01+10)*(ε+0+1)','(a+bbaa)*bb*'].map(s=>`<button type="button" class="chip" data-rx="${s}">${s}</button>`).join('')}</div>
  <div class="out" id="rx-out"></div>`;
  const inp=el.querySelector('#rx-in'), len=el.querySelector('#rx-len'), tw=el.querySelector('#rx-w'), out=el.querySelector('#rx-out');
  el.querySelectorAll('[data-rx]').forEach(b=>b.onclick=()=>{inp.value=b.dataset.rx;run();});
  const run=()=>{
    const src=inp.value.replace(/\s/g,'');
    let al=[...new Set(src.replace(/[^a-z0-9]/g,''))].sort(); if(!al.length) al=['a','b'];
    let re; try{ re=new RegExp('^(?:'+src.replace(/ε/g,'').replace(/∅/g,'(?!)').replace(/\+/g,'|')+')$'); }catch(e){ out.innerHTML='<p class="verdict n">הביטוי לא תקין: בדקו שהסוגריים סגורים.</p>'; return; }
    const L=+len.value; const all=wordsUpTo(al,Math.min(L, al.length>2?4:L)); const acc=all.filter(w=>re.test(w));
    const t=tw.value.replace(/\s/g,''); const ok=re.test(t);
    out.innerHTML=`<p>המילה «${esc(sl(t))}»: <span class="verdict ${ok?'y':'n'}">${ok?'מתקבלת ✓':'לא מתקבלת ✗'}</span></p>
    <div class="counter">א״ב: {${al.join(',')}} · ${acc.length} מתוך ${all.length} המילים עד האורך הזה מתקבלות:</div><div class="wordlist">${acc.map(w=>`<span>${esc(sl(w))}</span>`).join('')||'(אף מילה)'}</div>`;
    out.innerHTML = fm(out.innerHTML);
  };
  inp.oninput=run; len.onchange=run; tw.oninput=run; run();
};

/* --- Nerode explorer --- */
const NER = [
 {n:'מסתיימות ב-ab', al:'ab', L:6, K:6, p:w=>w.endsWith('ab')},
 {n:'a*b*', al:'ab', L:6, K:6, p:w=>/^a*b*$/.test(w)},
 {n:'#a mod 2 ≠ #b mod 2 (מעל a,b,c)', al:'abc', L:4, K:4, p:w=>cnt(w,'a')%2!==cnt(w,'b')%2},
 {n:'a^m b^k, (m+k) mod 3 = 0', al:'ab', L:6, K:6, p:w=>/^a*b*$/.test(w)&&w.length%3===0},
 {n:'#a > 1 וגם #b < 2', al:'ab', L:6, K:6, p:w=>cnt(w,'a')>1&&cnt(w,'b')<2},
 {n:'כל רישא: −2 ≤ #a−#b ≤ 3', al:'ab', L:7, K:7, p:w=>{let d=0;for(const c of w){d+=c==='a'?1:-1;if(d<-2||d>3)return false;}return true;}},
 {n:'a^(3k+5t) מעל {a}', al:'a', L:14, K:14, p:w=>![1,2,4,7].includes(w.length)},
 {n:'מכילות a או bb, אבל לא את שתיהן (מעל a,b,c)', al:'abc', L:4, K:4, p:w=>(w.includes('a'))!==(w.includes('bb'))},
 {n:'a^n b^n (לא רגולרית!)', al:'ab', L:6, K:7, p:w=>{const m=/^(a*)(b*)$/.exec(w);return !!m&&m[1].length===m[2].length;}},
 {n:'ww (לא רגולרית!)', al:'ab', L:5, K:6, p:w=>w.length%2===0&&w.slice(0,w.length/2)===w.slice(w.length/2)}
];
TOOLS.nerode = el => {
  el.innerHTML = `<div class="tt">חוקר מחלקות שקילות</div>
  <div class="td">הכלי עובר על כל המילים הקצרות, ולכל אחת בודק אילו המשכים z מכניסים אותה לשפה. מילים עם אותה "חתימה" נמצאות באותה מחלקה. עבור שפה רגולרית המספר מתייצב. עבור שפה לא רגולרית הוא <b>ממשיך לגדול</b> כשמגדילים את האורך.</div>
  <div class="fields"><div style="grid-column:1/-1"><label for="nr-p">שפה</label><select id="nr-p">${NER.map((d,i)=>`<option value="${i}">${esc(d.n)}</option>`).join('')}</select></div>
  <div><label for="nr-L">אורך מילים מקסימלי</label><select id="nr-L"></select></div></div>
  <div class="out" id="nr-out"></div>
  <h4>מציאת מילה מפרידה</h4>
  <div class="fields"><div><label for="nr-x">x</label><input type="text" id="nr-x" value="a"></div><div><label for="nr-y">y</label><input type="text" id="nr-y" value="b"></div></div>
  <div id="nr-sep"></div>`;
  const sel=el.querySelector('#nr-p'), Ls=el.querySelector('#nr-L'), out=el.querySelector('#nr-out'), X=el.querySelector('#nr-x'), Y=el.querySelector('#nr-y'), sep=el.querySelector('#nr-sep');
  const fillL=()=>{const P=NER[+sel.value]; const opts=[]; for(let k=Math.max(2,P.L-3);k<=P.L;k++)opts.push(k); Ls.innerHTML=opts.map(k=>`<option ${k===P.L?'selected':''}>${k}</option>`).join('');};
  const run=()=>{
    const P=NER[+sel.value]; const al=[...P.al]; const W=wordsUpTo(al,+Ls.value); const Z=wordsUpTo(al,P.K);
    const groups=new Map();
    W.forEach(w=>{ const sig=Z.map(z=>P.p(w+z)?'1':'0').join(''); if(!groups.has(sig))groups.set(sig,[]); groups.get(sig).push(w); });
    const rows=[...groups.entries()];
    out.innerHTML=`<p><b>${rows.length}</b> מחלקות נמצאו בין המילים עד אורך ${Ls.value} (המשכים עד אורך ${P.K}).</p>
    <div class="tscroll"><table><tr><th>#</th><th>נציג</th><th>עוד מילים במחלקה</th><th>בשפה?</th></tr>${rows.map(([sig,ws],i)=>`<tr><td>${i+1}</td><td><span class="m" dir="ltr">${esc(sl(ws[0]))}</span>${/^0+$/.test(sig)?' (מלכודת)':''}</td><td><span class="m wrapok" dir="ltr">${ws.slice(1,6).map(w=>esc(sl(w))).join(', ')}${ws.length>6?' …':''}</span></td><td>${P.p(ws[0])?'✓':''}</td></tr>`).join('')}</table></div>`;
    sepRun();
  };
  const sepRun=()=>{
    const P=NER[+sel.value]; const x=X.value.replace(/\s/g,''), y=Y.value.replace(/\s/g,'');
    if([...x+y].some(c=>!P.al.includes(c))){ sep.innerHTML=`<p class="counter">השתמשו רק באותיות {${[...P.al].join(',')}}.</p>`; return; }
    const Z=wordsUpTo([...P.al], Math.min(P.K+1,9)); const z=Z.find(z=>P.p(x+z)!==P.p(y+z));
    sep.innerHTML = z===undefined ? `<p>לא נמצאה מילה מפרידה עד אורך ${Math.min(P.K+1,9)}, ולכן x ו-y כנראה <b>באותה מחלקה</b>.</p>`
      : `<p>z = <span class="m" dir="ltr">${esc(sl(z))}</span> מפרידה: <span class="m" dir="ltr">${esc(sl(x+z))}</span> ${P.p(x+z)?'∈':'∉'} L, אבל <span class="m" dir="ltr">${esc(sl(y+z))}</span> ${P.p(y+z)?'∈':'∉'} L. לכן x ו-y <b>במחלקות שונות</b>.</p>`;
  };
  sel.onchange=()=>{fillL();run();}; Ls.onchange=run; X.oninput=sepRun; Y.oninput=sepRun;
  fillL(); run();
};

/* --- pumping playground --- */
const PUMP = [
 {n:'a^n b^n, z = a⁴b⁴ (בחירה טובה)', z:'aaaabbbb', N:4, p:w=>{const m=/^(a*)(b*)$/.exec(w);return !!m&&m[1].length===m[2].length;}},
 {n:'#a = #b, z = (ab)⁴ (בחירה גרועה)', z:'abababab', N:4, p:w=>cnt(w,'a')===cnt(w,'b')},
 {n:'פלינדרומים, z = ba⁴b (בחירה גרועה)', z:'baaaab', N:4, p:w=>w===[...w].reverse().join('')},
 {n:'פלינדרומים, z = a⁴ba⁴ (בחירה טובה)', z:'aaaabaaaa', N:4, p:w=>w===[...w].reverse().join('')},
 {n:'a^(k²), z = a¹⁶ (n=4)', z:'a'.repeat(16), N:4, p:w=>/^a*$/.test(w)&&Number.isInteger(Math.sqrt(w.length))},
 {n:'a^m b^k, m≠k, z = a³b⁹ (טריק n!, n=3)', z:'aaabbbbbbbbb', N:3, p:w=>{const m=/^(a*)(b*)$/.exec(w);return !!m&&m[1].length!==m[2].length;}},
 {n:'a^m b^k, m≠k, z = a³b⁴ (בלי n!, בחירה גרועה)', z:'aaabbbb', N:3, p:w=>{const m=/^(a*)(b*)$/.exec(w);return !!m&&m[1].length!==m[2].length;}}
];
TOOLS.pump = el => {
  el.innerHTML = `<div class="tt">מגרש משחקים: למת הניפוח</div>
  <div class="td">כאן <b>אתם היריב</b>: בוחרים פירוק «z=uvw» (עם «|uv|≤n», «|v|≥1») וערך i, ורואים אם המילה המנופחת נשארת בשפה. בחירת z טובה היא כזו שכל פירוק נשבר עבור i כלשהו. הכלי בודק את זה בשבילכם.</div>
  <div class="fields"><div style="grid-column:1/-1"><label for="pm-p">שפה ומילה</label><select id="pm-p">${PUMP.map((d,i)=>`<option value="${i}">${esc(d.n)}</option>`).join('')}</select></div></div>
  <div class="fields">
   <div><label for="pm-u">|u|</label><div class="range"><input type="range" id="pm-u" min="0" max="3" value="0"><output id="pm-uo">0</output></div></div>
   <div><label for="pm-v">|v|</label><div class="range"><input type="range" id="pm-v" min="1" max="4" value="1"><output id="pm-vo">1</output></div></div>
   <div><label for="pm-i">i</label><div class="range"><input type="range" id="pm-i" min="0" max="8" value="2"><output id="pm-io">2</output></div></div>
  </div>
  <div class="out" id="pm-out"></div>`;
  const sel=el.querySelector('#pm-p'), U=el.querySelector('#pm-u'), V=el.querySelector('#pm-v'), I=el.querySelector('#pm-i'), out=el.querySelector('#pm-out');
  const lim=()=>{const P=PUMP[+sel.value]; U.max=P.N-1; if(+U.value>P.N-1)U.value=P.N-1; V.max=P.N-(+U.value); if(+V.value>+V.max)V.value=V.max;};
  const run=()=>{
    lim(); const P=PUMP[+sel.value]; const u=+U.value, v=+V.value, i=+I.value;
    el.querySelector('#pm-uo').textContent=u; el.querySelector('#pm-vo').textContent=v; el.querySelector('#pm-io').textContent=i;
    const z=P.z, su=z.slice(0,u), sv=z.slice(u,u+v), sw=z.slice(u+v);
    const zi=su+sv.repeat(i)+sw; const inL=P.p(zi);
    const survivors=[]; for(let a=0;a<P.N;a++)for(let b=1;a+b<=P.N;b++){ const xu=z.slice(0,a),xv=z.slice(a,a+b),xw=z.slice(a+b); let broke=null; for(let k=0;k<=8;k++){ if(!P.p(xu+xv.repeat(k)+xw)){broke=k;break;} } if(broke===null) survivors.push(`u=${sl(xu)}, v=${xv}`); }
    const show=s=>s.length>40?s.slice(0,40)+'…':s;
    out.innerHTML=`<p>n = ${P.N}. ‏z בשפה: ${P.p(z)?'✓':'✗'}</p>
    <div class="zword"><span class="u">${esc(su)}</span><span class="v">${esc(sv)}</span><span class="w">${esc(sw)}</span></div>
    <p>u = <span class="m" dir="ltr">${esc(sl(su))}</span>, v = <span class="m" dir="ltr">${esc(sv)}</span>, w = <span class="m" dir="ltr">${esc(sl(sw))}</span></p>
    <p>‏«uv^iw» עם i=${i}: <span class="m" dir="ltr">${esc(show(sl(zi)))}</span> (אורך ${zi.length}), <span class="verdict ${inL?'y':'n'}">${inL?'עדיין בשפה':'יצאה מהשפה ✓ סתירה'}</span></p>
    <div class="callout ${survivors.length?'warn':'idea'}">${survivors.length?`<b>z הזו לא מתאימה להוכחה.</b> יש פירוקים שאף i (0 עד 8) לא שובר, למשל: <span class="m wrapok" dir="ltr">${esc(survivors.slice(0,3).join(' ; '))}</span>. היריב יבחר באחד מהם.`:`<b>z טובה.</b> כל פירוק אפשרי נשבר עבור i כלשהו, ולכן ההוכחה תעבוד.`}</div>`;
    out.innerHTML = fm(out.innerHTML);
  };
  sel.onchange=()=>{U.value=0;V.value=1;run();}; U.oninput=run; V.oninput=run; I.oninput=run; run();
};

/* --- CFG generator --- */
const CFGP = [
 ['a^n b^n','S → aSb | ε'],
 ['#a = #b','S → aSbS | bSaS | ε'],
 ['לא-פלינדרומים','S → aSa | bSb | aXb | bXa\nX → aX | bX | ε'],
 ['רק aSb|bSa (חסר!)','S → aSb | bSa | ε'],
 ['a^n b^n a^k b^k','S → XX\nX → aXb | ε'],
 ['m < 2k (2020)','S → Sb | aSb | aaSb | b | ab'],
 ['זוגי ולא ww (2023)','S → XY | YX\nX → TXT | a\nY → TYT | b\nT → a | b'],
 ['שפה ריקה (2025)','S → XY\nX → aXb | ε\nY → aYa | bYb']
];
TOOLS.cfg = el => {
  el.innerHTML = `<div class="tt">מחולל מילים מדקדוק</div>
  <div class="td">כתבו דקדוק (שורה לכל משתנה, אות גדולה = משתנה, «ε» = ריקה, «→» או «->»). הכלי מייצר את כל המילים עד האורך שנבחר. אפשר לבדוק כך דקדוק שכתבתם או לזהות שפה של דקדוק נתון.</div>
  <div class="row" style="margin-bottom:8px">${CFGP.map((p,i)=>`<button type="button" class="chip" data-g="${i}">${esc(p[0])}</button>`).join('')}</div>
  <div class="fields"><div style="grid-column:1/-1"><label for="cg-in">דקדוק</label><textarea id="cg-in">S → aSbS | bSaS | ε</textarea></div>
  <div><label for="cg-len">אורך מקסימלי</label><select id="cg-len"><option>4</option><option>5</option><option selected>6</option><option>7</option></select></div>
  <div><label for="cg-w">האם המילה נוצרת?</label><input type="text" id="cg-w" value="abba"></div></div>
  <div class="out" id="cg-out"></div>`;
  const ta=el.querySelector('#cg-in'), len=el.querySelector('#cg-len'), tw=el.querySelector('#cg-w'), out=el.querySelector('#cg-out');
  el.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{ta.value=CFGP[+b.dataset.g][1];run();});
  const run=()=>{
    const rules={}; let start=null; let err='';
    ta.value.split('\n').map(s=>s.trim()).filter(Boolean).forEach(line=>{
      const m=line.split(/→|->/); if(m.length!==2){err='כל שורה צריכה להיות מהצורה X → …';return;}
      const lhs=m[0].trim(); if(!/^[A-Z]$/.test(lhs)){err='בצד שמאל צריך משתנה יחיד (אות גדולה).';return;}
      if(!start)start=lhs; rules[lhs]=(rules[lhs]||[]).concat(m[1].split('|').map(a=>a.replace(/\s/g,'').replace(/ε/g,'')));
    });
    if(err||!start){ out.innerHTML=`<p class="verdict n">${esc(err||'אין כללים.')}</p>`; return; }
    const MAX=+len.value; const words=new Set(); const seen=new Set([start]); const queue=[start]; let steps=0, cut=false;
    while(queue.length){ if(++steps>150000){cut=true;break;} const f=queue.shift(); const i=f.search(/[A-Z]/);
      if(i<0){ if(f.length<=MAX) words.add(f); continue; }
      const V=f[i]; for(const alt of (rules[V]||[])){ const g=f.slice(0,i)+alt+f.slice(i+1); const term=g.replace(/[A-Z]/g,'').length; const vars=g.length-term; if(term>MAX||vars>MAX+3||seen.has(g))continue; seen.add(g); queue.push(g); } }
    const arr=[...words].sort((a,b)=>a.length-b.length||a.localeCompare(b));
    const t=tw.value.replace(/\s/g,'');
    const verdict = t.length>MAX ? `<span class="counter">המילה ארוכה מהאורך שנבחר.</span>` : (words.has(t)?`<span class="verdict y">נוצרת ✓</span>`:`<span class="verdict n">לא נוצרת ✗</span>`);
    out.innerHTML=`<p>המילה <span class="m" dir="ltr">${esc(sl(t))}</span>: ${verdict}</p><div class="counter">${arr.length} מילים עד אורך ${MAX}${cut?' (החיפוש נעצר מוקדם)':''}:</div><div class="wordlist">${arr.map(w=>`<span>${esc(sl(w))}</span>`).join('')||'(אף מילה, כלומר השפה ריקה עד האורך הזה)'}</div>`;
  };
  ta.oninput=run; len.onchange=run; tw.oninput=run; run();
};

/* --- PDA tracer --- */
TOOLS.pda = el => {
  el.innerHTML = `<div class="tt">מעקב אחרי מחסנית</div>
  <div class="td">רואים בדיוק מה המחסנית "זוכרת" בכל צעד. ראש המחסנית מימין.</div>
  <div class="fields"><div><label for="pd-m">מכונה</label><select id="pd-m"><option value="anbn">a^n b^n</option><option value="eq">#a = #b (כל סדר)</option><option value="wcw">w c w^R (פלינדרום עם סמן)</option></select></div>
  <div><label for="pd-w">מילה</label><input type="text" id="pd-w" value="aaabbb"></div></div>
  <div class="out" id="pd-out"></div>`;
  const m=el.querySelector('#pd-m'), w=el.querySelector('#pd-w'), out=el.querySelector('#pd-out');
  const run=()=>{
    const word=w.value.replace(/\s/g,''); let st=[]; const rows=[]; let ok=true, why='';
    if(m.value==='anbn'){ let phase='a';
      for(const c of word){ if(c==='a'){ if(phase==='b'){ok=false;why='a אחרי b';break;} st.push('A'); rows.push([c,'דחיפת A']); }
        else if(c==='b'){ phase='b'; if(!st.length){ok=false;why='b בלי A להוציא';break;} st.pop(); rows.push([c,'הוצאת A']); } else {ok=false;why='אות לא מוכרת';break;} rows[rows.length-1].push(st.join('')); }
      if(ok&&st.length){ok=false;why='נשארו A-ים במחסנית';}
    } else if(m.value==='eq'){
      for(const c of word){ const want=c==='a'?'B':'A', mine=c==='a'?'A':'B'; if(c!=='a'&&c!=='b'){ok=false;why='אות לא מוכרת';break;}
        if(st.length&&st[st.length-1]===want){ st.pop(); rows.push([c,`הוצאת ${want} (מתקזז)`,st.join('')]); } else { st.push(mine); rows.push([c,`דחיפת ${mine}`,st.join('')]); } }
      if(ok&&st.length){ok=false;why='נשאר עודף במחסנית';}
    } else { let phase='push';
      for(const c of word){ if(phase==='push'){ if(c==='c'){phase='pop';rows.push([c,'עוברים לשלב ההשוואה',st.join('')]);continue;} st.push(c.toUpperCase()); rows.push([c,`דחיפת ${c.toUpperCase()}`,st.join('')]); }
        else { if(c==='c'){ok=false;why='c שנייה';break;} if(!st.length||st[st.length-1]!==c.toUpperCase()){ok=false;why=`ציפינו ל-${st.length?st[st.length-1].toLowerCase():'סוף'} וקיבלנו ${c}`;break;} st.pop(); rows.push([c,`הוצאת ${c.toUpperCase()} (תואם)`,st.join('')]); } }
      if(ok&&(phase==='push'||st.length)){ok=false;why=phase==='push'?'אין c':'נשאר משהו במחסנית';}
    }
    out.innerHTML=`<div class="tscroll"><table><tr><th>צעד</th><th>אות</th><th>פעולה</th><th>מחסנית</th></tr>${rows.map((r,i)=>`<tr><td>${i+1}</td><td><span class="m">${esc(r[0])}</span></td><td>${esc(r[1])}</td><td><div class="stackviz">${(r[2]||'').split('').map(s=>`<span>${s}</span>`).join('')||'⊥'}</div></td></tr>`).join('')}</table></div>
    <p class="verdict ${ok?'y':'n'}">${ok?'✓ מתקבלת: המחסנית ריקה בסוף':'✗ נדחית: '+esc(why)}</p>`;
  };
  m.onchange=()=>{w.value={anbn:'aaabbb',eq:'abbaab',wcw:'abcba'}[m.value];run();}; w.oninput=run; run();
};
/* every tool's description line (.td) may contain «math»: render it after the tool builds itself */
for (const k of Object.keys(TOOLS)) {
  const build = TOOLS[k];
  TOOLS[k] = function (box) { const r = build.apply(this, arguments); if (box && box.querySelectorAll) box.querySelectorAll('.td').forEach(d => { d.innerHTML = fm(d.innerHTML); }); return r; };
}
window.TOOLS = TOOLS;
})();
