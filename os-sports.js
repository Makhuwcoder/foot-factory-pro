/* Bande animée One Sport : le personnage du logo (la Terre pour tête, le corps en traits effilés) pratique les sports du site.
   Usage : <div class="os-sports"></div> puis <script src="/os-sports.js"></script>. Sans dépendance, dessin sur un seul canvas. */
(function(){
'use strict';
var BLANC='#fff',ORANGE='#FD6A03',BLEU='#4A8AD4',NUIT='#0B1929',PI=Math.PI,sin=Math.sin,cos=Math.cos;
var CUISSE=54,TIBIA=60,TORSE=70,BRAS=40,AVANT=44,TETE=33;
var c,globe=new Image();globe.src='/os-globe.webp';
function mix(a,b,u){return a+(b-a)*u;}
function doux(u){return u<0?0:u>1?1:u*u*(3-2*u);}
function phase(t,a,b){return Math.max(0,Math.min(1,(t-a)/(b-a)));}
// Poses clés → pose à l'instant t (0 à 1, en boucle), courbe lisse. Ordre : hancheX, hancheY, inclinaison, mainA, mainB, piedA, piedB, rotation tête
function pose(k,t){
  var n=k.length,i=n-1;while(i>0&&k[i][0]>t)i--;
  var a=k[i],b=k[(i+1)%n],T=(i===n-1?1+k[0][0]:b[0])-a[0],u=(t-a[0])/T,z=k[(i+n-1)%n],d=k[(i+2)%n],r=[],u2=u*u,u3=u2*u;
  for(var j=1;j<a.length;j++){var m=(b[j]-z[j])*.38,o=(d[j]-a[j])*.38;r.push((2*u3-3*u2+1)*a[j]+(u3-2*u2+u)*m+(3*u2-2*u3)*b[j]+(u3-u2)*o);}
  return r;
}
function coude(x,y){var b=function(v){return Math.max(-1,Math.min(1,v));};return Math.max(b((x+24)/16),b(y/14))||.01;} // coude vers l'arrière, sauf main armée au-dessus de l'épaule
function articule(ax,ay,bx,by,l1,l2,s){ // coude ou genou entre deux points
  var dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy)||.01,m=(l1+l2)*.995;if(d>m){bx=ax+dx*m/d;by=ay+dy*m/d;dx=bx-ax;dy=by-ay;d=m;}
  var e=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-e*e));
  return{x:ax+dx*e/d-s*dy*h/d,y:ay+dy*e/d+s*dx*h/d,bx:bx,by:by};
}
// Trait de pinceau : courbe passant par les points, largeur variable
function trait(p,w,col,vide){
  var g=[],d=[],n=p.length,P=function(i){return p[Math.max(0,Math.min(n-1,i))];},i,s,N=9;
  for(i=0;i<n-1;i++)for(s=0;s<(i===n-2?N+1:N);s++){
    var u=s/N,a=P(i-1),b=P(i),e=P(i+1),f=P(i+2),q=function(k,v){return .5*(2*b[k]+(e[k]-a[k])*v+(2*a[k]-5*b[k]+4*e[k]-f[k])*v*v+(3*b[k]-a[k]-3*e[k]+f[k])*v*v*v);};
    var x=q(0,u),y=q(1,u),tx=q(0,u+.02)-q(0,u-.02),ty=q(1,u+.02)-q(1,u-.02),L=Math.hypot(tx,ty)||1,r=mix(w[i],w[i+1],u);
    g.push([x-ty/L*r,y+tx/L*r]);d.push([x+ty/L*r,y-tx/L*r]);
  }
  c.beginPath();g.concat(d.reverse()).forEach(function(z,i){i?c.lineTo(z[0],z[1]):c.moveTo(z[0],z[1]);});c.closePath();
  c.lineJoin='round';if(vide){c.strokeStyle=NUIT;c.lineWidth=5;c.stroke();}
  c.fillStyle=col;c.fill();
  [[p[0],w[0]],[p[n-1],w[n-1]]].forEach(function(z){if(z[1]>1){c.beginPath();c.arc(z[0][0],z[0][1],z[1],0,7);c.fill();}});
}
var teinte;
function tete(x,y,rot,col,tour,al){
  c.save();c.translate(x,y);c.rotate(rot);c.fillStyle=NUIT;c.beginPath();c.arc(0,0,TETE+2.5,0,7);c.fill();
  if(globe.complete&&globe.naturalWidth){var img=globe,f=((Math.floor(tour*48)%48)+48)%48;
    if(col!==BLANC){if(!teinte){teinte=document.createElement('canvas');teinte.width=globe.naturalWidth;teinte.height=globe.naturalHeight;var k=teinte.getContext('2d');k.drawImage(globe,0,0);k.globalCompositeOperation='source-in';k.fillStyle=BLEU;k.fillRect(0,0,teinte.width,teinte.height);}img=teinte;c.globalAlpha=al;}
    c.drawImage(img,f%8*112,(f/8|0)*112,112,112,-TETE*1.07,-TETE*1.07,TETE*2.14,TETE*2.14);}
  else{c.fillStyle=col;c.beginPath();c.arc(0,0,TETE,0,7);c.fill();}
  c.restore();
}
/* p : hx, hy, inclinaison (degrés, + vers l'avant), mainA x,y, mainB x,y (depuis l'épaule), piedA x,y, piedB x,y (au sol) */
function corps(p,o){
  o=o||{};var col=o.col||BLANC,a=p[2]*PI/180,hx=p[0],hy=p[1],sx=hx+sin(a)*TORSE,sy=hy-cos(a)*TORSE;
  var ea=articule(sx,sy,sx+p[3],sy+p[4],BRAS,AVANT,o.ca||coude(p[3],p[4])),eb=articule(sx,sy,sx+p[5],sy+p[6],BRAS,AVANT,o.cb||coude(p[5],p[6]));
  var ga=articule(hx,hy,p[7],p[8],CUISSE,TIBIA,o.ga||-1),gb=articule(hx,hy,p[9],p[10],CUISSE,TIBIA,o.gb||-1);
  var dos=[hx+sin(a)*TORSE*.5-cos(a)*7*(o.dos===undefined?1:o.dos),hy-cos(a)*TORSE*.5-sin(a)*7*(o.dos===undefined?1:o.dos)];
  trait([[sx,sy],[eb.x,eb.y],[eb.bx,eb.by]],[8,8,6],col);if(o.apresB)o.apresB(eb);
  trait([[hx,hy],[gb.x,gb.y],[gb.bx,gb.by]],[15,11,.5],col);
  trait([[hx,hy],[ga.x,ga.y],[ga.bx,ga.by]],[17,12,.5],col,1);
  trait([[hx,hy],dos,[sx,sy]],[16,10.5,8.5],col);
  var na=a*(o.nuque===undefined?.75:o.nuque)+(o.cou||0),tx=sx+sin(na)*(TETE+15),ty=sy-cos(na)*(TETE+15);
  tete(tx,ty,na*.5,col,o.tour||0,o.al);
  if(o.avantA)o.avantA(ea,{x:sx,y:sy});
  trait([[sx,sy],[ea.x,ea.y],[ea.bx,ea.by]],[8.5,8.5,6.5],col,1);
  if(o.apresA)o.apresA(ea);
  return{s:[sx,sy],a:[ea.bx,ea.by],b:[eb.bx,eb.by],ea:ea,eb:eb,t:[tx,ty]};
}
function balle(x,y,r,rot,al){c.save();c.globalAlpha*=al===undefined?1:al;c.translate(x,y);c.rotate(rot||0);c.fillStyle=ORANGE;c.beginPath();c.arc(0,0,r,0,7);c.fill();c.strokeStyle=NUIT;c.lineWidth=1.8;c.beginPath();c.moveTo(-r,0);c.quadraticCurveTo(0,r*.5,r,0);c.moveTo(0,-r);c.quadraticCurveTo(r*.5,0,0,r);c.stroke();c.restore();}
function ballon(x,y,r,rot,al,volley){ // football (pentagone) ou volley (lignes courbes)
  c.save();c.globalAlpha*=al===undefined?1:al;c.translate(x,y);c.rotate(rot||0);c.beginPath();c.arc(0,0,r,0,7);c.fillStyle=volley?'#FFC48F':BLANC;c.fill();c.clip();c.strokeStyle=c.fillStyle=volley?ORANGE:NUIT;c.lineWidth=2;
  for(var i=0;i<(volley?3:5);i++){c.save();c.rotate(i*2*PI/(volley?3:5));c.beginPath();if(volley){c.moveTo(0,0);c.quadraticCurveTo(r*.7,-r*.2,r*.8,-r*.9);c.moveTo(r*.1,r*.25);c.quadraticCurveTo(r*.8,r*.1,r*1.1,-r*.5);c.stroke();}else{c.moveTo(0,0);c.lineTo(-r*.3,-r*.38);c.lineTo(r*.3,-r*.38);c.fill();c.beginPath();c.moveTo(0,-r*.35);c.lineTo(0,-r);c.stroke();c.beginPath();c.arc(0,-r*1.08,r*.34,0,7);c.fill();}c.restore();}
  c.restore();}
function ligne(a,col,w){c.beginPath();a.forEach(function(p,i){i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]);});c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke();}
function rond(x,y,r,col,w){c.beginPath();c.arc(x,y,r,0,7);c.strokeStyle=col;c.lineWidth=w;c.stroke();}
function course(t,pas,haut,inc){ // cycle de course, deux appuis par boucle
  function pied(u){u=(u%1+1)%1;return u<.42?[mix(pas,-pas,u/.42),0]:(function(v){return[mix(-pas,pas,doux(v))-sin(v*PI)*14,-sin(v*PI)*haut-(1-v)*v*v*20];})((u-.42)/.58);}
  var a=pied(t),b=pied(t+.5),s=sin(t*2*PI);
  return[0,-101-Math.abs(sin(t*2*PI+.6))*9,inc,-s*44+6,26-Math.abs(s)*16,s*44+6,26-Math.abs(s)*16,a[0]+2,a[1],b[0]+2,b[1]];
}

var SPORTS=[
['Football',2.3,function(t,T){
  var p=pose([[0,-6,-102,8,16,62,-20,62,-30,0,26,0],[.2,0,-99,16,46,34,-46,36,-72,-50,14,0],[.36,8,-101,2,-50,38,50,20,52,-13,8,0],[.48,10,-104,-14,-60,22,58,4,92,-84,8,0],[.66,4,-102,0,-36,50,40,40,34,-22,10,0],[.84,-4,-102,7,10,64,-14,62,-22,0,22,0]],t);
  corps(p,{tour:T*.25});var u=phase(t,.36,.72);
  if(t<.36)ballon(66,-14,14,0);else if(t<.72)ballon(66+u*120,-14-u*150+u*u*30,14,u*9,1-doux(phase(u,.6,1)));else{u=doux(phase(t,.72,.97));ballon(168-102*u,-14,14,-u*7,phase(t,.72,.8));}
}],
['Basketball',3.2,function(t,T){
  var db=t<.5,q=(t*4)%1,h=db?Math.abs(cos(q*PI)):1; // deux rebonds puis le tir
  var p=pose([[0,0,-90,18,56,22,-34,30,-30,0,34,0],[.125,0,-88,20,54,46,-34,34,-30,0,34,0],[.25,0,-90,18,56,22,-34,30,-30,0,34,0],[.375,0,-88,20,54,46,-34,34,-30,0,34,0],[.5,0,-84,16,48,18,30,26,-26,0,30,0],[.6,2,-118,0,24,-58,8,-56,-12,-10,14,-8],[.68,6,-142,-2,44,-66,8,-56,-14,-34,12,-30],[.8,4,-94,8,50,-34,-20,20,-20,0,28,0]],t);
  ligne([[104,-236],[146,-236]],ORANGE,5);ligne([[108,-234],[114,-208],[136,-208],[142,-234]],'#8FA6BE',2);ligne([[150,-268],[150,-214]],BLANC,5);
  var j=corps(p,{tour:T*.25}),m=j.a,x,y,u;
  if(t<.5){x=m[0]+6;y=mix(-15,m[1]+14,h);}else if(t<.66){x=m[0]+4;y=m[1]-16;}
  else if(t<.84){u=phase(t,.66,.84);x=mix(60,125,u);y=mix(-292,-236,u)-sin(u*PI)*34;}
  else{u=phase(t,.84,1);x=mix(125,p[0]+80,u);y=u<.5?mix(-236,-15,u*u*4):mix(-15,-110,1-Math.pow(1-(u-.5)*2,2));}
  balle(x,y,15,T*3);
}],
['Tennis',2.2,function(t,T){
  var p=pose([[0,-4,-96,10,34,30,40,24,-34,0,30,0],[.24,-10,-97,-4,-62,-14,50,-4,-40,0,28,0],[.44,6,-97,14,70,16,-30,24,-34,0,40,0],[.58,8,-99,16,46,-50,-40,22,-26,-4,40,0],[.78,0,-96,10,38,16,36,26,-32,0,32,0]],t);
  corps(p,{tour:T*.25,apresA:function(e){var a=Math.atan2(e.by-e.y,e.bx-e.x);c.save();c.translate(e.bx,e.by);c.rotate(a);ligne([[0,0],[24,0]],ORANGE,5);c.beginPath();c.ellipse(45,0,22,17,0,0,7);c.strokeStyle=ORANGE;c.lineWidth=4.5;c.stroke();c.lineWidth=1;c.strokeStyle='#FFC9A3';c.beginPath();for(var i=-12;i<=12;i+=8){c.moveTo(45+i,-14);c.lineTo(45+i,14);c.moveTo(27,i);c.lineTo(63,i);}c.stroke();c.restore();}});
  var u=t<.42?phase(t,.02,.42):phase(t,.42,.85),x=t<.42?mix(178,112,u):mix(112,180,u),y=t<.42?mix(-190,-142,u)+sin(u*PI)*10:mix(-142,-215,u)-sin(u*PI)*14;
  c.save();c.globalAlpha=t<.42?phase(u,0,.3):1-phase(u,.6,1);c.fillStyle='#FFE08A';c.beginPath();c.arc(x,y,7,0,7);c.fill();c.restore();
}],
['Rugby',.78,function(t,T){
  var p=course(t,46,40,24);p[3]=24;p[4]=30;p[5]=60+sin(t*2*PI)*6;p[6]=-6;
  corps(p,{tour:T*.25,avantA:function(e){c.save();c.translate(e.bx+4,e.by-4);c.rotate(-.7);c.fillStyle=ORANGE;c.beginPath();c.ellipse(0,0,24,14.5,0,0,7);c.fill();ligne([[-9,0],[9,0]],NUIT,2);ligne([[-4,-4],[-4,4]],NUIT,2);ligne([[4,-4],[4,4]],NUIT,2);c.restore();}});
}],
['Handball',2.4,function(t,T){
  var p=pose([[0,-26,-96,12,20,40,36,26,-62,0,8,0],[.2,-14,-94,8,-36,10,44,6,-22,-22,10,0],[.4,2,-146,-8,-44,-44,56,-16,26,-76,-22,-46],[.5,8,-150,16,70,-30,-20,26,10,-64,-34,-60],[.62,10,-120,24,52,36,-36,10,24,-24,-26,-24],[.76,4,-90,20,34,48,-30,26,34,0,-28,0]],t);
  var j=corps(p,{tour:T*.25}),u=phase(t,.49,.72);
  if(t<.49)balle(j.a[0]+2,j.a[1]-11,13,T);else if(t<.72)balle(mix(100,186,u),mix(-250,-196,u),13,u*8,1-phase(u,.55,1));else balle(j.a[0]+2,j.a[1]-11,13,T,phase(t,.84,.95));
}],
['Volleyball',2.3,function(t,T){
  var p=pose([[0,-30,-92,14,-34,26,-28,30,-44,0,4,0],[.22,-24,-82,20,-50,14,-48,16,-44,0,8,0],[.42,-8,-148,-10,-34,-56,42,-62,-36,-62,-10,-40],[.5,-4,-154,10,42,-72,10,10,-26,-58,0,-34],[.62,0,-120,20,48,24,-34,22,-28,-16,14,-16],[.78,-10,-90,16,28,36,-30,30,-34,0,18,0]],t);
  ligne([[126,0],[126,-206]],BLANC,4);c.save();c.globalAlpha*=.75;for(var i=0;i<4;i++)ligne([[126,-204+i*13],[150,-210+i*13]],'#8FA6BE',2);ligne([[138,-207],[138,-166]],'#8FA6BE',2);ligne([[150,-211],[150,-170]],'#8FA6BE',2);c.restore();
  corps(p,{tour:T*.25});
  var u=t<.49?phase(t,.1,.49):phase(t,.49,.68);if(t>.1&&t<.49)ballon(mix(96,58,u),mix(-250,-294,u)-sin(u*PI)*38,15,T*2,phase(u,0,.2),1);else if(t<.68&&t>=.49)ballon(mix(58,178,u),mix(-294,-120,u),15,u*6,1-phase(u,.6,1),1);
}],
['Athlétisme',1.9,function(t,T){
  var x=mix(210,-210,t),s=phase(t,.33,.67),p;
  p=course(t*2.63+.1,48,46,16);
  var saut=[0,-142,34,-30,26,62,4,-66,-88,74,-92],k=doux(phase(t,.3,.44))*(1-doux(phase(t,.56,.7)));
  p=p.map(function(v,i){return mix(v,saut[i],k);});p[1]-=sin(s*PI)*12;
  c.save();c.globalAlpha*=Math.min(1,phase(t,.04,.16),1-phase(t,.84,.96));ligne([[x-4,-76],[x-4,0],[x-26,0]],BLANC,4);ligne([[x+14,-80],[x+14,-4],[x-6,-4]],'#8FA6BE',3);ligne([[x-8,-78],[x+18,-82]],ORANGE,8);c.restore();
  corps(p,{tour:T*.25});
}],
['Natation',1.7,function(t,T){
  var a=t*2*PI,y=-74+sin(a*2)*3;c.save();c.translate(-34,0);
  var p=[-22,y,82,cos(a)*78,sin(a)*66-4,-cos(a)*78,-sin(a)*66-4,-126,y+10+sin(a*3)*17,-126,y+10-sin(a*3)*17];
  corps(p,{tour:T*.25,nuque:.96,cou:-.12,dos:.6,ca:cos(a)>0?1:-1,cb:cos(a)>0?-1:1});c.restore();
  for(var i=0;i<3;i++){c.beginPath();for(var x=-150;x<=150;x+=6){var w=y+24+i*17+sin(x/19+T*5+i*1.7)*5;x===-150?c.moveTo(x,w):c.lineTo(x,w);}c.strokeStyle=['#8FC1FF',BLEU,'#2F5F94'][i];c.lineWidth=5-i*.6;c.lineCap='round';c.stroke();}
}],
['Cyclisme',.95,function(t,T){
  var a=t*2*PI,R=41,pa=[2+cos(a)*17,-46+sin(a)*17],pb=[2-cos(a)*17,-46-sin(a)*17],i;
  [[-64,-R],[72,-R]].forEach(function(r){rond(r[0],r[1],R-2,BLANC,4.5);for(i=0;i<5;i++){var z=a*.8+i*PI/5;ligne([[r[0]-cos(z)*36,r[1]-sin(z)*36],[r[0]+cos(z)*36,r[1]+sin(z)*36]],'#3D5D80',1.5);}});
  function cadre(){ligne([[-64,-R],[2,-46],[-26,-102],[-64,-R]],ORANGE,5);ligne([[2,-46],[56,-98],[-24,-98]],ORANGE,5);ligne([[72,-R],[54,-112],[70,-116]],ORANGE,5);ligne([[-38,-108],[-16,-108]],BLANC,6);}
  cadre();corps([-27,-116+sin(a*2)*1.5,52,35,46,33,47,pa[0],pa[1]+2,pb[0],pb[1]+2],{tour:T*.25,nuque:.62,ca:1,cb:1});
  ligne([[pa[0]-8,pa[1]+3],[pa[0]+9,pa[1]+3]],ORANGE,4);
}],
['Boxe',1.7,function(t,T){
  var p=pose([[0,-8,-94,10,30,-10,38,0,-38,0,30,0],[.14,2,-94,16,26,-8,82,-8,-34,0,36,0],[.3,-8,-95,8,28,-12,36,-4,-38,0,30,0],[.48,10,-92,24,82,-4,24,-8,-28,0,38,0],[.66,-8,-94,8,28,-10,38,-2,-38,0,30,0],[.82,-12,-86,18,30,-14,34,-12,-40,0,28,0]],t);
  function gant(e){var a=Math.atan2(e.by-e.y,e.bx-e.x);c.save();c.translate(e.bx,e.by);c.rotate(a);c.fillStyle=ORANGE;c.strokeStyle=NUIT;c.lineWidth=3;c.beginPath();c.ellipse(6,0,16,13.5,0,0,7);c.stroke();c.fill();ligne([[-9,-9],[-9,9]],BLANC,4);c.restore();}
  corps(p,{tour:T*.25,apresA:gant,apresB:gant});
  [[.14,1],[.48,1]].forEach(function(z){var u=(t-z[0])/.12;if(u>0&&u<1){c.save();c.globalAlpha*=1-u;for(var i=-1;i<2;i++)ligne([[112+u*14,-166+i*15],[126+u*22,-166+i*23]],ORANGE,4);c.restore();}});
}],
['Judo',3,function(t,T){
  // L'adversaire (bleu) passe par-dessus la hanche puis se relève
  var u=pose([[0,20,-100,0],[.22,10,-102,-8],[.42,-38,-172,-95],[.56,18,-104,-190],[.64,26,-36,-262],[.8,26,-32,-268],[.999,26,-32,-268]],Math.min(t,.9985));
  var al=t<.84?phase(t,0,.07):1-phase(t,.84,.95);
  var p=pose([[0,-74,-102,4,62,2,58,18,-96,0,-54,0],[.22,-60,-92,14,58,-4,54,14,-72,0,-30,0],[.42,-58,-84,62,30,50,20,56,-84,0,-32,0],[.58,-66,-92,48,56,40,40,54,-92,0,-34,0],[.74,-78,-102,4,34,-58,-30,-56,-100,0,-52,0],[.86,-76,-102,4,36,-50,-32,-48,-98,0,-54,0]],t);
  c.save();c.translate(u[0],u[1]);c.rotate(u[2]*PI/180);c.scale(-1,1);var f=t>.3&&t<.9?1:0,e=doux(phase(t,.25,.4));
  if(al>0)corps([0,0,6,mix(52,30,e),mix(8,-50,e),mix(48,-30,e),mix(20,-46,e),mix(-18,-30,e),mix(100,96,e),mix(20,26,e),mix(100,100,e)],{col:'rgb('+Math.round(mix(11,74,al))+','+Math.round(mix(25,138,al))+','+Math.round(mix(41,212,al))+')',al:al,tour:T*.25});c.restore();
  var j=corps(p,{tour:T*.25}),a=p[2]*PI/180;c.save();c.translate(p[0],p[1]);c.rotate(a);ligne([[-13,-8],[13,-8]],ORANGE,7);ligne([[9,-6],[16+sin(T*6)*4,14]],ORANGE,5);ligne([[9,-6],[24+sin(T*6+1)*4,9]],ORANGE,5);c.restore();
}],
['Tennis de table',1.35,function(t,T){
  ligne([[78,-72],[72,0]],'#8FA6BE',4);ligne([[152,-72],[158,0]],'#8FA6BE',4);ligne([[60,-76],[172,-76]],BLEU,8);ligne([[116,-80],[116,-97]],BLANC,3);
  var p=pose([[0,-46,-94,18,46,26,38,40,-78,0,-14,0],[.26,-54,-90,12,-8,52,44,26,-78,0,-14,0],[.5,-40,-94,22,58,16,16,46,-78,0,-14,0],[.68,-38,-97,20,48,-34,10,48,-76,0,-14,0]],t);
  corps(p,{tour:T*.25,apresA:function(e){var a=Math.atan2(e.by-e.y,e.bx-e.x);c.save();c.translate(e.bx,e.by);c.rotate(a);ligne([[0,0],[11,0]],'#FFC9A3',6);c.fillStyle=ORANGE;c.strokeStyle=NUIT;c.lineWidth=3;c.beginPath();c.ellipse(23,0,15,13.5,0,0,7);c.stroke();c.fill();c.restore();}});
  var k=[[0,172,-116],[.28,92,-87],[.5,50,-140],[.8,146,-87],[1,172,-116]],i=0;while(t>k[i+1][0])i++;var u=phase(t,k[i][0],k[i+1][0]),h=[16,10,30,8][i];
  c.fillStyle='#FFE08A';c.beginPath();c.arc(mix(k[i][1],k[i+1][1],u),mix(k[i][2],k[i+1][2],u)-sin(u*PI)*h,6,0,7);c.fill();
}],
['E-sport',1.5,function(t,T){
  var s=sin(t*2*PI),i;ligne([[112,0],[112,-96]],'#8FA6BE',5);ligne([[88,0],[136,0]],'#8FA6BE',5);c.fillStyle='#16304C';c.strokeStyle=BLANC;c.lineWidth=5;c.beginPath();c.roundRect(66,-188,92,92,8);c.fill();c.stroke();
  c.save();c.beginPath();c.rect(70,-184,84,84);c.clip(); // un vaisseau qui tire sur des blocs
  var vx=112+sin(T*1.7)*26;for(i=0;i<5;i++){c.fillStyle=i%2?BLEU:'#8FC1FF';c.fillRect(74+i*17,-176+((T*16+i*29)%50),10,10);}
  for(i=0;i<3;i++)ligne([[vx,-122-((T*70+i*22)%62)],[vx,-128-((T*70+i*22)%62)]],BLANC,3);c.fillStyle=ORANGE;c.beginPath();c.moveTo(vx,-122);c.lineTo(vx-10,-105);c.lineTo(vx+10,-105);c.fill();c.restore();
  var j=corps([-34+s*3,-98+Math.abs(s)*4,10+s*5,46+s*3,42,42-s*3,40,-64,0,-8,0],{tour:T*.25,apresA:function(e){c.save();c.translate(e.bx+4,e.by);c.rotate(s*.14);c.fillStyle=ORANGE;c.beginPath();c.roundRect(-15,-8,32,17,8);c.fill();c.fillStyle=NUIT;c.beginPath();c.arc(-6,0,3,0,7);c.arc(9,0,3,0,7);c.fill();c.restore();}});
  var X=j.t[0]-7,Y=j.t[1]+3;c.beginPath();c.moveTo(X,Y);c.quadraticCurveTo(X-3,Y-TETE,X+9,Y-TETE-8);c.strokeStyle=NUIT;c.lineWidth=11;c.stroke();c.strokeStyle=ORANGE;c.lineWidth=6;c.stroke();
  c.beginPath();c.moveTo(X,Y+6);c.quadraticCurveTo(X+8,Y+24,X+30,Y+21);c.strokeStyle=NUIT;c.lineWidth=8;c.stroke();c.strokeStyle=ORANGE;c.lineWidth=3.5;c.stroke();c.fillStyle=ORANGE;c.strokeStyle=NUIT;c.lineWidth=3;c.beginPath();c.ellipse(X,Y,11,14,0,0,7);c.stroke();c.fill(); // casque
}]
];
var LARG=340,SOL=322,HAUT=378;
function dessiner(ctx,i,T){c=ctx;c.save();SPORTS[i][2]((T/SPORTS[i][1]+i*.137)%1,T+i);c.restore();}
var calme=matchMedia('(prefers-reduced-motion:reduce)').matches,stop=calme,bandes=[];
function monter(el){
  var mini=el.classList.contains('mini'),haut=mini?338:HAUT,t=function(x){return window.OS?OS.t(x):x;},toile=document.createElement('canvas'),b=document.createElement('button'),x=toile.getContext('2d'),W=0,H=0,D=1,temps=(mini?9:3)+bandes.length*31,avant=0,vu=false,raf=0;
  b.type='button';if(mini){b.append(toile);el.append(b);}else{toile.setAttribute('role','img');el.append(toile,b);}
  function textes(){
    var a=t(stop?'Lancer l’animation':'Mettre l’animation en pause');
    if(mini){b.setAttribute('aria-label',a);b.title=a;return;} // un appui sur la mini-bande la met en pause
    toile.setAttribute('aria-label',t('Le personnage du logo One Sport pratique plusieurs sports'));b.setAttribute('aria-label',a);b.innerHTML=stop?'<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>':'<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
  }
  function image(){
    if(!W||!H)return;
    var s=H/haut,sol=mini?haut-8:SOL,pas=LARG*s,tout=pas*SPORTS.length,dec=(temps*(mini?13:24))%tout;x.setTransform(D,0,0,D,0,0);x.clearRect(0,0,W,H);
    for(var k=-1;k*pas<W+pas;k++){ // la bande avance dans le sens de la course
      var n=Math.floor(dec/pas),px=k*pas+(dec-n*pas)+pas/2,N=SPORTS.length,i=(((k-n)%N)+N)%N;if(px<-pas||px>W+pas)continue;
      x.save();x.translate(px,sol*s);x.scale(s,s);dessiner(x,i,temps);x.restore();
      if(mini)continue;
      x.fillStyle='#fff';x.textAlign='center';x.font='650 '+Math.max(13,38*s*.55)+'px Archivo,system-ui,sans-serif';if('letterSpacing' in x)x.letterSpacing=document.documentElement.lang==='ar'?'0px':'3px';x.fillText(t(SPORTS[i][0]).toUpperCase(),px,(SOL+38)*s);
    }
    if(mini){ // bords adoucis, puis ligne de sol sur toute la largeur
      x.globalCompositeOperation='destination-out';[[0,26],[W,W-26]].forEach(function(z){var g=x.createLinearGradient(z[0],0,z[1],0);g.addColorStop(0,'#000');g.addColorStop(1,'#0000');x.fillStyle=g;x.fillRect(Math.min(z[0],z[1]),0,26,H);});x.globalCompositeOperation='source-over';
    }
    x.globalCompositeOperation='destination-over';x.fillStyle=mini?'#2F4E70':'#24405E';x.fillRect(0,sol*s,W,mini?1:1.5);x.globalCompositeOperation='source-over';
  }
  function boucle(z){raf=0;if(!vu||stop||document.hidden){avant=0;return;}if(avant)temps+=Math.min(.05,(z-avant)/1000);avant=z;image();raf=requestAnimationFrame(boucle);}
  function go(){if(!raf)raf=requestAnimationFrame(boucle);}
  new ResizeObserver(function(){D=Math.min(mini?3:2,devicePixelRatio||1);W=toile.clientWidth;H=toile.clientHeight;toile.width=W*D;toile.height=H*D;image();}).observe(el);
  new IntersectionObserver(function(e){vu=e[e.length-1].isIntersecting;if(vu)go();},{rootMargin:'60px'}).observe(el);
  document.addEventListener('visibilitychange',go);document.addEventListener('os:lang',function(){textes();image();});
  globe.addEventListener('load',image);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(image);
  bandes.push(function(){textes();go();});b.onclick=function(){stop=!stop;bandes.forEach(function(f){f();});};textes();
}
window.OSSports={dessiner:function(ctx,i,t){c=ctx;c.save();SPORTS[i][2](t,t*SPORTS[i][1]);c.restore();}};
[].forEach.call(document.querySelectorAll('.os-sports'),monter);
})();
