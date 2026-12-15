(function () {
  'use strict';
  function el(id) { return document.getElementById(id); }
  var canvas = el('screen'), ctx = canvas.getContext('2d'), key = '', busy = false;
  var gesture = null, dx = 0, dy = 0;
  function status(message) { el('status').textContent = message; }
  function resize() {
    gesture = null;
    canvas.style.width = Math.min(window.innerWidth, Math.max(160,window.innerHeight - 120)*4/3)+'px';
  }
  function drain() {
    if (busy || (!dx && !dy)) return;
    var event = {type:'scroll',x:dx,y:dy};
    dx = dy = 0;
    send(event);
  }
  function send(event) {
    if (busy) { status('Aguarde e repita'); return; }
    busy = true;
    var xhr = new XMLHttpRequest(), start = Date.now();
    function fail() {
      busy = false;
      dx = dy = 0;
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
        ctx.drawImage(img,0,0);
        URL.revokeObjectURL(url);
        el('login').hidden = true;
        el('panel').hidden = el('refresh').hidden = el('reset').hidden = false;
        status('Quadro em '+(Date.now()-start)+' ms');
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
  function tap(p) { if (p.x>=0 && p.x<1024 && p.y>=0 && p.y<768) send({type:'tap',x:p.x,y:p.y}); }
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
    dx = Math.min(2048,Math.max(-2048,dx+x));
    dy = Math.min(2048,Math.max(-2048,dy+y));
    gesture = p;
    gesture.drag = true;
    drain();
  },false);
  canvas.addEventListener('touchend',function (e) {
    e.preventDefault();
    if (gesture && !gesture.drag) tap(gesture);
    gesture = null;
  },false);
  canvas.ontouchcancel = function () { gesture = null; };
  canvas.onwheel = function (e) {
    e.preventDefault();
    dx = Math.max(-2048,Math.min(2048,dx+Math.round(e.deltaX)));
    dy = Math.max(-2048,Math.min(2048,dy+Math.round(e.deltaY)));
    drain();
  };
  window.onresize = resize;
  resize();
}());
