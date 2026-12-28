package de.tral9l9.deutschtrainer;
import android.os.Bundle;
import android.content.Intent;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
    @Override protected void onNewIntent(Intent intent){setIntent(intent);super.onNewIntent(intent);}
    @Override public void onCreate(Bundle savedInstanceState){
        registerPlugin(NanoPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
