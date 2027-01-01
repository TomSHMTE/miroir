package io.github.tomshmte.miroir;

import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.view.View;
import android.view.Window;
import androidx.core.graphics.ColorUtils;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Accorde les barres d'état et de navigation à l'écran affiché : icônes claires ou foncées, et,
 * sur les téléphones où le jeu s'arrête à ces barres, la couleur de la fenêtre derrière lui.
 * Remplace SystemBars.setStyle, qui remet à chaque appel le fond du thème de l'appli.
 */
@CapacitorPlugin(name = "Fond")
public class Fond extends Plugin {

    private int haut = Color.parseColor("#C3E0F8");
    private int bas = haut;

    @PluginMethod
    public void peindre(PluginCall call) {
        try {
            haut = Color.parseColor(call.getString("haut"));
            bas = Color.parseColor(call.getString("bas"));
        } catch (RuntimeException e) {
            call.reject("Couleur illisible");
            return;
        }
        getActivity().runOnUiThread(() -> {
            appliquer();
            call.resolve();
        });
    }

    // Après un passage en mode sombre, par exemple, Capacitor remet ses propres réglages.
    @Override
    protected void handleOnConfigurationChanged(Configuration config) {
        super.handleOnConfigurationChanged(config);
        View cadre = getActivity().getWindow().getDecorView();
        cadre.post(() -> cadre.post(this::appliquer));
    }

    private void appliquer() {
        Window fenetre = getActivity().getWindow();
        View cadre = fenetre.getDecorView();
        WindowInsetsControllerCompat barres = WindowCompat.getInsetsController(fenetre, cadre);
        barres.setAppearanceLightStatusBars(ColorUtils.calculateLuminance(haut) > 0.3);
        barres.setAppearanceLightNavigationBars(ColorUtils.calculateLuminance(bas) > 0.3);
        // Moitié haute d'une couleur, moitié basse de l'autre (un simple dégradé avant Android 10).
        GradientDrawable fond = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] { haut, bas });
        if (Build.VERSION.SDK_INT >= 29) fond.setColors(new int[] { haut, haut, bas, bas }, new float[] { 0f, 0.5f, 0.5f, 1f });
        // Changer le fond remet à zéro les marges de la fenêtre, qui gardent le jeu hors des barres : on les rétablit.
        int g = cadre.getPaddingLeft(), h = cadre.getPaddingTop(), d = cadre.getPaddingRight(), b = cadre.getPaddingBottom();
        fenetre.setBackgroundDrawable(fond);
        cadre.setPadding(g, h, d, b);
    }
}
