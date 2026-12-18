package io.github.ammohamed.track;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/** Affiche le rappel à l'heure prévue ; un appui ouvre l'appli. */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String titre = i.getStringExtra("titre");
        if (titre == null || titre.isEmpty()) return;
        Alarmes.creerCanal(c);
        Intent ouvrir = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        PendingIntent pi = ouvrir == null ? null : PendingIntent.getActivity(c, 0, ouvrir,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder nb = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(c, Alarmes.CANAL)
                : new Notification.Builder(c).setPriority(Notification.PRIORITY_HIGH)
                    .setVibrate(new long[]{0, 300, 150, 300});
        String texte = i.getStringExtra("texte");
        nb.setSmallIcon(R.drawable.ic_notif)
          .setColor(c.getColor(R.color.accent))
          .setContentTitle(titre)
          .setContentText(texte)
          .setStyle(new Notification.BigTextStyle().bigText(texte))
          .setCategory(Notification.CATEGORY_REMINDER)
          .setAutoCancel(true);
        if (pi != null) nb.setContentIntent(pi);
        try {
            c.getSystemService(NotificationManager.class).notify(i.getIntExtra("id", 1), nb.build());
        } catch (SecurityException ignore) { /* notifications refusées */ }
    }
}
