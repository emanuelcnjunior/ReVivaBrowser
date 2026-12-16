(function () {
  'use strict';
  function el(id) { return document.getElementById(id); }
  var canvas = el('screen'), ctx = canvas.getContext('2d'), key = '', busy = false;
  var gesture = null, frame = null, bounds = [0,0,0,0,0];
  var targetX = 0, targetY = 0, pending = false, paint = false, queue = [];
  function draw() {
    paint = false;
    if (!frame) return;
    if (site === 'books') { ctx.drawImage(frame,0,0); return; }
    // Recorta o JPEG já decodificado. Nunca apaga a tela entre quadros.
    var x = Math.max(0,Math.min(frame.naturalWidth-1024,targetX-bounds[5]));
    var y = Math.max(0,Math.min(frame.naturalHeight-768,targetY-bounds[6]));
    var h = bounds[4];
    ctx.drawImage(frame,x,0,1024,h,0,0,1024,h);
    ctx.drawImage(frame,x,h+y,1024,768-h,0,h,1024,768-h);
  }
  function move(x,y) {
    var nx = Math.max(0,Math.min(bounds[2],targetX+x));
    var ny = Math.max(0,Math.min(bounds[3],targetY+y));
    if (nx === targetX && ny === targetY) return;
    targetX = nx;
    targetY = ny;
    pending = true;
    if (!paint && site !== 'books') {
      paint = true;
      if (window.requestAnimationFrame) window.requestAnimationFrame(draw);
      else draw();
    }
    drain();
  }
  function status(message) { el('status').textContent = message; }
  function resize() {
    gesture = null;
    canvas.style.width = Math.min(window.innerWidth, Math.max(160,window.innerHeight - (el('exit').hidden ? 180 : 0))*4/3)+'px';
  }
  // Solicita outra imagem antes de consumir toda a margem disponível.
  function needsFrame() {
    if (site === 'books') return true;
    var x = targetX-bounds[5], y = targetY-bounds[6];
    return (x<64 && bounds[5]>0) || (x>192 && bounds[5]+256<bounds[2]) ||
      (y<96 && bounds[6]>0) || (y>288 && bounds[6]+384<bounds[3]);
  }
  function drain() {
    if (busy) return;
    if (queue.length) { send(queue.shift()); return; }
    if (pending) {
      pending = false;
      if (needsFrame()) send({type:'scroll',x:targetX,y:targetY});
      else status('Rolagem local');
    }
  }
  function send(event) {
    if (busy) { status('Aguarde e repita'); return; }
    window.clearTimeout(timer);
    if (site === 'books') {
      event.site = site;
      if (!event.follow) retries = event.type === 'scroll' ? 1 : 3;
    }
    if (site === 'test' && (event.type === 'text' || (event.type === 'frame' && frame))) {
      event.left = targetX;
      event.top = targetY;
    }
    busy = true;
    var xhr = new XMLHttpRequest(), start = Date.now();
    function fail() {
      busy = false;
      queue = [];
      pending = false;
      targetX = bounds[0];
      targetY = bounds[1];
      draw();
      if (xhr.status === 401 || xhr.status === 429) {
        key = '';
        el('login').hidden = false;
        focusMode(false);
        el('panel').hidden = el('nav').hidden = true;
        status(xhr.status === 429 ? 'Aguarde 1 minuto' : 'Código inválido');
      } else status('Falha de conexão. Tente novamente.');
    }
    xhr.open('POST','/quadro',true);
    xhr.timeout = 60000;
    xhr.responseType = 'blob';
    xhr.setRequestHeader('X-ReViva',key);
    xhr.onerror = xhr.ontimeout = fail;
    xhr.onload = function () {
      if (xhr.status !== 200) { fail(); return; }
      var received = Date.now();
      var img = new Image(), url = URL.createObjectURL(xhr.response);
      img.onerror = function () { URL.revokeObjectURL(url); fail(); };
      img.onload = function () {
        var meta = (xhr.getResponseHeader('X-Scroll') || '').split(',').map(Number);
        if (meta.length !== 7 || img.naturalWidth !== (site === 'books' ? 1024 : 1280) || img.naturalHeight !== (site === 'books' ? 768 : 1152)) {
          URL.revokeObjectURL(url);
          fail();
          return;
        }
        frame = img;
        bounds = meta;
        if (!pending && !queue.length) { targetX = bounds[0]; targetY = bounds[1]; }
        draw();
        URL.revokeObjectURL(url);
        el('login').hidden = true;
        el('panel').hidden = el('refresh').hidden = el('reset').hidden = false;
        var end = Date.now();
        status('Quadro '+(end-start)+' ms · JPEG '+xhr.getResponseHeader('X-Capture-Ms')+
          ' ms · Servidor '+xhr.getResponseHeader('X-Server-Ms')+' ms · Tela '+(end-received)+' ms');
        busy = false;
        drain();
        if (!busy && site === 'books' && retries > 0) {
          timer = window.setTimeout(function () {
            retries--;
            send({type:'frame',follow:true});
          },retries === 3 ? 450 : 1400);
        }
      };
      img.src = url;
    };
    xhr.send(JSON.stringify(event));
  }
  var urls = {home:'reviva://inicio',test:'reviva://teste',books:'https://books2.emanuell.duckdns.org/'};
  var site = 'home', trail = ['home'], cursor = 0, favorites = {}, timer, retries = 0;
  try {
    favorites.books = window.localStorage.getItem('rv.books') === '1';
    favorites.test = window.localStorage.getItem('rv.test') === '1';
  } catch (ignore) {}
  function controls() {
    el('back').disabled = cursor === 0;
    el('next').disabled = cursor === trail.length-1;
    el('star').disabled = el('expand').disabled = el('refresh').disabled = site === 'home';
    el('star').textContent = favorites[site] ? '★' : '☆';
    el('favbooks').hidden = !favorites.books;
    el('favtest').hidden = !favorites.test;
    el('empty').hidden = favorites.books || favorites.test;
    el('address').value = urls[site];
  }
  function focusMode(enabled) {
    document.body.className = enabled ? 'focus' : '';
    el('exit').hidden = !enabled;
    resize();
  }
  function go(dest,step) {
    if (busy) { status('Aguarde o quadro atual'); return; }
    window.clearTimeout(timer);
    if (step) cursor += step;
    else if (dest !== site) { trail = trail.slice(0,cursor+1); cursor = trail.push(dest)-1; }
    site = dest;
    frame = null;
    gesture = null;
    pending = false;
    queue = [];
    targetX = targetY = 0;
    el('panel').hidden = true;
    el('home').hidden = site !== 'home';
    el('text').value = '';
    el('text').placeholder = site === 'books' ? 'Buscar no catálogo' : 'Digite um texto de teste';
    el('submitText').textContent = site === 'books' ? 'Buscar' : 'Enviar texto';
    controls();
    if (site === 'home') { status('Conectado'); return; }
    status(site === 'books' ? 'Abrindo Biblioteca…' : 'Abrindo teste…');
    send({type:'frame'});
  }
  el('nav').onsubmit = function (e) {
    e.preventDefault();
    var address = el('address').value.trim().toLowerCase().replace(/\/$/,'');
    el('address').blur();
    if (address === 'reviva://inicio') go('home');
    else if (address === 'reviva://teste') go('test');
    else if (address === 'books2.emanuell.duckdns.org' || address === urls.books.slice(0,-1)) go('books');
    else status('Endereço não autorizado');
  };
  el('books').onclick = el('favbooks').onclick = function () { go('books'); };
  el('test').onclick = el('favtest').onclick = function () { go('test'); };
  el('start').onclick = function () { go('home'); };
  el('back').onclick = function () { if (cursor) go(trail[cursor-1],-1); };
  el('next').onclick = function () { if (cursor+1<trail.length) go(trail[cursor+1],1); };
  el('expand').onclick = function () { if (frame) focusMode(true); };
  el('exit').onclick = function () { focusMode(false); };
  el('star').onclick = function () {
    favorites[site] = !favorites[site];
    try { window.localStorage.setItem('rv.'+site,favorites[site] ? '1' : '0'); }
    catch (ignore) { status('Favorito salvo somente nesta sessão'); }
    controls();
  };
  el('login').onsubmit = function (e) {
    e.preventDefault();
    if (busy) return;
    key = el('code').value.toLowerCase();
    el('code').blur();
    if (!/^[0-9a-f]{12}$/.test(key)) { status('Confira o código de 12 caracteres'); return; }
    busy = true;
    status('Conectando…');
    var auth = new XMLHttpRequest();
    auth.open('POST','/entrar',true);
    auth.timeout = 10000;
    auth.setRequestHeader('X-ReViva',key);
    auth.onerror = auth.ontimeout = function () { busy = false; status('Servidor indisponível'); };
    auth.onload = function () {
      busy = false;
      if (auth.status !== 204) { status(auth.status === 429 ? 'Aguarde 1 minuto' : 'Confira o código'); return; }
      el('code').value = '';
      el('login').hidden = true;
      el('nav').hidden = false;
      go('home');
    };
    auth.send(null);
  };
  el('keyboard').onsubmit = function (e) {
    e.preventDefault();
    el('text').blur();
    if (queue.length >= 8) { status('Aguarde e repita'); return; }
    queue.push({type:'text',text:el('text').value});
    drain();
  };
  el('refresh').onclick = function () { send({type:'frame'}); };
  el('reset').onclick = function () { send({type:'reset'}); };
  function point(t) {
    var r = canvas.getBoundingClientRect();
    return {x:Math.floor((t.clientX-r.left)*1024/r.width),y:Math.floor((t.clientY-r.top)*768/r.height)};
  }
  function tap(p) {
    if (!frame || p.x<0 || p.x>=1024 || p.y<0 || p.y>=768) return;
    if (queue.length + (pending && site === 'books' ? 2 : 1) > 8) { status('Aguarde e repita'); return; }
    if (site === 'books') {
      if (pending) queue.push({type:'scroll',x:targetX,y:targetY});
      pending = false;
      queue.push({type:'tap',x:p.x,y:p.y});
      drain();
      return;
    }
    pending = false;
    // O toque leva a posição exibida, mesmo após uma rolagem só local.
    queue.push({type:'tap',x:p.x,y:p.y,
      left:Math.max(bounds[5],Math.min(bounds[5]+256,targetX)),
      top:Math.max(bounds[6],Math.min(bounds[6]+384,targetY))});
    drain();
  }
  canvas.onclick = function (e) { tap(point(e)); };
  canvas.addEventListener('touchstart',function (e) {
    e.preventDefault();
    gesture = e.touches.length === 1 ? point(e.touches[0]) : null;
  },false);
  canvas.addEventListener('touchmove',function (e) {
    e.preventDefault();
    if (!gesture || e.touches.length !== 1) return;
    var p = point(e.touches[0]), x = gesture.x-p.x, y = gesture.y-p.y;
    if (!gesture.drag && Math.abs(x)+Math.abs(y)<8) return;

    gesture = p;
    gesture.drag = true;
    move(x,y);
  },false);
  canvas.addEventListener('touchend',function (e) {
    e.preventDefault();
    if (gesture && !gesture.drag) tap(gesture);
    gesture = null;
  },false);
  canvas.ontouchcancel = function () { gesture = null; };
  canvas.onwheel = function (e) {
    e.preventDefault();
    move(Math.round(e.deltaX),Math.round(e.deltaY));
  };
  window.onresize = resize;
  resize();
}());
