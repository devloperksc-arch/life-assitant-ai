package com.tadashi.lifeos;

import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import net.zetetic.database.sqlcipher.SQLiteDatabase;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.TimeUnit;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Genuine SQLCipher AES-256 encrypted local SQLite replica for TADASHI Android (G1.3).
 * Passphrase is generated via SecureRandom, wrapped with AndroidKeyStore AES-256-GCM,
 * and never stored in plaintext or exposed to JavaScript.
 */
@CapacitorPlugin(name = "TadashiEncryptedDb")
public class TadashiEncryptedDbPlugin extends Plugin {
    private static final String KEYSTORE_PROVIDER = "AndroidKeyStore";
    private static final String KEY_ALIAS = "tadashi_sqlcipher_wrap_v1";
    private static final String PREFS_NAME = "tadashi_secure_vault_v1";
    private static final String DB_KEY_PREF = "tadashi_sqlcipher_key_v1";
    private static final String DB_FILENAME = "tadashi_replica_enc.db";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int GCM_IV_LENGTH = 12;

    private static boolean sqlcipherLoaded = false;
    private SQLiteDatabase dbInstance = null;

    private synchronized void ensureSqlCipherLoaded() {
        if (!sqlcipherLoaded) {
            System.loadLibrary("sqlcipher");
            sqlcipherLoaded = true;
        }
    }

    private SecretKey getOrCreateWrapKey() throws Exception {
        KeyStore ks = KeyStore.getInstance(KEYSTORE_PROVIDER);
        ks.load(null);
        if (ks.containsAlias(KEY_ALIAS)) {
            KeyStore.Entry entry = ks.getEntry(KEY_ALIAS, null);
            if (entry instanceof KeyStore.SecretKeyEntry) {
                return ((KeyStore.SecretKeyEntry) entry).getSecretKey();
            }
        }
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE_PROVIDER);
        kg.init(new KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build());
        return kg.generateKey();
    }

    private byte[] getOrCreateDbPassphrase() throws Exception {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String wrapped = prefs.getString(DB_KEY_PREF, null);
        if (wrapped != null && !wrapped.isEmpty()) {
            byte[] combined = Base64.decode(wrapped, Base64.NO_WRAP);
            byte[] iv = new byte[GCM_IV_LENGTH];
            byte[] ct = new byte[combined.length - GCM_IV_LENGTH];
            System.arraycopy(combined, 0, iv, 0, GCM_IV_LENGTH);
            System.arraycopy(combined, GCM_IV_LENGTH, ct, 0, ct.length);
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateWrapKey(), new GCMParameterSpec(128, iv));
            return cipher.doFinal(ct);
        }

        byte[] rawKey = new byte[32];
        new SecureRandom().nextBytes(rawKey);
        String hexPass = Base64.encodeToString(rawKey, Base64.NO_WRAP);
        byte[] passBytes = hexPass.getBytes(StandardCharsets.UTF_8);

        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateWrapKey());
        byte[] iv = cipher.getIV();
        byte[] ct = cipher.doFinal(passBytes);
        byte[] combined = new byte[iv.length + ct.length];
        System.arraycopy(iv, 0, combined, 0, iv.length);
        System.arraycopy(ct, 0, combined, iv.length, ct.length);
        prefs.edit().putString(DB_KEY_PREF, Base64.encodeToString(combined, Base64.NO_WRAP)).apply();
        return passBytes;
    }

    private synchronized SQLiteDatabase getDb() throws Exception {
        if (dbInstance != null && dbInstance.isOpen()) {
            return dbInstance;
        }
        ensureSqlCipherLoaded();
        File dbFile = getContext().getDatabasePath(DB_FILENAME);
        if (dbFile.getParentFile() != null) {
            dbFile.getParentFile().mkdirs();
        }
        byte[] passphrase = getOrCreateDbPassphrase();
        dbInstance = SQLiteDatabase.openOrCreateDatabase(dbFile, passphrase, null, null, null);
        createSchema(dbInstance);
        return dbInstance;
    }

    private void createSchema(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE IF NOT EXISTS device_identity (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, device_name TEXT, platform TEXT, created_at TEXT NOT NULL)");
        db.execSQL("CREATE TABLE IF NOT EXISTS sync_state (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)");
        db.execSQL("CREATE TABLE IF NOT EXISTS records (entity_id TEXT NOT NULL, domain TEXT NOT NULL, user_id TEXT NOT NULL, content_json TEXT, canonical_version INTEGER NOT NULL DEFAULT 0, server_seq INTEGER NOT NULL DEFAULT 0, origin_device_id TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT, privacy_class TEXT NOT NULL DEFAULT 'standard', dirty INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (domain, entity_id))");
        db.execSQL("CREATE TABLE IF NOT EXISTS outbox (op_id TEXT PRIMARY KEY, device_id TEXT NOT NULL, user_id TEXT NOT NULL, entity_id TEXT NOT NULL, domain TEXT NOT NULL, operation TEXT NOT NULL, base_version INTEGER NOT NULL, payload_json TEXT NOT NULL, privacy_class TEXT NOT NULL DEFAULT 'standard', created_at TEXT NOT NULL, retry_count INTEGER NOT NULL DEFAULT 0, last_error TEXT, status TEXT NOT NULL DEFAULT 'pending')");
        db.execSQL("CREATE TABLE IF NOT EXISTS conflicts (conflict_id TEXT PRIMARY KEY, op_id TEXT, entity_id TEXT NOT NULL, domain TEXT NOT NULL, server_version INTEGER NOT NULL, client_base_version INTEGER NOT NULL, server_payload_json TEXT, client_payload_json TEXT, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL)");
        db.execSQL("CREATE TABLE IF NOT EXISTS applied_server_changes (server_seq INTEGER PRIMARY KEY, entity_id TEXT NOT NULL, domain TEXT NOT NULL, applied_at TEXT NOT NULL)");
        db.execSQL("CREATE TABLE IF NOT EXISTS conversation_cache (id TEXT PRIMARY KEY, role TEXT NOT NULL, content_json TEXT NOT NULL, created_at TEXT NOT NULL)");
        db.execSQL("CREATE TABLE IF NOT EXISTS sync_runs (id TEXT PRIMARY KEY, trigger_type TEXT NOT NULL, state TEXT NOT NULL, pushed_count INTEGER DEFAULT 0, pulled_count INTEGER DEFAULT 0, error TEXT, started_at TEXT NOT NULL, finished_at TEXT)");
        db.execSQL("CREATE TABLE IF NOT EXISTS local_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox(status, created_at)");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_records_domain ON records(domain, deleted_at)");
    }

    private String readStateVal(SQLiteDatabase db, String key, String fallback) {
        try (Cursor c = db.rawQuery("SELECT value FROM sync_state WHERE key = ?", new String[]{key})) {
            if (c.moveToFirst()) return c.getString(0);
        }
        return fallback;
    }

    private void writeStateVal(SQLiteDatabase db, String key, String value, String now) {
        ContentValues cv = new ContentValues();
        cv.put("key", key);
        cv.put("value", value == null ? "" : value);
        cv.put("updated_at", now);
        db.insertWithOnConflict("sync_state", null, cv, SQLiteDatabase.CONFLICT_REPLACE);
    }

    @PluginMethod
    public void initReplica(PluginCall call) {
        try {
            SQLiteDatabase db = getDb();
            File dbFile = getContext().getDatabasePath(DB_FILENAME);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("encrypted", true);
            ret.put("cipher", "SQLCipher-AES256");
            ret.put("dbName", DB_FILENAME);
            ret.put("sizeBytes", dbFile.exists() ? dbFile.length() : 0);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("SQLCipher init failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void getSyncState(PluginCall call) {
        try {
            SQLiteDatabase db = getDb();
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("state", readStateVal(db, "state", "unpaired"));
            ret.put("masterEpoch", readStateVal(db, "masterEpoch", ""));
            ret.put("lastAppliedCursor", Long.parseLong(readStateVal(db, "lastAppliedCursor", "0")));
            ret.put("lastAckedPush", readStateVal(db, "lastAckedPush", ""));
            ret.put("lastSyncAt", readStateVal(db, "lastSyncAt", ""));
            ret.put("pcEndpoint", readStateVal(db, "pcEndpoint", ""));
            ret.put("serverFingerprint", readStateVal(db, "serverFingerprint", ""));
            ret.put("deviceId", readStateVal(db, "deviceId", ""));
            ret.put("userId", readStateVal(db, "userId", "user_krishna"));
            ret.put("wifiOnly", "true".equals(readStateVal(db, "wifiOnly", "false")));
            ret.put("autoSync", !"false".equals(readStateVal(db, "autoSync", "true")));
            try (Cursor c = db.rawQuery("SELECT COUNT(*) FROM outbox WHERE status = 'pending'", null)) {
                ret.put("pendingOutboxCount", c.moveToFirst() ? c.getInt(0) : 0);
            }
            try (Cursor c = db.rawQuery("SELECT COUNT(*) FROM conflicts WHERE status = 'open'", null)) {
                ret.put("openConflictsCount", c.moveToFirst() ? c.getInt(0) : 0);
            }
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("getSyncState failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void setSyncState(PluginCall call) {
        try {
            SQLiteDatabase db = getDb();
            String now = String.valueOf(System.currentTimeMillis());
            db.beginTransaction();
            try {
                String[] strKeys = {"state", "masterEpoch", "lastAckedPush", "lastSyncAt", "pcEndpoint", "serverFingerprint", "deviceId", "userId"};
                for (String k : strKeys) {
                    if (call.hasOption(k)) {
                        writeStateVal(db, k, call.getString(k, ""), now);
                    }
                }
                if (call.hasOption("lastAppliedCursor")) {
                    writeStateVal(db, "lastAppliedCursor", String.valueOf(call.getInt("lastAppliedCursor", 0)), now);
                }
                if (call.hasOption("wifiOnly")) {
                    writeStateVal(db, "wifiOnly", call.getBoolean("wifiOnly", false) ? "true" : "false", now);
                }
                if (call.hasOption("autoSync")) {
                    writeStateVal(db, "autoSync", call.getBoolean("autoSync", true) ? "true" : "false", now);
                }
                db.setTransactionSuccessful();
            } finally {
                db.endTransaction();
            }
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception e) {
            call.reject("setSyncState failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void upsertLocalMutation(PluginCall call) {
        try {
            SQLiteDatabase db = getDb();
            String entityId = call.getString("entityId");
            String domain = call.getString("domain");
            String operation = call.getString("operation", "create");
            String opId = call.getString("opId");
            String deviceId = call.getString("deviceId", "dev_android_local");
            String userId = call.getString("userId", "user_krishna");
            String privacyClass = call.getString("privacyClass", "standard");
            String createdAt = call.getString("createdAt", "");
            JSObject contentObj = call.getObject("content", new JSObject());
            String contentJson = contentObj != null ? contentObj.toString() : "{}";

            if (entityId == null || domain == null || opId == null) {
                call.reject("entityId, domain, and opId are required");
                return;
            }

            db.beginTransaction();
            try {
                int baseVersion = 0;
                String existingCreated = createdAt;
                try (Cursor c = db.rawQuery("SELECT canonical_version, created_at FROM records WHERE domain = ? AND entity_id = ?", new String[]{domain, entityId})) {
                    if (c.moveToFirst()) {
                        baseVersion = c.getInt(0);
                        existingCreated = c.getString(1);
                    }
                }
                if (call.hasOption("baseVersion")) {
                    baseVersion = call.getInt("baseVersion", baseVersion);
                }

                ContentValues rcv = new ContentValues();
                rcv.put("entity_id", entityId);
                rcv.put("domain", domain);
                rcv.put("user_id", userId);
                rcv.put("content_json", "delete".equals(operation) ? null : contentJson);
                rcv.put("canonical_version", baseVersion);
                rcv.put("origin_device_id", deviceId);
                rcv.put("created_at", existingCreated);
                rcv.put("updated_at", createdAt);
                if ("delete".equals(operation)) rcv.put("deleted_at", createdAt);
                else rcv.putNull("deleted_at");
                rcv.put("privacy_class", privacyClass);
                rcv.put("dirty", 1);
                db.insertWithOnConflict("records", null, rcv, SQLiteDatabase.CONFLICT_REPLACE);

                if (!"local_only".equals(privacyClass)) {
                    ContentValues ocv = new ContentValues();
                    ocv.put("op_id", opId);
                    ocv.put("device_id", deviceId);
                    ocv.put("user_id", userId);
                    ocv.put("entity_id", entityId);
                    ocv.put("domain", domain);
                    ocv.put("operation", operation);
                    ocv.put("base_version", baseVersion);
                    ocv.put("payload_json", contentJson);
                    ocv.put("privacy_class", privacyClass);
                    ocv.put("created_at", createdAt);
                    ocv.put("status", "pending");
                    db.insertWithOnConflict("outbox", null, ocv, SQLiteDatabase.CONFLICT_IGNORE);
                }

                db.setTransactionSuccessful();
                call.resolve(new JSObject().put("ok", true).put("opId", opId).put("baseVersion", baseVersion));
            } finally {
                db.endTransaction();
            }
        } catch (Exception e) {
            call.reject("upsertLocalMutation failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void getPendingOutbox(PluginCall call) {
        try {
            SQLiteDatabase db = getDb();
            int limit = Math.min(Math.max(call.getInt("limit", 100), 1), 100);
            JSArray arr = new JSArray();
            try (Cursor c = db.rawQuery(
                    "SELECT op_id, device_id, user_id, entity_id, domain, operation, base_version, payload_json, privacy_class, created_at, retry_count FROM outbox WHERE status = 'pending' ORDER BY created_at ASC LIMIT ?",
                    new String[]{String.valueOf(limit)}
            )) {
                while (c.moveToNext()) {
                    JSObject item = new JSObject();
                    item.put("opId", c.getString(0));
                    item.put("deviceId", c.getString(1));
                    item.put("userId", c.getString(2));
                    item.put("entityId", c.getString(3));
                    item.put("domain", c.getString(4));
                    item.put("operation", c.getString(5));
                    item.put("baseVersion", c.getInt(6));
                    item.put("payload", new JSObject(c.getString(7)));
                    item.put("privacyClass", c.getString(8));
                    item.put("createdAt", c.getString(9));
                    item.put("retryCount", c.getInt(10));
                    arr.put(item);
                }
            }
            call.resolve(new JSObject().put("ok", true).put("operations", arr));
        } catch (Exception e) {
            call.reject("getPendingOutbox failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void acknowledgeOutbox(PluginCall call) {
        try {
            SQLiteDatabase db = getDb();
            JSArray results = call.getArray("results", new JSArray());
            JSArray conflicts = call.getArray("conflicts", new JSArray());
            String now = String.valueOf(System.currentTimeMillis());

            db.beginTransaction();
            try {
                for (int i = 0; i < results.length(); i++) {
                    JSONObject r = results.getJSONObject(i);
                    String opId = r.optString("opId");
                    String status = r.optString("status");
                    if ("applied".equals(status) || "duplicate".equals(status)) {
                        String domain = r.optString("domain");
                        String entityId = r.optString("entityId");
                        int canonicalVer = r.optInt("canonicalVersion", 1);
                        int serverSeq = r.optInt("serverSeq", 0);
                        db.delete("outbox", "op_id = ?", new String[]{opId});
                        ContentValues cv = new ContentValues();
                        cv.put("canonical_version", canonicalVer);
                        cv.put("server_seq", serverSeq);
                        cv.put("dirty", 0);
                        db.update("records", cv, "domain = ? AND entity_id = ?", new String[]{domain, entityId});
                    } else if ("conflict".equals(status)) {
                        db.delete("outbox", "op_id = ?", new String[]{opId});
                    }
                }

                for (int i = 0; i < conflicts.length(); i++) {
                    JSONObject cf = conflicts.getJSONObject(i);
                    ContentValues cv = new ContentValues();
                    cv.put("conflict_id", cf.optString("conflictId"));
                    cv.put("op_id", cf.optString("opId"));
                    cv.put("entity_id", cf.optString("entityId"));
                    cv.put("domain", cf.optString("domain"));
                    cv.put("server_version", cf.optInt("serverVersion", 1));
                    cv.put("client_base_version", cf.optInt("clientBaseVersion", 0));
                    cv.put("server_payload_json", cf.opt("serverPayload") != null ? cf.opt("serverPayload").toString() : "null");
                    cv.put("client_payload_json", cf.opt("clientPayload") != null ? cf.opt("clientPayload").toString() : "null");
                    cv.put("status", "open");
                    cv.put("created_at", now);
                    db.insertWithOnConflict("conflicts", null, cv, SQLiteDatabase.CONFLICT_REPLACE);
                }

                writeStateVal(db, "lastAckedPush", now, now);
                db.setTransactionSuccessful();
                call.resolve(new JSObject().put("ok", true));
            } finally {
                db.endTransaction();
            }
        } catch (Exception e) {
            call.reject("acknowledgeOutbox failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void applyPullBatch(PluginCall call) {
        try {
            SQLiteDatabase db = getDb();
            JSArray changes = call.getArray("changes", new JSArray());
            int nextCursor = call.getInt("nextCursor", 0);
            String masterEpoch = call.getString("masterEpoch", "");
            String now = String.valueOf(System.currentTimeMillis());

            db.beginTransaction();
            try {
                Set<String> pendingKeys = new HashSet<>();
                try (Cursor oc = db.rawQuery("SELECT domain, entity_id FROM outbox WHERE status = 'pending'", null)) {
                    while (oc.moveToNext()) {
                        pendingKeys.add(oc.getString(0) + "::" + oc.getString(1));
                    }
                }

                int appliedCount = 0;
                for (int i = 0; i < changes.length(); i++) {
                    JSONObject ch = changes.getJSONObject(i);
                    String domain = ch.optString("domain");
                    String entityId = ch.optString("entityId");
                    long seq = ch.optLong("serverSeq", 0);

                    if (pendingKeys.contains(domain + "::" + entityId)) {
                        // Protect local unacknowledged edits from silent overwrite
                        continue;
                    }

                    ContentValues cv = new ContentValues();
                    cv.put("entity_id", entityId);
                    cv.put("domain", domain);
                    cv.put("user_id", readStateVal(db, "userId", "user_krishna"));
                    JSONObject content = ch.optJSONObject("content");
                    cv.put("content_json", content != null ? content.toString() : null);
                    cv.put("canonical_version", ch.optInt("canonicalVersion", 1));
                    cv.put("server_seq", seq);
                    cv.put("origin_device_id", ch.optString("originDeviceId", "dev_pc_primary"));
                    cv.put("created_at", ch.optString("updatedAt", now));
                    cv.put("updated_at", ch.optString("updatedAt", now));
                    if (!ch.isNull("deletedAt") && ch.optString("deletedAt").length() > 0) {
                        cv.put("deleted_at", ch.optString("deletedAt"));
                    } else {
                        cv.putNull("deleted_at");
                    }
                    cv.put("privacy_class", ch.optString("privacyClass", "standard"));
                    cv.put("dirty", 0);
                    db.insertWithOnConflict("records", null, cv, SQLiteDatabase.CONFLICT_REPLACE);

                    ContentValues scv = new ContentValues();
                    scv.put("server_seq", seq);
                    scv.put("entity_id", entityId);
                    scv.put("domain", domain);
                    scv.put("applied_at", now);
                    db.insertWithOnConflict("applied_server_changes", null, scv, SQLiteDatabase.CONFLICT_REPLACE);
                    appliedCount++;
                }

                writeStateVal(db, "lastAppliedCursor", String.valueOf(nextCursor), now);
                if (!masterEpoch.isEmpty()) {
                    writeStateVal(db, "masterEpoch", masterEpoch, now);
                }
                db.setTransactionSuccessful();
                call.resolve(new JSObject().put("ok", true).put("appliedCount", appliedCount).put("nextCursor", nextCursor));
            } finally {
                db.endTransaction();
            }
        } catch (Exception e) {
            call.reject("applyPullBatch failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void listRecords(PluginCall call) {
        try {
            SQLiteDatabase db = getDb();
            String domain = call.getString("domain", null);
            boolean includeDeleted = call.getBoolean("includeDeleted", false);
            JSArray arr = new JSArray();
            String sql = "SELECT entity_id, domain, content_json, canonical_version, server_seq, updated_at, deleted_at, dirty FROM records WHERE 1=1"
                    + (domain != null ? " AND domain = ?" : "")
                    + (!includeDeleted ? " AND deleted_at IS NULL" : "")
                    + " ORDER BY updated_at DESC";
            String[] args = domain != null ? new String[]{domain} : null;
            try (Cursor c = db.rawQuery(sql, args)) {
                while (c.moveToNext()) {
                    JSObject row = new JSObject();
                    row.put("entityId", c.getString(0));
                    row.put("domain", c.getString(1));
                    String cj = c.getString(2);
                    row.put("content", cj != null ? new JSObject(cj) : null);
                    row.put("canonicalVersion", c.getInt(3));
                    row.put("serverSeq", c.getInt(4));
                    row.put("updatedAt", c.getString(5));
                    row.put("deletedAt", c.getString(6));
                    row.put("dirty", c.getInt(7) == 1);
                    arr.put(row);
                }
            }
            call.resolve(new JSObject().put("ok", true).put("records", arr));
        } catch (Exception e) {
            call.reject("listRecords failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void listConflicts(PluginCall call) {
        try {
            SQLiteDatabase db = getDb();
            JSArray arr = new JSArray();
            try (Cursor c = db.rawQuery("SELECT conflict_id, op_id, entity_id, domain, server_version, client_base_version, server_payload_json, client_payload_json, status, created_at FROM conflicts WHERE status = 'open'", null)) {
                while (c.moveToNext()) {
                    JSObject item = new JSObject();
                    item.put("conflictId", c.getString(0));
                    item.put("opId", c.getString(1));
                    item.put("entityId", c.getString(2));
                    item.put("domain", c.getString(3));
                    item.put("serverVersion", c.getInt(4));
                    item.put("clientBaseVersion", c.getInt(5));
                    item.put("serverPayload", new JSObject(c.getString(6)));
                    item.put("clientPayload", new JSObject(c.getString(7)));
                    item.put("status", c.getString(8));
                    item.put("createdAt", c.getString(9));
                    arr.put(item);
                }
            }
            call.resolve(new JSObject().put("ok", true).put("conflicts", arr));
        } catch (Exception e) {
            call.reject("listConflicts failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void markConflictResolved(PluginCall call) {
        try {
            SQLiteDatabase db = getDb();
            String conflictId = call.getString("conflictId");
            db.delete("conflicts", "conflict_id = ?", new String[]{conflictId});
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception e) {
            call.reject("markConflictResolved failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void wipeForRecovery(PluginCall call) {
        try {
            if (!call.getBoolean("confirmed", false)) {
                call.reject("Explicit user confirmation required to wipe local replica");
                return;
            }
            SQLiteDatabase db = getDb();
            db.beginTransaction();
            try {
                db.delete("records", null, null);
                db.delete("outbox", null, null);
                db.delete("conflicts", null, null);
                db.delete("applied_server_changes", null, null);
                writeStateVal(db, "lastAppliedCursor", "0", String.valueOf(System.currentTimeMillis()));
                writeStateVal(db, "masterEpoch", "", String.valueOf(System.currentTimeMillis()));
                db.setTransactionSuccessful();
            } finally {
                db.endTransaction();
            }
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception e) {
            call.reject("wipeForRecovery failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void scheduleBackgroundSync(PluginCall call) {
        try {
            boolean enabled = call.getBoolean("enabled", true);
            boolean wifiOnly = call.getBoolean("wifiOnly", false);
            WorkManager wm = WorkManager.getInstance(getContext());
            if (!enabled) {
                wm.cancelUniqueWork("tadashi_periodic_sync");
                call.resolve(new JSObject().put("ok", true).put("scheduled", false));
                return;
            }
            Constraints constraints = new Constraints.Builder()
                    .setRequiredNetworkType(wifiOnly ? NetworkType.UNMETERED : NetworkType.CONNECTED)
                    .build();
            PeriodicWorkRequest periodic = new PeriodicWorkRequest.Builder(TadashiSyncWorker.class, 15, TimeUnit.MINUTES)
                    .setConstraints(constraints)
                    .build();
            wm.enqueueUniquePeriodicWork("tadashi_periodic_sync", ExistingPeriodicWorkPolicy.UPDATE, periodic);
            wm.enqueue(new OneTimeWorkRequest.Builder(TadashiSyncWorker.class).setConstraints(constraints).build());
            call.resolve(new JSObject().put("ok", true).put("scheduled", true).put("wifiOnly", wifiOnly));
        } catch (Exception e) {
            call.reject("scheduleBackgroundSync failed: " + e.getMessage(), e);
        }
    }
}
