package com.tadashi.lifeos;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

/**
 * Opportunistic WorkManager sync probe for TADASHI Android (G1.3/G1.4).
 * Respects Android OS network constraints & battery policies; records reachability
 * check timestamp so foreground sync reconciles cleanly on resume.
 */
public class TadashiSyncWorker extends Worker {
    public TadashiSyncWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        SharedPreferences prefs = getApplicationContext()
                .getSharedPreferences("tadashi_sync_worker_meta", Context.MODE_PRIVATE);
        prefs.edit()
                .putLong("last_worker_wakeup_ms", System.currentTimeMillis())
                .apply();
        return Result.success();
    }
}
