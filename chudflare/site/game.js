// Cards, easter eggs and the footer game. Loaded after the page script, which defines $.
(function(){
var CARDS=[
["first","First Cache","#back","common","You found the card up top.","Look around the top of the page."],
["dead","Origin Down","#doom","common","You killed a server. Pages stayed up.","Kill something in the demo."],
["swarm","Swarm Watcher","#chud","common","You sent the bots. They paid $0.","Send a swarm."],
["human","Certified Human","#back","common","Did the sum. No crosswalks.","Prove you're human."],
["over","It's So Over","#emo","rare","Pulled chudflare out and watched it burn.","Get the demo to the worst verdict."],
["wall","Mood Swinger","#soy","common","Flipped five chuds.","Play with the wall."],
["dev","Copy Paste Dev","#chud","common","Copied a command. Basically shipped.","Copy something."],
["deep","Rock Bottom","#doom","common","Reached the end of the page.","Scroll. All of it."],
["logo","Logo Poker","#soy","rare","Seven clicks on the mark.","Something up top likes attention."],
["giant","The Big One","#back","rare","Bothered the giant.","He is large and very clickable."],
["score","Server Defender","#chud","rare","300 points in the footer.","Play the game at the bottom."],
["konami","Up Up Down Down","#emo","legendary","You know the code.","An old code still works."]];
var have=[],tt;
var TOUCH=matchMedia("(pointer:coarse)").matches,TAP=TOUCH?"Tap":"Click";
if(TOUCH)CARDS[11][5]="An old code still works. Swipe it.";
try{have=JSON.parse(localStorage.getItem("chud_cards")||"[]").filter(function(id){return CARDS.some(function(c){return c[0]===id})})}catch(e){}
function store(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function toast(t){var e=$("toast");e.textContent=t;e.classList.add("on");clearTimeout(tt);tt=setTimeout(function(){e.classList.remove("on")},2600)}
function count(){$("have").textContent=have.length}
function msg(t){var e=$("g-msg");if(e.textContent!==t)e.textContent=t}
function give(id){
  if(have.indexOf(id)>=0)return;
  var c=CARDS.filter(function(x){return x[0]===id})[0];if(!c)return;
  have.push(id);store("chud_cards",JSON.stringify(have));count();
  var b=$("bindbtn");b.classList.remove("ping");void b.offsetWidth;b.classList.add("ping");
  toast(have.length===CARDS.length?"All 12 cards. We are SO back.":"New card: "+c[1]+" ("+c[3]+")");
}
function binder(open){
  if(open){var box=$("cards");box.textContent="";
    CARDS.forEach(function(c,i){
      var got=have.indexOf(c[0])>=0,d=document.createElement("div");d.className="tc "+(got?c[3]:"locked");
      d.innerHTML='<span class="r">#'+(i+1)+" &middot; "+c[3]+'</span><div class="art" aria-hidden="true">'+(got?'<svg><use href="'+c[2]+'"/></svg>':"?")+"</div><h3></h3><p></p>";
      d.querySelector("h3").textContent=got?c[1]:"???";d.querySelector("p").textContent=got?c[4]:c[5];box.appendChild(d);
    })}
  var d=$("binder");if(open){if(!d.open)d.showModal();$("bclose").focus({preventScroll:true})}else if(d.open)d.close();
}
count();
msg(TAP+" the bots. Spare the people.");
$("bindbtn").onclick=function(){binder(true)};$("bclose").onclick=function(){binder(false)};
$("binder").onclick=function(e){if(e.target===this)binder(false)};

var drop=document.createElement("button");drop.className="drop";drop.textContent="?";drop.setAttribute("aria-label","A hidden card");
if(have.indexOf("first")<0)$("top").appendChild(drop);
drop.type="button";drop.onclick=function(e){give("first");drop.remove();if(!e.detail)$("bindbtn").focus()};
$("b-dead").addEventListener("click",function(){give("dead")});
$("b-swarm").addEventListener("click",function(){give("swarm")});
$("pow").addEventListener("click",function(){give("human")});
setInterval(function(){if(document.body.classList.contains("over"))give("over")},1000);
var flips=0;document.querySelectorAll(".tile").forEach(function(t){t.addEventListener("click",function(){if(++flips>=5)give("wall")})});
document.querySelectorAll(".copy").forEach(function(b){b.addEventListener("click",function(){give("dev")})});
addEventListener("scroll",function(){if(innerHeight+scrollY>=document.body.scrollHeight-40)give("deep")},{passive:true});
var pokes=0;document.querySelector("nav .brand").addEventListener("click",function(){if(++pokes===7)give("logo")});

function rain(id){
  if(reduce||still)return;
  for(var i=0;i<22;i++){
    var v=document.createElementNS("http://www.w3.org/2000/svg","svg"),u=document.createElementNS("http://www.w3.org/2000/svg","use");
    u.setAttribute("href",id);v.appendChild(u);v.setAttribute("class","rain face");
    v.style.left=Math.random()*92+"vw";v.style.animationDelay=Math.random()*1.4+"s";document.body.appendChild(v);
    setTimeout(function(n){n.remove()},4500,v);
  }
}
var keys=[],typed="",ARROWS="arrowup,arrowup,arrowdown,arrowdown,arrowleft,arrowright,arrowleft,arrowright",CODE=ARROWS+",b,a";
function konami(){give("konami");document.body.classList.add("disco");setTimeout(function(){document.body.classList.remove("disco")},6500)}
// The same code for thumbs: eight swipes.
var from,swipes=[];
addEventListener("touchstart",function(e){from=e.touches[0]},{passive:true});
addEventListener("touchend",function(e){
  var t=e.changedTouches[0];if(!from)return;var dx=t.clientX-from.clientX,dy=t.clientY-from.clientY;from=null;
  if(Math.max(Math.abs(dx),Math.abs(dy))<40)return;
  swipes.push(Math.abs(dx)>Math.abs(dy)?(dx>0?"arrowright":"arrowleft"):(dy>0?"arrowdown":"arrowup"));swipes=swipes.slice(-8);
  if(swipes.join()===ARROWS)konami()},{passive:true});
addEventListener("keydown",function(e){
  keys.push(e.key.toLowerCase());keys=keys.slice(-10);
  if(keys.join()===CODE)konami();
  if(e.key.length===1){typed=(typed+e.key.toLowerCase()).slice(-4);if(typed==="over")rain("#doom");if(typed==="back")rain("#back")}
});
var pats=0;document.querySelector(".giant").addEventListener("click",function(){
  setTimeout(function(){say($("giantsay").textContent)},0);
  var says=["hey","stop it","we're so back","it's so over","ok that's enough"];
  $("giantsay").textContent=says[pats%says.length];if(++pats===5){give("giant");rain("#chud")}});

// Defend the server: bots (squares) fall on it, people (circles) walk in. Click bots only.
var sun=document.querySelector(".sunset"),c=$("game"),x=c.getContext("2d");
var things=[],pops=[],score=0,lives=3,on=false,last=0,next=0,slow=0,W,H,best=0,seen=true,keyed=false;
new IntersectionObserver(function(e){seen=e[0].isIntersecting}).observe(c);
function how(){return keyed?"Space zaps a bot. Spare the people.":TAP+" the bots. Spare the people."}
try{best=+localStorage.getItem("chud_best")||0}catch(e){}
$("g-best").textContent=best;
function size(){var r=devicePixelRatio||1;W=c.clientWidth;H=c.clientHeight;c.width=W*r;c.height=H*r;x.setTransform(r,0,0,r,0,0)}
function hud(){$("g-score").textContent=score;$("g-lives").textContent="\u25a0\u25a0\u25a0".slice(0,Math.max(lives,0))}
function add(){var roll=Math.random(),k=roll<.2?"human":roll<.25?"specs":"bot";things.push({k:k,x:40+Math.random()*(W-80),y:-20,v:70+Math.random()*50+score*.25,s:k==="specs"?24:19})}
var DRAW={
  bot:function(o){x.fillStyle="#d92d20";x.fillRect(o.x-o.s,o.y-o.s,o.s*2,o.s*2);x.strokeStyle="#fff";x.lineWidth=2;x.strokeRect(o.x-o.s,o.y-o.s,o.s*2,o.s*2);x.fillStyle="#fff";x.fillRect(o.x-11,o.y-7,8,6);x.fillRect(o.x+3,o.y-7,8,6);x.fillRect(o.x-9,o.y+8,18,3)},
  human:function(o){x.fillStyle="#0f7a45";x.beginPath();x.arc(o.x,o.y,o.s,0,7);x.fill();x.strokeStyle="#fff";x.lineWidth=2.5;x.stroke();x.beginPath();x.arc(o.x,o.y+1,9,.3,2.85);x.stroke();x.fillStyle="#fff";x.fillRect(o.x-8,o.y-9,4,6);x.fillRect(o.x+4,o.y-9,4,6)},
  specs:function(o){x.fillStyle="#fff";x.fillRect(o.x-30,o.y-15,60,30);x.strokeStyle="#0b0d10";x.lineWidth=4;x.strokeRect(o.x-25,o.y-9,20,18);x.strokeRect(o.x+5,o.y-9,20,18);x.beginPath();x.moveTo(o.x-5,o.y-3);x.lineTo(o.x+5,o.y-3);x.stroke()}};
function step(dt){
  next-=dt;if(slow>0)slow-=dt;
  if(next<=0){add();next=Math.max(.28,.9-score/900)}
  x.clearRect(0,0,W,H);
  things=things.filter(function(o){
    o.y+=o.v*dt*(slow>0?.35:1);
    if(o.y>H-30){if(o.k==="bot"){lives--;hud();pops.push({x:o.x,y:H-40,t:"ouch",a:1})}else if(o.k==="human"){score+=5;hud()}return false}
    DRAW[o.k](o);return true});
  x.font='700 18px "Chud Sans",sans-serif';x.textAlign="center";
  pops=pops.filter(function(p){p.a-=dt*1.4;p.y-=dt*40;var w=x.measureText(p.t).width;x.globalAlpha=Math.max(p.a,0);x.fillStyle="#0b0d10";x.fillRect(p.x-w/2-7,p.y-18,w+14,25);x.fillStyle="#fff";x.fillText(p.t,p.x,p.y);x.globalAlpha=1;return p.a>0});
}
function frame(ms){
  if(!on)return;var dt=Math.min((ms-last)/1000,.05)||0;last=ms;if(seen)step(dt);
  if(lives<=0)return end();
  requestAnimationFrame(frame);
}
function end(){
  on=false;sun.classList.remove("playing");if(score>best){best=score;store("chud_best",best)}
  $("g-best").textContent=best;msg("It's so over. "+score+" points.");$("play").textContent="We go again";$("giantface").setAttribute("href","#doom");
  if(document.activeElement===c)$("play").focus({preventScroll:true});
}
function hit(px,py){
  for(var i=things.length-1;i>=0;i--)if(Math.hypot(things[i].x-px,things[i].y-py)<things[i].s+14)return zap(i);
}
function zap(i){
      var o=things[i];things.splice(i,1);
      if(o.k==="bot"){score+=10;pops.push({x:o.x,y:o.y,t:"+10",a:1})}
      else if(o.k==="human"){score=Math.max(0,score-25);lives--;pops.push({x:o.x,y:o.y,t:"that was a person",a:1})}
      else{slow=4;pops.push({x:o.x,y:o.y,t:"rate limit!",a:1})}
      hud();if(score>=300)give("score");
      msg(score>=500?"We are SO back.":score>=150?"We're so back.":how());
}
// The keyboard's finger: whatever is not a person and closest to the ground.
c.addEventListener("keydown",function(e){
  if(!on)return;
  if(e.key==="Escape")return end();
  if(e.key!==" "&&e.key!=="Enter")return;
  e.preventDefault();var low=-1;
  things.forEach(function(o,i){if(o.k!=="human"&&(low<0||o.y>things[low].y))low=i});
  if(low>=0)zap(low);
});
c.addEventListener("pointerdown",function(e){var r=c.getBoundingClientRect();if(on)hit(e.clientX-r.left,e.clientY-r.top)});
$("play").onclick=function(e){
  keyed=!!e&&e.detail===0;size();things=[];pops=[];score=0;lives=3;on=true;next=0;slow=0;last=performance.now();hud();
  sun.classList.add("playing");msg(how());$("giantface").setAttribute("href","#back");
  c.focus({preventScroll:true});requestAnimationFrame(frame);
};
// Lets the screenshot checks fill the field and open the binder.
window.chud={give:give,binder:binder,demo:function(){size();score=120;lives=2;hud();sun.classList.add("playing");for(var i=0;i<14;i++){add();things[i].y=40+Math.random()*(H-140)}next=99;step(0)}};
})();
