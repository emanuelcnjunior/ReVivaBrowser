(function () {
  'use strict';
  function el(id) { return document.getElementById(id); }
  var canvas = el('screen'), ctx = canvas.getContext('2d'), key = '', busy = false;
  var gesture = null, frame = null, bounds = [0,0,0,0,0];
  var targetX = 0, targetY = 0, pending = false, paint = false, queue = [];
  function draw() {
    paint = false;
    if (!frame) return;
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
    if (!paint) {
      paint = true;
      if (window.requestAnimationFrame) window.requestAnimationFrame(draw);
      else draw();
    }
    drain();
  }
  function status(message) { el('status').textContent = message; }
  function resize() {
    gesture = null;
    canvas.style.width = Math.min(window.innerWidth, Math.max(160,window.innerHeight - 120)*4/3)+'px';
  }
  function drain() {
    if (busy) return;
    if (queue.length) { send(queue.shift()); return; }
    if (pending) {
      pending = false;
      send({type:'scroll',x:targetX,y:targetY});
    }
  }
  function send(event) {
    if (busy) { status('Aguarde e repita'); return; }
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
        el('panel').hidden = el('refresh').hidden = el('reset').hidden = true;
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
      var img = new Image(), url = URL.createObjectURL(xhr.response);
      img.onerror = function () { URL.revokeObjectURL(url); fail(); };
      img.onload = function () {
        var meta = (xhr.getResponseHeader('X-Scroll') || '').split(',').map(Number);
        if (meta.length !== 7 || img.naturalWidth !== 1280 || img.naturalHeight !== 1152) {
          URL.revokeObjectURL(url);
          fail();
          return;
        }
        frame = img;
        bounds = meta;
        if (!pending && !queue.some(function (item) { return item.type === 'scroll'; })) { targetX = bounds[0]; targetY = bounds[1]; }
        draw();
        URL.revokeObjectURL(url);
        el('login').hidden = true;
        el('panel').hidden = el('refresh').hidden = el('reset').hidden = false;
        status('Quadro '+(Date.now()-start)+' ms · JPEG '+xhr.getResponseHeader('X-Capture-Ms')+' ms');
        busy = false;
        drain();
      };
      img.src = url;
    };
    xhr.send(JSON.stringify(event));
  }
  el('login').onsubmit = function (e) {
    e.preventDefault();
    if (busy) return;
    key = el('code').value.toLowerCase();
    el('code').blur();
    status('Conectando…');
    send({type:'frame'});
  };
  el('keyboard').onsubmit = function (e) {
    e.preventDefault();
    el('text').blur();
    send({type:'text',text:el('text').value});
  };
  el('refresh').onclick = function () { send({type:'frame'}); };
  el('reset').onclick = function () { send({type:'reset'}); };
  function point(t) {
    var r = canvas.getBoundingClientRect();
    return {x:Math.floor((t.clientX-r.left)*1024/r.width),y:Math.floor((t.clientY-r.top)*768/r.height)};
  }
  function tap(p) {
    if (p.x<0 || p.x>=1024 || p.y<0 || p.y>=768) return;
    if (queue.length + (pending ? 2 : 1) > 8) { status('Aguarde e repita'); return; }
    if (pending) {
      queue.push({type:'scroll',x:targetX,y:targetY});
      pending = false;
    }
    queue.push({type:'tap',x:p.x,y:p.y});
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
