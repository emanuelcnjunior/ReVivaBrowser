const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

test('iPad preserva toques rápidos, antecipa arraste e agrupa posições sem perder o destino', () => {
  const requests = [], draws = [], elements = {};
  const element = id => elements[id] ||= {style:{}};
  const canvas = element('screen');
  canvas.getContext = () => ({drawImage(...args){draws.push(args);}});
  canvas.getBoundingClientRect = () => ({top:0,left:0,width:512,height:384});
  canvas.addEventListener = (type,fn) => { canvas[type] = fn; };
  class Request {
    open() {}
    setRequestHeader() {}
    send(body) { requests.push(this); this.event = JSON.parse(body); }
    getResponseHeader(name) { return name === 'X-Scroll' ? this.x+','+this.y+',600,5000,90,'+Math.max(0,this.x-128)+','+Math.max(0,this.y-192) : '88'; }
    finish(y=0,x=0) { this.x = x; this.status = 200; this.y = y; this.onload(); }
  }
  const window = {innerWidth:768,innerHeight:1024,requestAnimationFrame:fn=>fn()};
  vm.runInNewContext(fs.readFileSync(__dirname+'/../gateway/app.js','utf8'),{
    window,document:{getElementById:element}, XMLHttpRequest:Request,
    Image:class {naturalWidth=1280; naturalHeight=1152; set src(value){this.onload();}},URL:{createObjectURL(){},revokeObjectURL(){}}
  });
  const touch = y => ({preventDefault(){},touches:[{clientX:15,clientY:y}]});
  element('code').value='test';
  element('code').blur=()=>{};
  element('login').onsubmit(touch(0));
  requests[0].finish();
  for(let i=0;i<5;i++){canvas.touchstart(touch(20));canvas.touchend(touch(20));}
  assert.equal(requests.length,2);
  for(let i=1;i<=5;i++){
    assert.deepEqual(requests[i].event,{type:'tap',x:30,y:40,left:0,top:0});
    requests[i].finish();
  }
  canvas.touchstart(touch(220));
  for(const y of [200,180,140]) canvas.touchmove(touch(y));
  canvas.touchend(touch(140));
  assert.equal(requests.length,6);
  assert.equal(element('status').textContent,'Rolagem local');
  assert.equal(draws.at(-1)[2],250);
  canvas.touchstart(touch(20)); canvas.touchend(touch(20));
  assert.deepEqual(requests[6].event,{type:'tap',x:30,y:40,left:0,top:160});
  requests[6].finish(160);
  assert.deepEqual(draws.at(-1).slice(1),[0,250,1024,678,0,90,1024,678]);
  assert.match(element('status').textContent,/JPEG 88 ms · Servidor 88 ms · Tela/);
  function wheel(deltaX,deltaY) { canvas.onwheel({preventDefault(){},deltaX,deltaY}); }
  wheel(300,500);
  assert.deepEqual(draws.at(-1).slice(1),[256,474,1024,678,0,90,1024,678]);
  wheel(-40,-60);
  wheel(-40,-60);
  assert.equal(requests.length,8);
  requests[7].finish(660,300);
  assert.deepEqual(requests[8].event,{type:'scroll',x:220,y:540});
  assert.deepEqual(draws.at(-2).slice(1),[48,0,1024,90,0,0,1024,90]);
  assert.deepEqual(draws.at(-1).slice(1),[48,162,1024,678,0,90,1024,678]);
  requests[8].finish(540,220);
  wheel(10,20);
  assert.equal(requests.length,9);
  element('refresh').onclick();
  assert.deepEqual(requests[9].event,{type:'frame',left:230,top:560});
  for (const draw of draws) {
    assert.ok(draw[1]>=0 && draw[1]+draw[3]<=1280);
    assert.ok(draw[2]>=0 && draw[2]+draw[4]<=1152);
  }
});
