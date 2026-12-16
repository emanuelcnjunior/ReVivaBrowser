(function () {
  'use strict';
  function el(id) { return document.getElementById(id); }
  var canvas = el('screen'), ctx = canvas.getContext('2d'), key = '', busy = false;
  var width = 1024, height = 768, resizing = false, resizeTimer, noticeTimer;
  var generation = 0, deferred = null, late = 0;
  var gesture = null, frame = null, bounds = [0,0,0,0,0];
  var targetX = 0, targetY = 0, pending = false, paint = false, queue = [];
  function draw() {
    paint = false;
    if (!frame) return;
    if (site !== 'test') {
      // Mostra o deslocamento antes de receber a próxima imagem do servidor.
      var left = Math.max(-width/3,Math.min(width/3,bounds[0]-targetX));
      var top = Math.max(-height/3,Math.min(height/3,bounds[1]-targetY));
      if (left || top) ctx.clearRect(0,0,width,height);
      ctx.drawImage(frame,left,top,width,height);
      return;
    }
    // Recorta o JPEG já decodificado. Nunca apaga a tela entre quadros.
    var x = Math.max(0,Math.min(frame.naturalWidth-width,targetX-bounds[5]));
    var y = Math.max(0,Math.min(frame.naturalHeight-height,targetY-bounds[6]));
    var h = bounds[4];
    ctx.drawImage(frame,x,0,width,h,0,0,width,h);
    ctx.drawImage(frame,x,h+y,width,height-h,0,h,width,height-h);
  }
  function move(x,y) {
    if (!frame || resizing) return;
    var nx = Math.max(0,Math.min(bounds[2],targetX+x));
    var ny = Math.max(0,Math.min(bounds[3],targetY+y));
    if (nx === targetX && ny === targetY) return;
    targetX = nx;
    targetY = ny;
    pending = true;
    if (!paint) {
      paint = true;
      if (window.requestAnimationFrame) window.requestAnimationFrame(draw);
      else draw();
    }
    drain();
  }
  function status(message) {
    if (message.indexOf('Quadro ') === 0 || message === 'Rolagem local') {
      el('timing').textContent = message;
      message = '';
    }
    window.clearTimeout(noticeTimer);
    el('status').textContent = message;
    el('status').hidden = !message;
    if (message && message.indexOf('…')<0) noticeTimer = window.setTimeout(function () {
      el('status').hidden = true;
    },4000);
  }
  function dimensions() {
    var visual = window.visualViewport;
    var useVisual = visual && visual.scale === 1 && el('keyboard').hidden;
    var w = Math.round(useVisual ? visual.width : window.innerWidth);
    var h = Math.round(useVisual ? visual.height : window.innerHeight) - (el('exit').hidden ? el('nav').offsetHeight : 0);
    h = Math.max(160,h);
    var scale = Math.min(1,1280/Math.max(w,h),Math.sqrt(1100000/(w*h)));
    canvas.style.width = w+'px';
    canvas.style.height = h+'px';
    return {width:Math.max(160,Math.floor(w*scale)),height:Math.max(160,Math.floor(h*scale))};
  }
  function resize() {
    gesture = null;
    if (site === 'home' || !el('keyboard').hidden || !key) return;
    dimensions();
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      if (site === 'home' || !el('keyboard').hidden || !key) return;
      var size = dimensions();
      if (size.width === width && size.height === height) return;
      pending = false;
      queue = queue.filter(function (item) { return item.type === 'text' || item.type === 'enter'; });
      resizing = true;
      drain();
    },160);
  }
  // Solicita outra imagem antes de consumir toda a margem disponível.
  function needsFrame() {
    if (site !== 'test') return true;
    var x = targetX-bounds[5], y = targetY-bounds[6];
    return (x<64 && bounds[5]>0) || (x>192 && bounds[5]+256<bounds[2]) ||
      (y<96 && bounds[6]>0) || (y>288 && bounds[6]+384<bounds[3]);
  }
  function drain() {
    if (busy) return;
    if (deferred) {
      var next = deferred;
      deferred = null;
      send(next);
      return;
    }
    if (resizing) {
      resizing = false;
      send({type:'frame'});
      return;
    }
    if (queue.length) { send(queue.shift()); return; }
    if (pending) {
      pending = false;
      if (needsFrame()) send({type:'scroll',x:targetX,y:targetY});
      else status('Rolagem local');
    }
  }
  function send(event) {
    if (busy) {
      if (!event.follow) deferred = event;
      return;
    }
    window.clearTimeout(timer);
    var size = dimensions();
    event.width = size.width;
    event.height = size.height;
    if (site === 'web') event.address = address;
    if (site !== 'test') {
      event.site = site;
      if (!event.follow) {
        retries = event.type === 'scroll' ? 1 : 3;
        late = event.type === 'scroll' ? 0 : 6;
      }
    }
    if (site === 'test' && (event.type === 'text' || (event.type === 'frame' && frame))) {
      event.left = targetX;
      event.top = targetY;
    }
    busy = true;
    var id = generation;
    var xhr = new XMLHttpRequest(), start = Date.now();
    function obsolete() {
      if (id === generation) return false;
      busy = false;
      drain();
      return true;
    }
    function fail() {
      if (obsolete()) return;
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
      } else status(xhr.status === 400 ? 'Endereço ou ação indisponível' : 'Não foi possível abrir. Tente atualizar.');
    }
    xhr.open('POST','/quadro',true);
    xhr.timeout = 60000;
    xhr.responseType = 'blob';
    xhr.setRequestHeader('X-ReViva',key);
    xhr.onerror = xhr.ontimeout = fail;
    xhr.onload = function () {
      if (obsolete()) return;
      if (xhr.status !== 200) { fail(); return; }
      var received = Date.now();
      var img = new Image(), url = URL.createObjectURL(xhr.response);
      img.onerror = function () { URL.revokeObjectURL(url); fail(); };
      img.onload = function () {
        if (id !== generation) { URL.revokeObjectURL(url); obsolete(); return; }
        var meta = (xhr.getResponseHeader('X-Scroll') || '').split(',').map(Number);
        var raster = site === 'web' ? 0.8 : 1;
        var validImage = Math.abs(img.naturalWidth-size.width*raster-(site === 'test' ? 256 : 0)) <= 1 &&
          Math.abs(img.naturalHeight-size.height*raster-(site === 'test' ? 384 : 0)) <= 1;
        if (meta.length !== 7 || !(validImage || (site === 'web' &&
            img.naturalWidth === size.width && img.naturalHeight === size.height))) {
          URL.revokeObjectURL(url);
          fail();
          return;
        }
        width = size.width;
        height = size.height;
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        if (site === 'web') {
          var actual = decodeURIComponent(xhr.getResponseHeader('X-Address') || '');
          if (actual && actual !== address) {
            if (event.navigate || event.type === 'reload') trail[cursor] = actual;
            else { trail = trail.slice(0,cursor+1); cursor = trail.push(actual)-1; }
            address = actual;
            remember(address);
            controls();
          }
        }
        if (event.navigate) remember(destination());
        frame = img;
        bounds = meta;
        if (!pending && !queue.length) { targetX = bounds[0]; targetY = bounds[1]; }
        draw();
        URL.revokeObjectURL(url);
        el('login').hidden = true;
        el('panel').hidden = el('refresh').hidden = el('reset').hidden = false;
        var end = Date.now();
        if (event.navigate) {
          el('opening').textContent = 'Primeiro quadro '+(end-start)+' ms · Preparação '+
            xhr.getResponseHeader('X-Prepare-Ms')+' ms · Navegação '+xhr.getResponseHeader('X-Navigate-Ms')+' ms';
        }
        status('Quadro '+(end-start)+' ms · JPEG '+xhr.getResponseHeader('X-Capture-Ms')+
          ' ms · Servidor '+xhr.getResponseHeader('X-Server-Ms')+' ms · Tela '+(end-received)+' ms');
        busy = false;
        drain();
        var waiting = late > 0 && Number(xhr.getResponseHeader('X-Pending')) > 0;
        if (!busy && site !== 'test' && (retries > 0 || waiting)) {
          timer = window.setTimeout(function () {
            if (retries > 0) retries--;
            else late--;
            send({type:'frame',follow:true});
          },retries === 3 ? 180 : retries === 2 ? 650 : retries === 1 ? 1500 : 5000);
        }
      };
      img.src = url;
    };
    xhr.send(JSON.stringify(event));
  }
  var urls = {home:'',test:'reviva://teste',books:'https://books2.emanuell.duckdns.org/'};
  var site = 'home', address = '', trail = ['home'], cursor = 0, timer, retries = 0;
  var favorites = loadList('rv.stars'), recent = loadList('rv.recent');
  function loadList(name) {
    try {
      var list = JSON.parse(window.localStorage.getItem(name) || '[]');
      if (Array.isArray(list)) return list.filter(function (s) {
        return typeof s === 'string' && (s === 'test' || s === 'books' || /^https:\/\//i.test(s));
      }).slice(0,40);
    } catch (ignore) {}
    return [];
  }
  function store(name,list) {
    try { window.localStorage.setItem(name,JSON.stringify(list)); }
    catch (ignore) { status('Armazenamento indisponível neste iPad'); }
  }
  try {
    if (!window.localStorage.getItem('rv.stars')) {
      ['books','test'].forEach(function (s) {
        if (window.localStorage.getItem('rv.'+s) === '1') favorites.push(s);
      });
    }
  } catch (ignore) {}
  function destination() { return site === 'web' ? address : site; }
  function remember(dest) {
    if (dest === 'home') return;
    if (/^https:/i.test(dest)) dest = dest.split(/[?#]/)[0];
    recent = [dest].concat(recent.filter(function (s) { return s !== dest; })).slice(0,6);
    store('rv.recent',recent);
  }
  function tiles(id,list) {
    var parent = el(id);
    parent.textContent = '';
    list.forEach(function (dest) {
      var item = document.createElement('button');
      item.textContent = dest === 'books' ? 'Komga Biblioteca' : dest === 'test' ? 'Teste de interação' :
        dest.slice(8,66)+(dest.length>66 ? '…' : '');
      item.onclick = function () { go(dest); };
      parent.appendChild(item);
    });
  }
  function controls() {
    el('back').disabled = cursor === 0;
    el('next').disabled = cursor === trail.length-1;
    el('star').disabled = el('keys').disabled = el('expand').disabled =
      el('reset').disabled = el('fullscreen').disabled = el('refresh').disabled = site === 'home';
    el('star').textContent = favorites.indexOf(destination())>=0 ? '★' : '☆';
    if (site === 'home') {
      el('empty').hidden = !!favorites.length;
      el('recentTitle').hidden = !recent.length;
      tiles('favorites',favorites);
      tiles('recent',recent);
    }
    if (document.activeElement !== el('address')) el('address').value = site === 'web' ? address : urls[site];
  }
  function hideKeys() {
    el('text').blur();
    el('keyboard').hidden = true;
    el('text').value = '';
  }
  function focusMode(enabled) {
    hideKeys();
    el('more').hidden = true;
    document.body.className = enabled ? 'focus' : '';
    el('exit').hidden = !enabled;
    resize();
  }
  function go(dest,step) {
    generation++;
    deferred = null;
    resizing = false;
    window.clearTimeout(resizeTimer);
    window.clearTimeout(timer);
    hideKeys();
    el('more').hidden = true;
    if (step) cursor += step;
    else if (dest !== destination()) { trail = trail.slice(0,cursor+1); cursor = trail.push(dest)-1; }
    site = dest === 'home' || dest === 'books' || dest === 'test' ? dest : 'web';
    address = site === 'web' ? dest : '';
    frame = null;
    gesture = null;
    pending = false;
    queue = [];
    targetX = targetY = 0;
    el('panel').hidden = true;
    el('home').hidden = site !== 'home';
    el('text').placeholder = site === 'books' ? 'Buscar no catálogo' : 'Digite o texto';
    el('submitText').textContent = site === 'books' ? 'Buscar' : 'Enviar';
    el('enter').hidden = site !== 'web';
    window.scrollTo(0,0);
    controls();
    if (site === 'home') { status(''); return; }
    status('Abrindo página…');
    send({type:'frame',navigate:true});
  }
  el('address').onfocus = function () { this.select(); };
  el('nav').onsubmit = function (e) {
    e.preventDefault();
    var raw = el('address').value.trim(), name = raw.toLowerCase().replace(/\/$/,'');
    el('address').blur();
    if (!raw || name === 'reviva://inicio') go('home');
    else if (name === 'reviva://teste') go('test');
    else if (name === 'books2.emanuell.duckdns.org' || name === urls.books.slice(0,-1)) go('books');
    else if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https:\/\//i.test(raw)) status('Use um endereço HTTPS público');
    else if (/^https:\/\//i.test(raw)) go(raw);
    else if (/^[^\s/]+\.[^\s/]+/.test(raw)) go('https://'+raw);
    else go('https://www.google.com/search?q='+encodeURIComponent(raw));
  };
  el('globo').onclick = function () { go('https://globo.com/'); };
  el('books').onclick = function () { go('books'); };
  el('test').onclick = function () { go('test'); };
  el('start').onclick = function () { go('home'); };
  el('back').onclick = function () { if (cursor) go(trail[cursor-1],-1); };
  el('next').onclick = function () { if (cursor+1<trail.length) go(trail[cursor+1],1); };
  el('fullscreen').onclick = el('expand').onclick = function () { if (frame) focusMode(true); };
  el('exit').onclick = function () { focusMode(false); };
  el('menu').onclick = function () { el('more').hidden = !el('more').hidden; };
  el('clear').onclick = function () {
    recent = [];
    store('rv.recent',recent);
    trail = site === 'home' ? ['home'] : ['home',destination()];
    cursor = trail.length-1;
    el('more').hidden = true;
    controls();
  };
  el('keys').onclick = function () {
    el('more').hidden = true;
    if (!el('keyboard').hidden) { hideKeys(); return; }
    el('keyboard').hidden = false;
    el('text').focus();
  };
  el('hideKeys').onclick = function () { hideKeys(); resize(); };
  el('enter').onclick = function () {
    if (queue.length > 6) { status('Aguarde e repita'); return; }
    if (el('text').value) queue.push({type:'text',text:el('text').value});
    hideKeys();
    queue.push({type:'enter'});
    drain();
  };
  el('star').onclick = function () {
    var dest = destination(), i = favorites.indexOf(dest);
    if (i>=0) favorites.splice(i,1);
    else { favorites.unshift(dest); favorites = favorites.slice(0,40); }
    store('rv.stars',favorites);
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
    var value = el('text').value;
    hideKeys();
    if (queue.length >= 8) { status('Aguarde e repita'); return; }
    queue.push({type:'text',text:value});
    drain();
  };
  el('refresh').onclick = function () {
    if (!frame) { go(destination()); return; }
    send({type:site === 'web' ? 'reload' : 'frame'});
  };
  el('reset').onclick = function () { el('more').hidden = true; send({type:'reset'}); };
  function point(t) {
    var r = canvas.getBoundingClientRect();
    return {x:Math.floor((t.clientX-r.left)*width/r.width),y:Math.floor((t.clientY-r.top)*height/r.height)};
  }
  function tap(p) {
    if (!frame || resizing || p.x<0 || p.x>=width || p.y<0 || p.y>=height) return;
    if (queue.length + (pending && site !== 'test' ? 2 : 1) > 8) { status('Aguarde e repita'); return; }
    if (site !== 'test') {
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
  window.onorientationchange = window.onresize = resize;
  if (window.visualViewport) window.visualViewport.addEventListener('resize',resize);
  window.onpageshow = function () {
    if (key && frame && !busy && site !== 'home') send({type:'frame'});
  };
  resize();
}());
