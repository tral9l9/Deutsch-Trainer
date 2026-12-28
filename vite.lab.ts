import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';
const base='/Deutsch-Trainer/speech-lab/';
export default defineConfig({base,plugins:[VitePWA({
 registerType:'autoUpdate',scope:base,
 manifest:{name:'Speech Lab · Deutsch Trainer',short_name:'Speech Lab',scope:base,start_url:base,display:'standalone',theme_color:'#101411',background_color:'#101411',icons:[{src:'icon.svg',sizes:'any',type:'image/svg+xml'}]},
 workbox:{cacheId:'speech-lab',globPatterns:['**/*.{js,css,html,svg,txt}']}
})]});
