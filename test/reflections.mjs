// Runs with the game paused. Hide a distant planet during the mirror pass only,
// then restore it for the main view. Any changed pixels come from its reflection.
export async function checkLighting(page) {
  return page.evaluate(()=>{
    const {lake,worlds,renderer:r,scene,camera,field:f}=game;
    const gl=r.getContext();
    const near=worlds[0],other=worlds[1];
    function render(){
      r.render(scene,camera);
      const rgba=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
      return rgba;
    }
    function changed(a,b){
      let count=0;
      for(let i=0;i<a.length;i+=4)
        if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>4) count++;
      return count;
    }
    const remote=other.reflection;
    const visibleMirrors=lake.surfaces.filter(s=>s.enabled.value).length;
    const a=render();
    remote.enabled.value=0;
    const remoteSurface=changed(a,render());
    remote.enabled.value=1;
    const eye=camera.position.clone(),orientation=camera.quaternion.clone();
    camera.position.set(-2,2.3,-11);
    camera.lookAt(4.9,.15,-25);
    lake.render(camera);
    const full=render();
    other.root.visible=false;
    lake.render(camera);
    other.root.visible=true;
    const reflectedPlanet=changed(full,render());
    camera.position.copy(eye);camera.quaternion.copy(orientation);
    lake.render(camera);
    // Compare energy variation at a common spatial interval in open terrain.
    const half=h=>(1-2*(h>>15))*((h&1023)+(h&31744?1024:0))*2**(Math.max(1,(h>>10)&31)-25);
    function variation(target,raw){
      const n=target.width, step=n/96;
      const p=new Uint16Array(4*n*n);
      r.readRenderTargetPixels(target,0,0,n,n,p);
      let energy=0,stepChange=0;
      for(let y=43;y<54;y++){
        let prev;
        for(let x=43;x<54;x++){
          const k=4*((y*step+(step>>1))*n+x*step+(step>>1));
          const e=raw?half(p[k])**2+half(p[k+1])**2:half(p[k]);
          if(prev!==undefined)stepChange+=Math.abs(e-prev);
          prev=e;energy+=e;
        }
      }
      return stepChange/energy;
    }
    const raw=variation(f.buffers[f.index],true);
    const filtered=variation(f.filtered[0],false);
    return {visibleMirrors,remoteSurface,reflectedPlanet,raw,filtered};
  });
}
