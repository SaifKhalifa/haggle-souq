import { signInAnonymously } from "firebase/auth";
import { auth, firebaseConfigured } from "./firebase";

let cachedBuyerIdPromise: Promise<string> | null = null;

async function resolveBuyerId(): Promise<string> {
  if (firebaseConfigured && auth) {
    try {
      const credential = await signInAnonymously(auth);
      return credential.user.uid;
    } catch {
      // Browsing and negotiating must never hard-fail just because anonymous
      // sign-in didn't work — fall through to the in-memory id below (spec 002).
    }
  }
  return crypto.randomUUID();
}

/**
 * Stable buyer id for this browser session: Firebase Anonymous Auth's uid when
 * configured and reachable, otherwise an in-memory UUID (spec 002's fallback —
 * no continuity guarantee across reloads in that case, which is fine for this
 * MVP's scope). Cached so repeated calls in one session don't re-trigger sign-in.
 */
export function getBuyerId(): Promise<string> {
  if (!cachedBuyerIdPromise) {
    cachedBuyerIdPromise = resolveBuyerId();
  }
  return cachedBuyerIdPromise;
}
