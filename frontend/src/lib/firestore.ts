import { getFirestore } from "firebase/firestore";
import { firebaseApp, firebaseConfigured } from "./firebase";

export const db = firebaseConfigured && firebaseApp ? getFirestore(firebaseApp) : null;
