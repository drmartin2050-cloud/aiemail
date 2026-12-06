/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  User,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "../services/firebase";

export const GOOGLE_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";

interface FirebaseContextType {
  user: User | null;
  loadingAuth: boolean;
  driveAccessToken: string | null;
  driveConnecting: boolean;
  signInWithGoogle: () => Promise<void>;
  connectGoogleDrive: () => Promise<string | null>;
  clearDriveToken: () => void;
  signOutUser: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextType | undefined>(undefined);

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  // Google Drive OAuth access token kept strictly in React memory only (never localStorage/sessionStorage).
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(null);
  const [driveConnecting, setDriveConnecting] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setLoadingAuth(false);

      if (!currentUser) {
        setDriveAccessToken(null);
        return;
      }

      // Register user schema if first time
      const userRef = doc(db, "users", currentUser.uid);
      const path = `users/${currentUser.uid}`;
      try {
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          await setDoc(userRef, {
            id: currentUser.uid,
            email: currentUser.email || "",
            createdAt: new Date().toISOString()
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        // Only treat as Drive token if user actually authorized drive.file via connectGoogleDrive,
        // or keep existing Drive token if already granted.
      }
    } catch (error) {
      console.error("Google sign-in error:", error);
    }
  }, []);

  const connectGoogleDrive = useCallback(async (): Promise<string | null> => {
    setDriveConnecting(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope(GOOGLE_DRIVE_SCOPE);
      provider.setCustomParameters({
        prompt: "consent select_account",
        include_granted_scopes: "true"
      });
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken || null;
      if (token) {
        setDriveAccessToken(token);
      }
      return token;
    } finally {
      setDriveConnecting(false);
    }
  }, []);

  const clearDriveToken = useCallback(() => {
    setDriveAccessToken(null);
  }, []);

  const signOutUser = useCallback(async () => {
    try {
      setDriveAccessToken(null);
      await signOut(auth);
    } catch (error) {
      console.error("Sign-out error:", error);
    }
  }, []);

  return (
    <FirebaseContext.Provider
      value={{
        user,
        loadingAuth,
        driveAccessToken,
        driveConnecting,
        signInWithGoogle,
        connectGoogleDrive,
        clearDriveToken,
        signOutUser
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error("useFirebase must be used within a FirebaseProvider");
  }
  return context;
}
