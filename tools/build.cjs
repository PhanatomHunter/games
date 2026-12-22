// Offline builder; dependencies are pinned in package-lock.json.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');process.chdir(root);
execFileSync('python',['tools/patch.py'],{stdio:'inherit'});
fs.copyFileSync('tools/phone.js','source/phone.js');
const wasm=fs.readFileSync('native/core.wasm');
const code=require('esbuild').buildSync({entryPoints:['source/main.js'],write:false,bundle:true,format:'iife',target:'chrome110',loader:{'.glb':'binary'},define:{NATIVE_ENGINE:JSON.stringify(wasm.toString('base64')),FOUNDRY_PACK:JSON.stringify(zlib.gzipSync(fs.readFileSync('source/foundry.bin'),{level:9}).toString('base64'))},minify:true,legalComments:'inline',charset:'utf8'}).outputFiles[0].text;
const style=fs.readFileSync('source/title.css','utf8').replace('TITLE_ART','data:image/webp;base64,'+fs.readFileSync('source/title.webp').toString('base64'));
const html=fs.readFileSync('source/game.html','utf8').replace('<!--THREE-LICENSE-->',()=> '<!--\nThree.js r180\n'+fs.readFileSync('node_modules/three/LICENSE','utf8')+'\n-->').replace('/*TITLE_STYLE*/',()=>style).replace('/*PHONE_STYLE*/',()=>fs.readFileSync('tools/phone.css','utf8')).replace('<!--GAME-->',()=>'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>');
fs.writeFileSync('MetalSug4D.html',html);console.log('Built MetalSug4D.html',Buffer.byteLength(html),'bytes');
