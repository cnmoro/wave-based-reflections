// Package the import graph and resources into a single offline HTML document.
// All module specifiers inside data URLs must be absolute or import-map keys.
import { readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';

const read=file=>readFileSync(file,'utf8');
const url=(mime,buffer)=>'data:'+mime+';base64,'+buffer.toString('base64');
const resource=(file,mime)=>url(mime,readFileSync(file));
const modules=new Map();
function embed(file){
  const key='reflector/'+file;
  if(modules.has(key))return key;
  modules.set(key,null);
  const code=read(file).replace(/\b(from\s*|import\s*\(\s*)(["'])(\.{1,2}\/[^"']+|three)\2/g,
    (_,prefix,quote,path)=>{
      const src=path==='three'?'vendor/three.module.min.js':posix.join(posix.dirname(file),path);
      return prefix+quote+embed(src)+quote;
    });
  modules.set(key,url('text/javascript',Buffer.from(code)));
  return key;
}
const main=embed('src/main.js');
const textures=Object.fromEntries(['diff','nor_gl','rough','disp'].map(name=>
  [name,resource('assets/'+name+'.jpg','image/jpeg')]));
const font='assets/space-grotesk-latin-wght-normal.woff2';
const css=read('style.css').replace(font,resource(font,'font/woff2'));
const licenses=['vendor/LICENSE','vendor/LICENSE-bvh','vendor/LICENSE-pathtracer','assets/LICENSE'].map(read).join('\n');
const script='globalThis.reflectorImages='+JSON.stringify(textures)+';';
let html=read('index.html').replaceAll('icon.svg',resource('icon.svg','image/svg+xml'))
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace(/<script type="importmap">.*?<\/script>/,()=>'<script type="importmap">'+JSON.stringify({imports:Object.fromEntries(modules)})+'</script>')
  .replace('<script type="module" src="src/main.js"></script>',()=>'<script>'+script+'</script><script type="module">import "'+main+'";</script>');
html+='\n<!-- Third-party licenses\n'+licenses.replaceAll('--','- -')+'\n-->';
writeFileSync('Reflector.html',html);
console.log('Reflector.html built from '+modules.size+' modules ('+(html.length/1048576).toFixed(1)+' MiB).');
