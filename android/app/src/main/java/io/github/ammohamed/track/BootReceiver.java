package io.github.ammohamed.track;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Les alarmes Android sont effacées au redémarrage : on les remet. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)
                || "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED".equals(a)) {
            Alarmes.toutReprogrammer(c);
        }
    }
}
