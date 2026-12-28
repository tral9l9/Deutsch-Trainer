import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
export const isAndroid=()=>Capacitor.getPlatform()==='android'&&Capacitor.isNativePlatform();
type Status='available'|'downloadable'|'downloading'|'unavailable';
export const nano=registerPlugin<{
 addListener(event:"shared",listener:()=>void):Promise<PluginListenerHandle>;
 status():Promise<{status:Status}>;
 download():Promise<{status:Status}>;
 generate(options:{prompt:string;image?:string}):Promise<{text:string}>;
 consumeShared():Promise<{text?:string;image?:string}>;
 saveBackup(options:{json:string}):Promise<void>;
}>('Nano');
