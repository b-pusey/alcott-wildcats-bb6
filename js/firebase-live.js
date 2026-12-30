// ============================================================================
// ALCOTT WILDCATS — FIREBASE FIRESTORE LIVE SYNC MODULE
// Public read-only live stats for parents; Official Scorer writes gated by
// Anonymous Auth + /scorerSessions/{uid} validated against admin /config/scorer
// in firestore.rules. Zero youth PII and zero scorer secrets stored in repo.
// ============================================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  collection,
  setDoc,
  deleteDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const FIREBASE_CONFIG = {
  projectId: "alcott-wildcats-bb6",
  appId: "1:1010623740785:web:80cde14df81473b8bd14d0",
  storageBucket: "alcott-wildcats-bb6.firebasestorage.app",
  apiKey: "AIzaSyArKRU2GKxxcs7CMiBabHCWHVNeuWrb9_0",
  authDomain: "alcott-wildcats-bb6.firebaseapp.com",
  messagingSenderId: "1010623740785"
};

const SESSION_KEY_FLAG = "alcott_official_scorer_active";

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

let isAuthorized = false;

function clampInt(val, min, max) {
  const n = Math.trunc(Number(val) || 0);
  return Math.max(min, Math.min(max, n));
}

function sanitizeTeamForFirestore(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const oreb = clampInt(s.oreb, 0, 500);
  const dreb = clampInt(s.dreb || (oreb === 0 ? s.reb : 0), 0, 500);
  return {
    fg2m: clampInt(s.fg2m, 0, 500),
    fg3m: clampInt(s.fg3m, 0, 500),
    fgMiss: clampInt(s.fgMiss, 0, 500),
    ftm: clampInt(s.ftm, 0, 500),
    ftMiss: clampInt(s.ftMiss, 0, 500),
    manualPts: clampInt(s.manualPts, -500, 500),
    oreb,
    dreb,
    tov: clampInt(s.tov, 0, 500),
    ast: clampInt(s.ast, 0, 500),
    stl: clampInt(s.stl, 0, 500),
    blk: clampInt(s.blk, 0, 500)
  };
}

function sanitizeHalfPair(arr) {
  if (!Array.isArray(arr) || arr.length !== 2) return [0, 0];
  return [clampInt(arr[0], 0, 500), clampInt(arr[1], 0, 500)];
}

function sanitizeGamePayload(gameId, state) {
  const history = Array.isArray(state.history) ? state.history.slice(-300) : [];
  const payload = {
    version: 3,
    gameId: String(gameId).slice(0, 64),
    opponent: String(state.opponent || "Opponent").slice(0, 60),
    teams: {
      alcott: sanitizeTeamForFirestore(state.teams?.alcott),
      away: sanitizeTeamForFirestore(state.teams?.away)
    },
    history,
    completedAt: Number.isFinite(state.completedAt) ? Math.trunc(state.completedAt) : null,
    updatedAt: Math.trunc(Number(state.updatedAt) || Date.now())
  };
  if (state.activeHalf === 1 || state.activeHalf === 2) {
    payload.activeHalf = state.activeHalf;
  }
  if (state.halves && typeof state.halves === "object") {
    payload.halves = {
      alcott: sanitizeHalfPair(state.halves.alcott),
      away: sanitizeHalfPair(state.halves.away)
    };
  }
  return payload;
}

async function ensureAnonAuth() {
  if (auth.currentUser) return auth.currentUser;
  const cred = await signInAnonymously(auth);
  return cred.user;
}

async function authorizeScorer(secretKey) {
  const trimmed = String(secretKey || "").trim();
  if (trimmed.length < 8 || trimmed.length > 128) {
    return { ok: false, error: "Invalid scorer key format" };
  }
  try {
    const user = await ensureAnonAuth();
    await setDoc(doc(db, "scorerSessions", user.uid), {
      key: trimmed,
      grantedAt: Date.now()
    });
    isAuthorized = true;
    try {
      sessionStorage.setItem(SESSION_KEY_FLAG, "1");
    } catch {
      // ignore storage restrictions
    }
    return { ok: true, uid: user.uid };
  } catch (err) {
    isAuthorized = false;
    const code = err?.code || "";
    if (code === "permission-denied") {
      return { ok: false, error: "Incorrect Official Scorer key" };
    }
    if (code === "auth/operation-not-allowed" || code === "auth/configuration-not-found") {
      return { ok: false, error: "Anonymous Auth not yet enabled in Firebase Console" };
    }
    return { ok: false, error: err?.message || "Could not verify scorer key" };
  }
}

async function tryRestoreScorerSession() {
  try {
    if (sessionStorage.getItem(SESSION_KEY_FLAG) !== "1") return false;
    const user = await ensureAnonAuth();
    if (user) {
      isAuthorized = true;
      return true;
    }
  } catch {
    // fall back to local mode
  }
  return false;
}

function exitLiveMode() {
  isAuthorized = false;
  try {
    sessionStorage.removeItem(SESSION_KEY_FLAG);
  } catch {
    // ignore
  }
}

async function publishGame(gameId, state) {
  if (!isAuthorized) {
    return { ok: false, error: "Not in Official Live Mode" };
  }
  try {
    await ensureAnonAuth();
    const payload = sanitizeGamePayload(gameId, state);
    await setDoc(doc(db, "liveGames", String(gameId)), payload);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.code || err?.message || "Write failed" };
  }
}

async function clearLiveGame(gameId) {
  if (!isAuthorized) {
    return { ok: false, error: "Not in Official Live Mode" };
  }
  try {
    await ensureAnonAuth();
    await deleteDoc(doc(db, "liveGames", String(gameId)));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.code || err?.message || "Delete failed" };
  }
}

function subscribeGame(gameId, onData, onError) {
  try {
    return onSnapshot(
      doc(db, "liveGames", String(gameId)),
      (snap) => {
        onData(snap.exists() ? snap.data() : null);
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  } catch (err) {
    if (onError) onError(err);
    return () => {};
  }
}

function subscribeAllGames(onData, onError) {
  try {
    return onSnapshot(
      collection(db, "liveGames"),
      (snap) => {
        const docs = [];
        snap.forEach((d) => {
          docs.push({ id: d.id, ...d.data() });
        });
        onData(docs);
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  } catch (err) {
    if (onError) onError(err);
    return () => {};
  }
}

window.AlcottLive = {
  isAuthorized: () => isAuthorized,
  authorizeScorer,
  tryRestoreScorerSession,
  exitLiveMode,
  publishGame,
  clearLiveGame,
  subscribeGame,
  subscribeAllGames
};

window.dispatchEvent(new CustomEvent("alcott-live-ready"));
