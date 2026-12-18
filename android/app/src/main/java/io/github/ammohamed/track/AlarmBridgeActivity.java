package io.github.ammohamed.track;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;

/**
 * Reçoit trackalarm://set?d=... ({"temps":[...],"docs":[...]} en base64url) envoyé par le site quand le chauffeur
 * appuie sur un bouton, programme les rappels puis se ferme aussitôt.
 */
public class AlarmBridgeActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        try {
            Uri u = getIntent().getData();
            if (u != null) {
                String d = u.getQueryParameter("d");
                if (d != null && d.length() < 60000) {
                    byte[] brut = Base64.decode(d, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
                    JSONObject groupes = new JSONObject(new String(brut, StandardCharsets.UTF_8));
                    for (String g : Alarmes.GROUPES) {
                        JSONArray liste = groupes.optJSONArray(g);
                        if (liste != null) Alarmes.remplacer(this, g, liste);
                    }
                }
            }
        } catch (Exception ignore) { }

        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        } else {
            fermer();
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        fermer();
    }

    private void fermer() {
        finish();
        overridePendingTransition(0, 0);
    }
}
