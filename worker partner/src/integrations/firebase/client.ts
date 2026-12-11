import { Capacitor } from "@capacitor/core";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import { getFirestore, initializeFirestore, type Firestore } from "firebase/firestore";
import { getDownloadURL, getStorage, ref, uploadBytes, type FirebaseStorage } from "firebase/storage";

function readFirebaseConfig() {
  return {
    apiKey: import.meta.env["VITE_FIREBASE_API_KEY"] as string | undefined,
    authDomain: import.meta.env["VITE_FIREBASE_AUTH_DOMAIN"] as string | undefined,
    projectId: import.meta.env["VITE_FIREBASE_PROJECT_ID"] as string | undefined,
    storageBucket: import.meta.env["VITE_FIREBASE_STORAGE_BUCKET"] as string | undefined,
    messagingSenderId: import.meta.env["VITE_FIREBASE_MESSAGING_SENDER_ID"] as string | undefined,
    appId: import.meta.env["VITE_FIREBASE_APP_ID"] as string | undefined,
  };
}

export function isFirebaseConfigured(): boolean {
  const cfg = readFirebaseConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.appId);
}

let cachedApp: FirebaseApp | undefined;
let cachedAuth: Auth | undefined;
let cachedDb: Firestore | undefined;
let cachedStorage: FirebaseStorage | undefined;

export function getFirebaseApp(): FirebaseApp {
  if (!cachedApp) {
    const cfg = readFirebaseConfig();
    if (!cfg.apiKey || !cfg.projectId || !cfg.appId) {
      throw new Error("Missing Firebase environment variables in .env.");
    }
    const options: FirebaseOptions = {
      apiKey: cfg.apiKey,
      projectId: cfg.projectId,
      appId: cfg.appId,
      ...(cfg.authDomain ? { authDomain: cfg.authDomain } : {}),
      ...(cfg.storageBucket ? { storageBucket: cfg.storageBucket } : {}),
      ...(cfg.messagingSenderId ? { messagingSenderId: cfg.messagingSenderId } : {}),
    };
    cachedApp = getApps().length ? getApp() : initializeApp(options);
  }
  return cachedApp;
}

export function getFirebaseAuth(): Auth {
  if (!cachedAuth) cachedAuth = getAuth(getFirebaseApp());
  return cachedAuth;
}

export function getFirebaseDb(): Firestore {
  if (!cachedDb) {
    try {
      cachedDb = initializeFirestore(getFirebaseApp(), {
        experimentalAutoDetectLongPolling: true,
      });
    } catch {
      cachedDb = getFirestore(getFirebaseApp());
    }
  }
  return cachedDb;
}

export function getFirebaseStorage(): FirebaseStorage {
  if (!cachedStorage) cachedStorage = getStorage(getFirebaseApp());
  return cachedStorage;
}

export type FirebaseUserInfo = { uid: string; email: string; name: string; photoUrl?: string };

export async function getCurrentFirebaseUser(): Promise<FirebaseUserInfo | null> {
  if (typeof window === "undefined" || !isFirebaseConfigured()) return null;
  try {
    const auth = getFirebaseAuth();
    await auth.authStateReady();
    const jsUser = auth.currentUser;
    if (jsUser) {
      return {
        uid: jsUser.uid,
        email: jsUser.email ?? "",
        name: jsUser.displayName ?? jsUser.email?.split("@")[0] ?? "Partner",
        ...(jsUser.photoURL ? { photoUrl: jsUser.photoURL } : {}),
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function subscribeFirebaseAuth(cb: (user: User | null) => void): () => void {
  if (typeof window === "undefined" || !isFirebaseConfigured()) return () => {};
  let unsubJs = () => {};
  let auth: Auth | undefined;
  try {
    auth = getFirebaseAuth();
    unsubJs = onAuthStateChanged(auth, cb);
  } catch {
    /* ignore in unsupported runtimes */
  }
  if (!Capacitor.isNativePlatform()) return unsubJs;

  let removeNative: (() => Promise<void>) | undefined;
  void FirebaseAuthentication.addListener("authStateChange", (change) => {
    if (!change.user) cb(null);
    else cb(auth?.currentUser ?? null);
  }).then((handle) => {
    removeNative = () => handle.remove();
  });

  return () => {
    unsubJs();
    void removeNative?.();
  };
}

export async function signInWithGoogleFirebase(): Promise<FirebaseUserInfo> {
  const auth = getFirebaseAuth();
  if (Capacitor.isNativePlatform()) {
    const res = await FirebaseAuthentication.signInWithGoogle();
    if (res.credential?.idToken) {
      const cred = GoogleAuthProvider.credential(res.credential.idToken);
      const userCred = await signInWithCredential(auth, cred);
      return {
        uid: userCred.user.uid,
        email: userCred.user.email ?? res.user?.email ?? "",
        name: userCred.user.displayName ?? res.user?.displayName ?? "Partner",
        ...(userCred.user.photoURL || res.user?.photoUrl ? { photoUrl: userCred.user.photoURL ?? res.user?.photoUrl ?? "" } : {}),
      };
    }
    if (res.user) {
      return {
        uid: res.user.uid,
        email: res.user.email ?? "",
        name: res.user.displayName ?? res.user.email?.split("@")[0] ?? "Partner",
        ...(res.user.photoUrl ? { photoUrl: res.user.photoUrl } : {}),
      };
    }
    throw new Error("Google sign-in did not return a user.");
  }

  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return {
    uid: result.user.uid,
    email: result.user.email ?? "",
    name: result.user.displayName ?? result.user.email?.split("@")[0] ?? "Partner",
    ...(result.user.photoURL ? { photoUrl: result.user.photoURL } : {}),
  };
}

export async function signInWithEmailFirebase(email: string, password: string): Promise<FirebaseUserInfo> {
  const result = await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
  return {
    uid: result.user.uid,
    email: result.user.email ?? email,
    name: result.user.displayName ?? email.split("@")[0] ?? "Partner",
  };
}

export async function signUpWithEmailFirebase(email: string, password: string, fullName: string): Promise<FirebaseUserInfo> {
  const result = await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
  if (fullName.trim()) {
    await updateProfile(result.user, { displayName: fullName.trim() });
  }
  return {
    uid: result.user.uid,
    email: result.user.email ?? email,
    name: fullName.trim() || email.split("@")[0] || "Partner",
  };
}

export async function signOutFirebase(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut();
  }
  await signOut(getFirebaseAuth());
}

export async function uploadFirebaseFile(path: string, file: Blob | Uint8Array): Promise<string> {
  const storageRef = ref(getFirebaseStorage(), path);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}
