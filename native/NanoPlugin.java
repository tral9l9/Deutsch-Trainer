package de.tral9l9.deutschtrainer;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.ActivityCallback;
import com.google.mlkit.genai.common.FeatureStatus;
import com.google.mlkit.genai.common.DownloadCallback;
import com.google.mlkit.genai.prompt.*;
import com.google.mlkit.genai.prompt.java.GenerativeModelFutures;
import java.io.OutputStream;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import android.net.Uri;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

@CapacitorPlugin(name="Nano")
public class NanoPlugin extends Plugin {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private GenerativeModelFutures model;
    private GenerativeModelFutures model() {
        if(model==null) model=GenerativeModelFutures.from(Generation.INSTANCE.getClient());
        return model;
    }
    private String statusName(int status) {
        switch(status) {
            case FeatureStatus.AVAILABLE: return "available";
            case FeatureStatus.DOWNLOADABLE: return "downloadable";
            case FeatureStatus.DOWNLOADING: return "downloading";
            default: return "unavailable";
        }
    }
    @PluginMethod public void status(PluginCall call) {
        worker.execute(()->{
            try {
                JSObject result=new JSObject();
                result.put("status",statusName(model().checkStatus().get(30,TimeUnit.SECONDS)));
                call.resolve(result);
            } catch(Exception e) {call.reject("Не удалось проверить Gemini Nano на устройстве");}
        });
    }
    @PluginMethod public void download(PluginCall call) {
        worker.execute(()->{
            try {
                if(model().checkStatus().get(30,TimeUnit.SECONDS)==FeatureStatus.DOWNLOADABLE)
                    model().download(new DownloadCallback(){}).get(30,TimeUnit.MINUTES);
                JSObject result=new JSObject();
                result.put("status",statusName(model().checkStatus().get(30,TimeUnit.SECONDS)));
                call.resolve(result);
            } catch(Exception e) {call.reject("Загрузка модели не завершена. Проверьте AICore, Wi-Fi и свободное место");}
        });
    }
    @PluginMethod public void generate(PluginCall call) {
        worker.execute(()->{
            Bitmap bitmap=null;
            try {
                String prompt=call.getString("prompt","");
                if(prompt.trim().isEmpty()||prompt.length()>12000) {call.reject("Некорректный запрос");return;}
                if(model().checkStatus().get(30,TimeUnit.SECONDS)!=FeatureStatus.AVAILABLE) {
                    call.reject("Gemini Nano не готов. Проверьте доступность и загрузите модель.");return;
                }
                String image=call.getString("image","");
                GenerateContentRequest.Builder builder;
                if(image.isEmpty()) builder=new GenerateContentRequest.Builder(new TextPart(prompt));
                else {
                    if(!image.startsWith("data:image/jpeg;base64,")||image.length()>5000000) {call.reject("Некорректное фото");return;}
                    byte[] data=Base64.decode(image.substring(image.indexOf(',')+1),Base64.DEFAULT);
                    bitmap=BitmapFactory.decodeByteArray(data,0,data.length);
                    if(bitmap==null) {call.reject("Не удалось открыть фото");return;}
                    builder=new GenerateContentRequest.Builder(new Content.Builder().addPart(new ImagePart(bitmap)).addPart(new TextPart(prompt)).build());
                }
                builder.setTemperature(.2f);
                GenerateContentResponse response=model().generateContent(builder.build()).get(120,TimeUnit.SECONDS);
                JSObject result=new JSObject();
                result.put("text",response.getCandidates().get(0).getText());
                call.resolve(result);
            } catch(Exception e) {call.reject("Gemini Nano не смог обработать запрос. Проверьте поддержку языка и изображения.");}
            finally {if(bitmap!=null) bitmap.recycle();}
        });
    }
    @Override protected void handleOnNewIntent(Intent intent){if(intent!=null&&Intent.ACTION_SEND.equals(intent.getAction()))notifyListeners("shared",new JSObject(),true);}
    @PluginMethod public void consumeShared(PluginCall call) {
        Intent intent=getActivity().getIntent();
        if(intent==null||!Intent.ACTION_SEND.equals(intent.getAction())){call.resolve(new JSObject());return;}
        getActivity().setIntent(new Intent(getActivity(),MainActivity.class));
        worker.execute(()->{
            Bitmap bitmap=null;
            try {
                JSObject result=new JSObject();
                String text=intent.getStringExtra(Intent.EXTRA_TEXT);
                if(text!=null)result.put("text",text.substring(0,Math.min(text.length(),8000)));
                Uri uri=intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if(uri!=null&&"content".equals(uri.getScheme())&&intent.getType()!=null&&intent.getType().startsWith("image/")){
                    BitmapFactory.Options opts=new BitmapFactory.Options();
                    opts.inJustDecodeBounds=true;
                    try(InputStream in=getContext().getContentResolver().openInputStream(uri)){BitmapFactory.decodeStream(in,null,opts);}
                    if(opts.outWidth<=0||opts.outHeight<=0)throw new IllegalArgumentException();
                    opts.inSampleSize=1;
                    while(Math.max(opts.outWidth,opts.outHeight)/opts.inSampleSize>1200)opts.inSampleSize*=2;
                    opts.inJustDecodeBounds=false;
                    try(InputStream in=getContext().getContentResolver().openInputStream(uri)){bitmap=BitmapFactory.decodeStream(in,null,opts);}
                    if(bitmap==null)throw new IllegalArgumentException();
                    ByteArrayOutputStream out=new ByteArrayOutputStream();
                    bitmap.compress(Bitmap.CompressFormat.JPEG,78,out);
                    result.put("image","data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP));
                }
                call.resolve(result);
            }catch(Exception e){call.reject("Не удалось прочитать отправленный материал");}
            finally{if(bitmap!=null)bitmap.recycle();}
        });
    }
    @PluginMethod public void saveBackup(PluginCall call) {
        Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE,"fluency-backup.json");
        startActivityForResult(call,intent,"backupResult");
    }
    @ActivityCallback private void backupResult(PluginCall call, ActivityResult result) {
        if(call==null)return;
        if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null||result.getData().getData()==null){call.reject("Сохранение отменено");return;}
        try(OutputStream output=getContext().getContentResolver().openOutputStream(result.getData().getData(),"wt")){
            if(output==null)throw new IllegalStateException();
            output.write(call.getString("json","").getBytes(StandardCharsets.UTF_8));
            call.resolve();
        }catch(Exception e){call.reject("Не удалось сохранить резервную копию");}
    }
    @Override protected void handleOnDestroy(){worker.shutdownNow();super.handleOnDestroy();}
}
