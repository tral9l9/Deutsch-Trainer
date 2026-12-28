import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';
export default defineConfig(({mode})=>({base:mode==='android'?'./':'/Deutsch-Trainer/',plugins:mode==='android'?[]:[VitePWA({registerType:'autoUpdate',manifest:{name:'Deutsch Fluency',short_name:'Fluency',display:'standalone',theme_color:'#101411',background_color:'#101411',icons:[{src:'icon.svg',sizes:'any',type:'image/svg+xml'}]},workbox:{navigateFallbackDenylist:[/^\/Deutsch-Trainer\/praxis07\.html(?:\?|$)/,/^\/Deutsch-Trainer\/speech-lab(?:\/|$)/],globPatterns:['**/*.{js,css,html,svg,json}']}})]}));
