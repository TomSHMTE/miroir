package io.github.tomshmte.miroir;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(Fond.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Les textes du jeu sont déjà grands et calés sur les cases : le réglage
        // « taille de police » du téléphone les ferait déborder.
        getBridge().getWebView().getSettings().setTextZoom(100);
    }
}
