import { checkLighting } from './reflections.mjs';
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const benchmark=process.argv.includes('--benchmark');
const browser=await chromium.launch({
  channel:process.env.BROWSER || 'msedge', args:['--enable-gpu','--ignore-gpu-blocklist']
});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await mkdir('captures',{recursive:true});
  const capture=async name=>page.screenshot({path:'captures/'+name+'.jpg',quality:95});
  const state=()=>page.evaluate(()=>({...game.state,lag:game.field.phaseLag}));
  const wait=(predicate,timeout=12000)=>page.waitForFunction(predicate,undefined,{timeout});
  const key=k=>page.keyboard.press(k);
  const base=process.argv.includes('--offline')?pathToFileURL('Reflector.html').href:process.env.URL_GAME||'http://127.0.0.1:4173/';
  await page.goto(base+'?test');
  await wait(()=>window.game?.state.age>.8);
  await capture('vesper');
  if(benchmark){
    const results={browser:browser.version()};
    await key('l');
    for(const id of ['test','pathTest']){
      await page.click('#'+id);
      await wait(()=>!game.state.busy,120000);
      const result=(await state()).labResult;
      assert.ok(result,await page.locator('#results').textContent());
      results[id]=result;
      console.log(id,JSON.stringify(result));
      await capture(id);
    }
    await page.click('#previewBtn');
    await page.waitForSelector('#reference',{state:'visible'});
    await capture('traced');
    await key('Escape');
    await key('l');
    await writeFile('captures/measurements.json',JSON.stringify(results,null,2)+'\n');
  } else {
    await key('p');
    const lighting=await checkLighting(page);
    console.log('Lighting probes',lighting);
    assert.ok(lighting.visibleMirrors>1 && lighting.remoteSurface>100);
    assert.ok(lighting.reflectedPlanet>100);
    assert.ok(lighting.filtered>0 && lighting.filtered<.35*lighting.raw);
    const data=await page.evaluate(()=>{
      // The advancing field must show causal delay, a reflected echo and
      // destructive interference from opposite relay phases.
      const f=game.field, w=game.worlds[0];
      const v={x:0,z:0};
      f.reset();f.pulse(v);f.advance(8);
      const ahead=f.read(0,5);
      f.advance(72);
      const arrived=f.read(0,5);
      function echo(obstacles){
        f.bind({...w,obstacles});
        f.pulse(v);f.advance(106);
        return f.read(0,0);
      }
      const plain=echo([]), reflected=echo([[0,4.5,1]]);
      f.bind(w);
      function center(lag){
        f.phaseLag=lag;f.reset();f.advance(75);return f.read(0,-8,0);
      }
      const constructive=center(0),destructive=center(Math.PI);
      f.phaseLag=0;f.reset();f.advance(390);
      return {ahead,arrived,plain,reflected,constructive,destructive};
    });
    console.log('Wave probes',data);
    assert.equal(data.ahead,0);
    assert.ok(data.arrived>.0001 && data.reflected>data.plain*5);
    assert.ok(data.constructive>data.destructive*2);
    await key('p');await key('Space');
    await wait(()=>game.player.pos.y>.5);
    await wait(()=>game.player.grounded);
    await key('l');
    await page.check('#phase');await page.check('#overhead');
    await page.waitForTimeout(180);await capture('amplitude');
    await page.uncheck('#phase');await page.uncheck('#overhead');
    await page.click('#close');
    await key('q');await page.waitForTimeout(500);
    assert.equal((await state()).linked,false);
    for(let i=0;i<5;i++){
      const {index,lag}=await state();
      assert.equal(index,i);
      console.log('Landing',i+1,'phase',lag);
      assert.ok(Number.isFinite(lag));
      await page.keyboard.down('Shift');
      await page.keyboard.down('w');
      await wait(()=>game.state.distance<3.03,6500);
      await page.keyboard.up('w');
      await page.keyboard.up('Shift');
      await key('q');
      await wait(()=>game.state.linked,2500);
      if(!i)await capture('linked');
      await key('e');
      await wait(()=>game.state.flight);
      if(!i){
        await page.waitForTimeout(1700);
        await capture('crossing');
        assert.ok(await page.evaluate(()=>{
          const {lake,worlds}=game;
          const s=worlds[1].reflection;
          return s.enabled.value===1 && lake.frame-s.last<10;
        }));
      }
      await wait(()=>!game.state.flight);
      if(i!==4)await capture('world'+(i+2));
    }
    assert.equal((await state()).panel,'win');
    await capture('complete');
    await page.click('#again');
    assert.equal((await state()).done,false);
    assert.equal((await state()).index,0);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS');
} catch(e) {
  if(errors.length)console.error(errors);
  const page=browser.contexts()[0]?.pages()[0];
  if(page){
    console.error(await page.evaluate(()=>window.game?.state));
    await page.screenshot({path:'captures/failure.jpg'});
  }
  throw e;
} finally {await browser.close();}
