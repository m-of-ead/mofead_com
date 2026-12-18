// Deterministic generated edition. Edit docs/index.html, never the generated page.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const src=readFileSync(new URL('../docs/index.html',import.meta.url),'utf8');
const out=(src=>src.replace('<html lang="en" data-theme="light">','<html lang="en" data-theme="light" data-edition="networking">').replace('<link rel="manifest" href="./manifest.webmanifest">','<link rel="manifest" href="../manifest-networking.webmanifest">').replace('<link rel="canonical" href="https://mofead.com/">','<link rel="canonical" href="https://mofead.com/networking/"><meta name="robots" content="noindex,nofollow">').replace('<section class="home" id="home-view">','<section class="home" id="home-view" hidden>').replace('<section class="about" id="about-view" hidden','<section class="about" id="about-view"').replaceAll('="./assets/','="../assets/').replaceAll('src="./explore/','src="../explore/').replaceAll('="./icons/','="../icons/').replaceAll('url("./assets/','url("../assets/').replaceAll("'./thoughtfield.html'","'../thoughtfield.html'").replace("register('./sw.js')","register('../sw.js')").replace(/href="\.\/((?:explore|ai|design|search|series|knowledge)\/)/g,'href="../$1').replace('id="home-social"','id="home-social" hidden').replace('id="living-home"','id="living-home" hidden'))(src);
const target=new URL('../docs/networking/index.html',import.meta.url);
if(process.argv.includes('--check')) {
 if(readFileSync(target,'utf8')!==out) throw Error('Networking edition is stale: run node tools/build-networking.mjs');
 console.log('PASS shared-source Networking edition');
} else {
 mkdirSync(new URL('../docs/networking/',import.meta.url),{recursive:true});
 writeFileSync(target,out);
}
