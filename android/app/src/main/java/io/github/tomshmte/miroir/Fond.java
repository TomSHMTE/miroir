package io.github.tomshmte.miroir;

import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.view.View;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Peint la fenêtre derrière le jeu. Sur certains téléphones, le jeu s'arrête aux barres
 * d'état et de navigation : on voit alors ce fond, qui doit prolonger l'écran affiché.
 */
@CapacitorPlugin(name = "Fond")
public class Fond extends Plugin {

    @PluginMethod
    public void peindre(PluginCall call) {
        final int haut, bas;
        try {
            haut = Color.parseColor(call.getString("haut"));
            bas = Color.parseColor(call.getString("bas"));
        } catch (RuntimeException e) {
            call.reject("Couleur illisible");
            return;
        }
        getActivity().runOnUiThread(() -> {
            GradientDrawable fond = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] { haut, bas });
            // Moitié haute d'une couleur, moitié basse de l'autre (un simple dégradé avant Android 10).
            if (Build.VERSION.SDK_INT >= 29) fond.setColors(new int[] { haut, haut, bas, bas }, new float[] { 0f, 0.5f, 0.5f, 1f });
            // Changer le fond remet à zéro les marges de la fenêtre, qui gardent le jeu hors des barres : on les rétablit.
            View cadre = getActivity().getWindow().getDecorView();
            int g = cadre.getPaddingLeft(), h = cadre.getPaddingTop(), d = cadre.getPaddingRight(), b = cadre.getPaddingBottom();
            getActivity().getWindow().setBackgroundDrawable(fond);
            cadre.setPadding(g, h, d, b);
            call.resolve();
        });
    }
}
