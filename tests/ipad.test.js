const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

test('iPad preserva toques rápidos, antecipa arraste e agrupa posições sem perder o destino', () => {
  const requests = [], draws = [], elements = {};
  const element = id => elements[id] ||= {style:{},blur(){},appendChild(){},hidden:true,offsetHeight:52};
  const canvas = element('screen');
  canvas.getContext = () => ({clearRect(){},drawImage(...args){draws.push(args);}});
  canvas.getBoundingClientRect = () => ({top:0,left:0,width:512,height:384});
  canvas.addEventListener = (type,fn) => { canvas[type] = fn; };
  class Request {
    open() {}
    setRequestHeader() {}
    send(body) { if (body === null) { this.status=204; this.onload(); return; } requests.push(this); this.event = JSON.parse(body); }
    getResponseHeader(name) { if(name==='X-Address') return encodeURIComponent(this.event.address || ''); return name === 'X-Scroll' ? this.x+','+this.y+',600,5000,90,'+Math.max(0,this.x-128)+','+Math.max(0,this.y-192) : '88'; }
    finish(y=0,x=0) { this.x = x; this.status = 200; this.y = y; this.onload(); }
  }
  var follow, resize;
  const window = {scrollTo(){},clearTimeout(id){ if(id==='poll') follow=null; },setTimeout(fn,ms){
    if(ms===160){resize=fn;return 'resize';}
    if(ms===4000)return 'notice';
    follow=fn;return 'poll';
  },innerWidth:1024,innerHeight:820,requestAnimationFrame:fn=>fn()};
  vm.runInNewContext(fs.readFileSync(__dirname+'/../gateway/app.js','utf8'),{
    window,document:{body:{},getElementById:element,createElement:()=>({})}, XMLHttpRequest:Request,
    Image:class {set src(value){
      const event = requests.at(-1).event;
      this.naturalWidth = event.site === 'web' ? Math.round(event.width*0.8) : event.width + (event.site ? 0 : 256);
      this.naturalHeight = event.site === 'web' ? Math.round(event.height*0.8) : event.height + (event.site ? 0 : 384);
      this.onload();
    }},URL:{createObjectURL(){},revokeObjectURL(){}}
  });
  const touch = y => ({preventDefault(){},touches:[{clientX:15,clientY:y}]});
  element('code').value='abcdef123456';
  element('code').blur=()=>{};
  element('login').onsubmit(touch(0));
  assert.equal(requests.length,0);
  assert.equal(element('home').hidden,false);
  element('address').value='http://localhost/';
  element('address').blur=()=>{};
  element('nav').onsubmit(touch(0));
  assert.equal(requests.length,0);
  element('test').onclick();
  requests[0].finish();
  element('star').onclick();
  assert.equal(element('star').textContent,'★');
  for(let i=0;i<5;i++){canvas.touchstart(touch(20));canvas.touchend(touch(20));}
  assert.equal(requests.length,2);
  for(let i=1;i<=5;i++){
    assert.deepEqual(requests[i].event,{width:1024,height:768,type:'tap',x:30,y:40,left:0,top:0});
    requests[i].finish();
  }
  canvas.touchstart(touch(220));
  for(const y of [200,180,140]) canvas.touchmove(touch(y));
  canvas.touchend(touch(140));
  assert.equal(requests.length,6);
  assert.equal(element('timing').textContent,'Rolagem local');
  assert.equal(draws.at(-1)[2],250);
  canvas.touchstart(touch(20)); canvas.touchend(touch(20));
  assert.deepEqual(requests[6].event,{width:1024,height:768,type:'tap',x:30,y:40,left:0,top:160});
  requests[6].finish(160);
  assert.deepEqual(draws.at(-1).slice(1),[0,250,1024,678,0,90,1024,678]);
  assert.match(element('timing').textContent,/JPEG 88 ms · Servidor 88 ms · Tela/);
  function wheel(deltaX,deltaY) { canvas.onwheel({preventDefault(){},deltaX,deltaY}); }
  wheel(300,500);
  assert.deepEqual(draws.at(-1).slice(1),[256,474,1024,678,0,90,1024,678]);
  wheel(-40,-60);
  wheel(-40,-60);
  assert.equal(requests.length,8);
  requests[7].finish(660,300);
  assert.deepEqual(requests[8].event,{width:1024,height:768,type:'scroll',x:220,y:540});
  assert.deepEqual(draws.at(-2).slice(1),[48,0,1024,90,0,0,1024,90]);
  assert.deepEqual(draws.at(-1).slice(1),[48,162,1024,678,0,90,1024,678]);
  requests[8].finish(540,220);
  wheel(10,20);
  assert.equal(requests.length,9);
  element('refresh').onclick();
  assert.deepEqual(requests[9].event,{width:1024,height:768,type:'frame',left:230,top:560});
  requests[9].finish(560,230);
  element('back').onclick();
  assert.equal(element('home').hidden,false);
  element('books').onclick();
  assert.equal(requests[10].event.site,'books');
  assert.equal(element('next').disabled,true);
  requests[10].finish();
  assert.equal(draws.at(-1).length,5);
  assert.equal(element('panel').hidden,false);
  follow();
  assert.equal(requests[11].event.follow,true);
  requests[11].finish();
  element('expand').onclick();
  assert.equal(element('exit').hidden,false);
  element('exit').onclick();
  element('start').onclick();
  assert.equal(follow,null);
  window.visualViewport={width:768,height:1024,scale:1};
  window.innerWidth=768;
  window.innerHeight=1100;
  element('address').value='globo.com';
  element('nav').onsubmit(touch(0));
  assert.deepEqual(requests[12].event,{type:'frame',site:'web',address:'https://globo.com',navigate:true,width:768,height:972});
  requests[12].finish();
  assert.equal(canvas.height,972);
  element('expand').onclick();
  resize();
  assert.equal(requests[13].event.height,1024);
  requests[13].finish();
  window.visualViewport=null;
  window.innerWidth=1024;
  window.innerHeight=768;
  window.onresize();
  resize();
  requests[14].finish();
  assert.equal(canvas.width,1024);
  assert.equal(canvas.height,768);
  element('exit').onclick();
  resize();
  requests[15].finish();
  wheel(0,120);
  assert.equal(draws.at(-1)[2],-120);
  assert.equal(requests[16].event.type,'scroll');
  element('start').onclick();
  assert.equal(element('home').hidden,false);
  assert.equal(element('panel').hidden,true);
  element('books').onclick();
  requests[16].finish();
  assert.equal(element('panel').hidden,true);
  assert.equal(requests[17].event.site,'books');
  requests[17].finish();
  assert.equal(element('panel').hidden,false);
  for (const draw of draws.filter(d=>d.length===9)) {
    assert.ok(draw[1]>=0 && draw[1]+draw[3]<=1280);
    assert.ok(draw[2]>=0 && draw[2]+draw[4]<=1152);
  }
});
