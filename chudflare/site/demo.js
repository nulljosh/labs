// Made-up traffic so the dashboard can be shown without a server.
(function(){
var sites=[{host:"example.com",origin:"http://127.0.0.1:3000",cache:true,keep_pages:true,rate_limit:600,under_attack:false,rules:[{ua:"badbot",action:"block"}]}];
var t0=Date.now()/1000,events=[],n=0;
function arr(f){var a=[];for(var i=0;i<60;i++)a.push(Math.max(0,Math.round(f(i))));return a}
function snap(){
  var now=Date.now()/1000,age=(now-t0)%40,down=age>20&&age<32,back=age>=32;
  var paths=["/","/blog","/style.css","/logo.png","/pricing","/wp-login.php"];
  var p=paths[n++%paths.length],saved=down||/\.(css|png)$/.test(p);
  events.unshift({t:Math.floor(now),ip:"203.0.113."+(n*37%250),method:"GET",path:p,host:"example.com",status:p=="/wp-login.php"?403:200,cache:p=="/wp-login.php"?"-":down?"STALE":saved?"HIT":"DYNAMIC",action:p=="/wp-login.php"?"block":"",ms:saved?0:12+n%9});
  events.length=Math.min(events.length,12);
  var req=arr(function(i){return 30+18*Math.sin(i/5+now/9)+(i%7)*3}),cached=req.map(function(v){return Math.round(v*(down?.9:.6))}),turned=arr(function(i){return i%11==0?9:2});
  var sum=function(a){return a.reduce(function(x,y){return x+y},0)};
  return {version:"0.2.0",now:Math.floor(now),uptime:Math.floor(now-t0)+86400,listen:":8080",saved:true,events:events,sites:sites.map(function(s){
    var o={};for(var k in s)o[k]=s[k];
    o.state=down?"over":back?"back":"up";o.latency_ms=14;o.since=Math.floor(now-(down?age-20:back?age-32:age));o.error=down?"connection refused":"";
    o.stats={req:req,cached:cached,turned:turned,errs:arr(function(){return 0}),hour:{req:sum(req),hit:sum(cached),stale:0,blocked:sum(turned),limited:0,challenged:0,err:0,bytes_saved:sum(cached)*41000}};
    return o})};
}
window.fetch=function(url,opt){
  var m=(opt&&opt.method)||"GET",body={};
  if(m==="PUT"){var v=JSON.parse(opt.body),i=sites.findIndex(function(s){return s.host===v.host});if(i<0)sites.push(v);else sites[i]=v}
  if(m==="DELETE")sites=sites.filter(function(s){return url.indexOf(encodeURIComponent(s.host))<0});
  if(m==="POST")body={purged:12};
  if(url==="/api/overview")body=snap();
  return Promise.resolve({ok:true,status:200,json:function(){return Promise.resolve(body)}});
};
})();
