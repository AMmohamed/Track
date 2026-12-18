package io.github.ammohamed.track;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Rappels programmés par le site (pauses, échéances des papiers).
 * Chaque groupe ("temps", "docs") est remplacé en entier à chaque envoi.
 * Les rappels sont gardés pour être reprogrammés après un redémarrage.
 */
final class Alarmes {
    static final String CANAL = "rappels";
    static final String[] GROUPES = {"temps", "docs"};
    static final int MAX_PAR_GROUPE = 60;
    static final int MAX_TITRE = 60;
    static final int MAX_TEXTE = 180;

    private Alarmes() {}

    static int indexGroupe(String g) {
        for (int i = 0; i < GROUPES.length; i++) if (GROUPES[i].equals(g)) return i;
        return -1;
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("alarmes", Context.MODE_PRIVATE);
    }

    /** Refuse les textes qui pourraient servir à du hameçonnage (liens) et coupe les textes trop longs. */
    static String nettoyer(String s, int max) {
        if (s == null) return "";
        String t = s.replaceAll("[\\p{Cntrl}]", " ").trim();
        String bas = t.toLowerCase();
        if (bas.contains("://") || bas.contains("www.") || bas.contains("http")) return "";
        return t.length() > max ? t.substring(0, max) : t;
    }

    /** Remplace tous les rappels d'un groupe. */
    static void remplacer(Context c, String groupe, JSONArray liste) {
        int g = indexGroupe(groupe);
        if (g < 0) return;
        annulerGroupe(c, g);
        JSONArray propre = new JSONArray();
        long now = System.currentTimeMillis();
        for (int i = 0; i < liste.length() && propre.length() < MAX_PAR_GROUPE; i++) {
            JSONObject o = liste.optJSONObject(i);
            if (o == null) continue;
            long a = o.optLong("a", 0);
            String t = nettoyer(o.optString("t"), MAX_TITRE);
            String x = nettoyer(o.optString("x"), MAX_TEXTE);
            if (a <= now || a > now + 400L * 24 * 3600 * 1000 || t.isEmpty()) continue;
            try {
                propre.put(new JSONObject().put("a", a).put("t", t).put("x", x));
            } catch (Exception ignore) { }
        }
        prefs(c).edit().putString(groupe, propre.toString()).apply();
        programmerGroupe(c, g, propre);
    }

    /** Reprogramme tout (après redémarrage ou mise à jour). */
    static void toutReprogrammer(Context c) {
        for (int g = 0; g < GROUPES.length; g++) {
            try {
                programmerGroupe(c, g, new JSONArray(prefs(c).getString(GROUPES[g], "[]")));
            } catch (Exception ignore) { }
        }
    }

    private static PendingIntent pi(Context c, int code, String titre, String texte) {
        Intent i = new Intent(c, AlarmReceiver.class);
        i.putExtra("titre", titre);
        i.putExtra("texte", texte);
        i.putExtra("id", code);
        return PendingIntent.getBroadcast(c, code, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void annulerGroupe(Context c, int g) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        for (int i = 0; i < MAX_PAR_GROUPE; i++) am.cancel(pi(c, 1000 * (g + 1) + i, "", ""));
    }

    private static void programmerGroupe(Context c, int g, JSONArray liste) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        long now = System.currentTimeMillis();
        for (int i = 0; i < liste.length(); i++) {
            JSONObject o = liste.optJSONObject(i);
            if (o == null || o.optLong("a") <= now) continue;
            PendingIntent p = pi(c, 1000 * (g + 1) + i, o.optString("t"), o.optString("x"));
            long a = o.optLong("a");
            boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, a, p);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, a, p);
        }
    }

    static void creerCanal(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel ch = new NotificationChannel(CANAL,
                c.getString(R.string.canalRappels), NotificationManager.IMPORTANCE_HIGH);
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[]{0, 300, 150, 300});
        c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }
}
