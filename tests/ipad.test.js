const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

test('iPad preserva toques rápidos, antecipa arraste e agrupa posições sem perder o destino', () => {
  const requests = [], draws = [], elements = {};
  const element = id => elements[id] ||= {style:{}};
  const canvas = element('screen');
  canvas.getContext = () => ({clearRect(){},drawImage(...args){draws.push(args);}});
  canvas.getBoundingClientRect = () => ({top:0,left:0,width:512,height:384});
  canvas.addEventListener = (type,fn) => { canvas[type] = fn; };
  class Request {
    open() {}
    setRequestHeader() {}
    send(body) { requests.push(this); this.event = JSON.parse(body); }
    getResponseHeader(name) { return name === 'X-Scroll' ? '0,'+this.y+',600,5000,90' : '88'; }
    finish(y=0) { this.status = 200; this.y = y; this.onload(); }
  }
  const window = {innerWidth:768,innerHeight:1024,requestAnimationFrame:fn=>fn()};
  vm.runInNewContext(fs.readFileSync(__dirname+'/../gateway/app.js','utf8'),{
    window,document:{getElementById:element}, XMLHttpRequest:Request,
    Image:class {set src(value){this.onload();}},URL:{createObjectURL(){},revokeObjectURL(){}}
  });
  const touch = y => ({preventDefault(){},touches:[{clientX:15,clientY:y}]});
  element('code').value='test';
  element('code').blur=()=>{};
  element('login').onsubmit(touch(0));
  requests[0].finish();
  for(let i=0;i<5;i++){canvas.touchstart(touch(20));canvas.touchend(touch(20));}
  assert.equal(requests.length,2);
  for(let i=1;i<=5;i++){
    assert.deepEqual(requests[i].event,{type:'tap',x:30,y:40});
    requests[i].finish();
  }
  canvas.touchstart(touch(220));
  for(const y of [200,180,140]) canvas.touchmove(touch(y));
  canvas.touchend(touch(140));
  assert.equal(requests.length,7);
  assert.equal(draws.at(-1)[2],250);
  requests[6].finish(40);
  assert.deepEqual(requests[7].event,{type:'scroll',x:0,y:160});
  requests[7].finish(160);
  assert.equal(draws.at(-1).length,3);
  assert.match(element('status').textContent,/JPEG 88 ms/);
  assert.equal(requests.length,8);
});
