(()=>{const R=[],ok=(n,c)=>R.push((c?'PASS ':'FAIL ')+n),n=T.length,
rows=()=>document.querySelectorAll('.row').length,all=()=>order.length===n&&rows()===Math.min(200,n),
type=v=>{$('#q').value=v;$('#q').oninput({target:$('#q')})},key=k=>dispatchEvent(new KeyboardEvent('keydown',{key:k,cancelable:true,bubbles:true}));
ok('first page listed',all());
if(n>200){$('#list').scrollTop=$('#list').scrollHeight;$('#list').onscroll();ok('scrolling loads more',rows()>200)}
if(n){type(T[n-1].h);ok('finds a handle',order.includes(n-1));type('');pick(n-1,1);ok('opens the last tweet',sel===n-1&&!$('#card').hidden&&!!$(`#list [data-i="${n-1}"]`));close()}
type('zzzzqqqqzz');ok('no match shows nothing',order.length===0&&rows()===0);$('#clear')&&$('#clear').click();ok('clear restores',all());
const chips=[...document.querySelectorAll('.chip')];if(chips.length){chips[0].click();ok('topic filters',order.every(i=>T[i].k.includes(+chips[0].dataset.k))&&order.length>0);chips[0].click();ok('topic off',all())}
if(n>1){key('ArrowDown');ok('arrow opens first',sel===0);key('ArrowDown');ok('arrow moves on',sel===1)}key('Escape');ok('escape closes',sel===-1&&$('#card').hidden);
// hammer it
let seed=1;const r=m=>(seed=seed*16807%2147483647)%m,words=['','a','claude','"><img src=x onerror=window.__pwned=1>','(((','\\','%','😀','é','constructor','__proto__','<\/script>',' '.repeat(50),'x'.repeat(5000)],keys=['ArrowDown','ArrowUp','Escape','+','-','0','/','a','Enter','Tab','=','\u0000'],some=s=>{const x=document.querySelectorAll(s);x.length&&x[r(x.length)].click()};
let threw=0;for(let i=0;i<1200;i++){try{switch(r(8)){case 0:type(words[r(words.length)]);break;case 1:key(keys[r(keys.length)]);break;case 2:some('.chip');break;case 3:r(2)?some('.row'):type('');break;case 4:some('#card button');break;case 5:zoom(r(2)?1.7:.5,r(3000)-1000,r(3000)-1000);break;case 6:cv.dispatchEvent(new WheelEvent('wheel',{deltaX:r(200)-100,deltaY:r(800)-400,ctrlKey:!!r(2),cancelable:true}));break;case 7:cv.onpointermove({clientX:r(1600),clientY:r(900)});cv.onpointerup({clientX:r(1600),clientY:r(900)});r(2)&&$('.zoom button[data-z="0"]').click()}if(!(i%60))render()}catch(e){threw++;__errors.push(String(e))}}
ok('survives 1200 random actions'+(__errors.length?': '+__errors[0]:''),!threw&&!__errors.length&&isFinite(V.x+V.y+V.z));
close();if(topic>=0){topic=-1}type('');document.querySelectorAll('.chip').forEach(c=>c.setAttribute('aria-pressed',false));fit();
// speed
const time=(f,k)=>{const t=performance.now();for(let i=0;i<k;i++)f(i);return(performance.now()-t)/k},s=time(i=>type(i%2?'a':''),10),d=time(()=>render(),10);type('');
ok(`search ${s.toFixed(0)} ms (under 150)`,s<150);ok(`redraw ${d.toFixed(0)} ms (under 60)`,d<60);
// access
ok('every button named',[...document.querySelectorAll('button')].every(b=>b.textContent.trim()||b.getAttribute('aria-label')));
ok('targets 28 points',![...document.querySelectorAll('button,input')].some(b=>b.offsetParent&&b.getBoundingClientRect().height<27.5));
ok('no sideways scroll',document.documentElement.scrollWidth<=innerWidth);
// attack: injected markup, a stray redirect, and a real link
document.body.insertAdjacentHTML('beforeend','<img id="probe" alt="" src="https://example.com/x.png" onerror="window.__pwned=1">');
const sc=document.createElement('script');sc.textContent='window.__pwned=2';document.body.append(sc);
ok('tweet text never became markup',document.querySelectorAll('iframe,object,embed,img:not(#probe)').length===0&&document.querySelectorAll('script').length<=2);
if(n){pick(0);$('#card a[href^="https://x.com/"]').click()}
location.href='https://example.com/';
return R.join('\n')})()
