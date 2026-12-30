/* ONE SPORT — en-tête, pied de page et langue, communs aux pages publiques.
   <script src="/os-shell.js" data-section="clubs|academy|skills|shop"> juste après <body>. */
(function(){
  var me=document.currentScript, sec=me.getAttribute('data-section')||'';
  var LANGS={fr:'Français',en:'English',es:'Español',it:'Italiano',ar:'العربية',zh:'中文'}, ORDER=['en','es','it','ar','zh'];
  var lang='fr';
  try{lang=localStorage.getItem('os_lang')||(navigator.language||'fr').split('-')[0];}catch(e){}
  if(!LANGS[lang])lang='fr';

  var dict={};
  (window.OS_TEXTS||[]).forEach(function(r){dict[norm(r[0])]=r;});
  function norm(s){return String(s).replace(/\s+/g,' ').trim();}
  function t(fr){ if(lang==='fr')return fr; var r=dict[norm(fr)]; return r&&r[ORDER.indexOf(lang)+1]||fr; }

  var NAV=[['clubs','/football/','Clubs'],['academy','/academy/','Coaching privé'],['skills','/ffp-data-manager.html','Stages et recrutement'],['shop','/shop/','Boutique']];
  function li(h,x){return '<li><a href="'+h+'" data-t>'+x+'</a></li>';}

  document.write('<header class="os-hd"><div class="wrap">'
    +'<a class="logo" href="/" aria-label="One Sport"><img src="/logo-one-sport-header-white-s.webp" alt="One Sport" width="69" height="46"></a>'
    +'<nav class="os-nav" id="osNav">'+NAV.map(function(n){return '<a href="'+n[1]+'"'+(n[0]===sec?' aria-current="page"':'')+' data-t>'+n[2]+'</a>';}).join('')+'</nav>'
    +'<div class="os-tools"><select id="osLang" aria-label="Langue">'+Object.keys(LANGS).map(function(k){return '<option value="'+k+'"'+(k===lang?' selected':'')+' aria-label="'+LANGS[k]+'">'+k.toUpperCase()+'</option>';}).join('')+'</select>'
    +'<a class="btn btn-p btn-sm" href="'+(sec==='academy'?'/academy/mes-reservations-client.html':'/ffp-login.html')+'" data-t>Connexion</a>'
    +'<button class="os-burger" id="osBurger" aria-expanded="false" aria-controls="osNav" aria-label="Menu"><i></i></button></div></div></header>');

  function footer(){
    var f=document.createElement('footer');f.className='os-ft';
    f.innerHTML='<div class="wrap"><div class="cols"><div><img src="/logo-one-sport-header-white-s.webp" alt="One Sport" width="96" height="64" loading="lazy"><p data-t>Analyser. Développer. Performer.</p></div>'
      +'<div><h4 data-t>Services</h4><ul>'+NAV.map(function(n){return li(n[1],n[2]);}).join('')+'</ul></div>'
      +'<div><h4 data-t>Clubs</h4><ul>'+li('/ffp-pricing.html','Tarifs')+li('/ffp-demo.html','Démo')+li('/ffp-bilan.html','Bilan joueur gratuit')+li('/ffp-register-club.html','Inscrire mon club')+'</ul></div>'
      +'<div><h4 data-t>Informations</h4><ul>'+li('mailto:contact@onesport.fr','Nous contacter')+li('/ffp-legal.html','Mentions légales, CGV et données')+(sec==='academy'?li('/academy/admin-login.html','Administration'):'')+'</ul></div></div>'
      +'<div class="end"><span>© 2026 One Sport, FLANDRE TECH, Clichy</span></div></div>';
    document.body.appendChild(f);
  }

  function apply(){
    document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
    document.querySelectorAll('[data-t]').forEach(function(el){
      if(el._fr===undefined)el._fr=norm(el.textContent);
      var v=t(el._fr); if(el.textContent!==v)el.textContent=v;
    });
    document.dispatchEvent(new CustomEvent('os:lang',{detail:lang}));
  }
  window.OS={t:t,apply:apply,lang:function(){return lang;}};

  document.addEventListener('DOMContentLoaded',function(){
    footer();apply();
    var hd=document.querySelector('.os-hd'),b=document.getElementById('osBurger');
    b.onclick=function(){b.setAttribute('aria-expanded',hd.classList.toggle('open'));};
    document.getElementById('osNav').addEventListener('click',function(){hd.classList.remove('open');b.setAttribute('aria-expanded',false);});
    document.getElementById('osLang').onchange=function(){lang=this.value;try{localStorage.setItem('os_lang',lang);}catch(e){}apply();};
  });
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/ffp-sw.js').catch(function(){});
})();
