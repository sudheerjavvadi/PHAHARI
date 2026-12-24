"""Disposable SQLite sync storage simulating M2/Supabase RPC semantics."""

from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import sqlite3
import threading

from prahari_api.schemas import (
    ClearSyncResponse,
    PullChangesRequest,
    PullChangesResponse,
    PushEventRequest,
    PushEventResponse,
    PushPreferencesRequest,
    PushPreferencesResponse,
    RegisterDeviceRequest,
    RegisterDeviceResponse,
    SyncChangeItem,
)


class ConflictError(RuntimeError):
    """Raised on op_id payload mismatch or cursor epoch mismatch."""


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _payload_hash(data: dict) -> str:
    canonical = json.dumps(data, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()


class SQLiteSyncStore:
    """Thread-safe, per-user isolated SQLite sync store."""

    def __init__(self, db_path: Path) -> None:
        self._db_path = db_path
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._conn = sqlite3.connect(str(self._db_path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._init_schema()

    def _init_schema(self) -> None:
        with self._lock, self._conn:
            self._conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS user_epochs (
                    user_id TEXT PRIMARY KEY,
                    cursor_epoch INTEGER NOT NULL DEFAULT 1
                );
                CREATE TABLE IF NOT EXISTS devices (
                    user_id TEXT NOT NULL,
                    device_id TEXT NOT NULL,
                    platform TEXT NOT NULL,
                    app_version TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (user_id, device_id)
                );
                CREATE TABLE IF NOT EXISTS replay_receipts (
                    user_id TEXT NOT NULL,
                    op_id TEXT NOT NULL,
                    payload_hash TEXT NOT NULL,
                    seq INTEGER NOT NULL,
                    cursor_epoch INTEGER NOT NULL,
                    PRIMARY KEY (user_id, op_id)
                );
                CREATE TABLE IF NOT EXISTS sync_changes (
                    seq INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id TEXT NOT NULL,
                    kind TEXT NOT NULL,
                    event_id TEXT,
                    fixture_id TEXT,
                    deleted INTEGER NOT NULL DEFAULT 0,
                    preferences_json TEXT,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS event_tombstones (
                    user_id TEXT NOT NULL,
                    event_id TEXT NOT NULL,
                    PRIMARY KEY (user_id, event_id)
                );
                """
            )

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    def _get_or_create_epoch(self, user_id: str) -> int:
        row = self._conn.execute(
            "SELECT cursor_epoch FROM user_epochs WHERE user_id = ?", (user_id,)
        ).fetchone()
        if row is not None:
            return int(row["cursor_epoch"])
        self._conn.execute(
            "INSERT INTO user_epochs (user_id, cursor_epoch) VALUES (?, 1)", (user_id,)
        )
        return 1

    def register_device(self, user_id: str, req: RegisterDeviceRequest) -> RegisterDeviceResponse:
        with self._lock, self._conn:
            epoch = self._get_or_create_epoch(user_id)
            self._conn.execute(
                """
                INSERT INTO devices (user_id, device_id, platform, app_version, updated_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(user_id, device_id) DO UPDATE SET
                    platform = excluded.platform,
                    app_version = excluded.app_version,
                    updated_at = excluded.updated_at
                """,
                (user_id, req.device_id, req.platform, req.app_version, _now_iso()),
            )
            return RegisterDeviceResponse(device_id=req.device_id, cursor_epoch=epoch)

    def push_event(self, user_id: str, req: PushEventRequest) -> PushEventResponse:
        p_hash = _payload_hash(
            {"event_id": req.event_id, "fixture_id": req.fixture_id, "deleted": req.deleted}
        )
        with self._lock, self._conn:
            epoch = self._get_or_create_epoch(user_id)
            existing = self._conn.execute(
                "SELECT payload_hash, seq, cursor_epoch FROM replay_receipts WHERE user_id = ? AND op_id = ?",
                (user_id, req.op_id),
            ).fetchone()
            if existing is not None:
                if existing["payload_hash"] != p_hash:
                    raise ConflictError("op_id_payload_mismatch")
                return PushEventResponse(
                    op_id=req.op_id,
                    seq=int(existing["seq"]),
                    cursor_epoch=int(existing["cursor_epoch"]),
                    replayed=True,
                )

            # Tombstone dominance check
            tomb = self._conn.execute(
                "SELECT 1 FROM event_tombstones WHERE user_id = ? AND event_id = ?",
                (user_id, req.event_id),
            ).fetchone()
            if tomb is not None and not req.deleted:
                raise ConflictError("tombstone_dominates_event")

            kind = "tombstone" if req.deleted else "event"
            cur = self._conn.execute(
                """
                INSERT INTO sync_changes (user_id, kind, event_id, fixture_id, deleted, preferences_json, updated_at)
                VALUES (?, ?, ?, ?, ?, NULL, ?)
                """,
                (user_id, kind, req.event_id, req.fixture_id, 1 if req.deleted else 0, _now_iso()),
            )
            seq = int(cur.lastrowid)
            if req.deleted:
                self._conn.execute(
                    "INSERT OR IGNORE INTO event_tombstones (user_id, event_id) VALUES (?, ?)",
                    (user_id, req.event_id),
                )
            self._conn.execute(
                "INSERT INTO replay_receipts (user_id, op_id, payload_hash, seq, cursor_epoch) VALUES (?, ?, ?, ?, ?)",
                (user_id, req.op_id, p_hash, seq, epoch),
            )
            return PushEventResponse(op_id=req.op_id, seq=seq, cursor_epoch=epoch, replayed=False)

    def push_preferences(self, user_id: str, req: PushPreferencesRequest) -> PushPreferencesResponse:
        prefs_dict = {
            "consent_status": req.consent_status,
            "consent_updated_at": req.consent_updated_at,
            "channel_paused": req.channel_paused.model_dump(),
            "retention_preference": req.retention_preference,
        }
        p_hash = _payload_hash(prefs_dict)
        with self._lock, self._conn:
            epoch = self._get_or_create_epoch(user_id)
            existing = self._conn.execute(
                "SELECT payload_hash, seq, cursor_epoch FROM replay_receipts WHERE user_id = ? AND op_id = ?",
                (user_id, req.op_id),
            ).fetchone()
            if existing is not None:
                if existing["payload_hash"] != p_hash:
                    raise ConflictError("op_id_payload_mismatch")
                return PushPreferencesResponse(
                    op_id=req.op_id,
                    seq=int(existing["seq"]),
                    cursor_epoch=int(existing["cursor_epoch"]),
                    replayed=True,
                )

            cur = self._conn.execute(
                """
                INSERT INTO sync_changes (user_id, kind, event_id, fixture_id, deleted, preferences_json, updated_at)
                VALUES (?, 'preferences', NULL, NULL, 0, ?, ?)
                """,
                (user_id, json.dumps(prefs_dict), _now_iso()),
            )
            seq = int(cur.lastrowid)
            self._conn.execute(
                "INSERT INTO replay_receipts (user_id, op_id, payload_hash, seq, cursor_epoch) VALUES (?, ?, ?, ?, ?)",
                (user_id, req.op_id, p_hash, seq, epoch),
            )
            return PushPreferencesResponse(op_id=req.op_id, seq=seq, cursor_epoch=epoch, replayed=False)

    def pull_changes(self, user_id: str, req: PullChangesRequest) -> PullChangesResponse:
        with self._lock, self._conn:
            epoch = self._get_or_create_epoch(user_id)
            if req.cursor_epoch is not None and req.cursor_epoch != epoch:
                raise ConflictError("cursor_epoch_mismatch")

            rows = self._conn.execute(
                """
                SELECT seq, kind, event_id, fixture_id, deleted, preferences_json, updated_at
                FROM sync_changes
                WHERE user_id = ? AND seq > ?
                ORDER BY seq ASC
                LIMIT ?
                """,
                (user_id, req.since_seq, req.limit + 1),
            ).fetchall()

            has_more = len(rows) > req.limit
            page_rows = rows[: req.limit]
            items = [
                SyncChangeItem(
                    seq=int(r["seq"]),
                    kind=r["kind"],
                    event_id=r["event_id"],
                    fixture_id=r["fixture_id"],
                    deleted=bool(r["deleted"]),
                    preferences=json.loads(r["preferences_json"]) if r["preferences_json"] else None,
                    updated_at=r["updated_at"],
                )
                for r in page_rows
            ]
            next_seq = items[-1].seq if items else req.since_seq
            return PullChangesResponse(
                items=items,
                next_seq=next_seq,
                has_more=has_more,
                cursor_epoch=epoch,
            )

    def clear_synced_demo_data(self, user_id: str) -> ClearSyncResponse:
        with self._lock, self._conn:
            epoch = self._get_or_create_epoch(user_id)
            new_epoch = epoch + 1
            cur = self._conn.execute("DELETE FROM sync_changes WHERE user_id = ?", (user_id,))
            cleared = int(cur.rowcount)
            self._conn.execute("DELETE FROM replay_receipts WHERE user_id = ?", (user_id,))
            self._conn.execute("DELETE FROM event_tombstones WHERE user_id = ?", (user_id,))
            self._conn.execute(
                "UPDATE user_epochs SET cursor_epoch = ? WHERE user_id = ?", (new_epoch, user_id)
            )
            return ClearSyncResponse(cleared_events=cleared, cursor_epoch=new_epoch)
