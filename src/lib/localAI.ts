type BrowserModel={availability:(o:unknown)=>Promise<string>;create:(o:unknown)=>Promise<{prompt:(x:unknown)=>Promise<string>;destroy:()=>void}>};
function browserModel(){return (globalThis as unknown as {LanguageModel?:BrowserModel}).LanguageModel}
export async function browserDraft(prompt:string,image?:string){
 const model=browserModel();if(!model)throw Error('Встроенный ИИ недоступен в этом браузере');
 const options={expectedInputs:[{type:'text'},...(image?[{type:'image'}]:[])],expectedOutputs:[{type:'text'}]};
 const availability=await model.availability(options);
 if(availability==='unavailable')throw Error('Локальная модель не поддерживается устройством');
 const session=await model.create(options);
 try{if(!image)return await session.prompt(prompt);
 const bitmap=await createImageBitmap(await(await fetch(image)).blob());
 try{return await session.prompt([{role:'user',content:[{type:'text',value:prompt},{type:'image',value:bitmap}]}])}finally{bitmap.close()}
 }finally{session.destroy()}
}
