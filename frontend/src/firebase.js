
// frontend/src/firebase.js
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyDQYdm35LVi7XsjFVa-8_omZqFv5tb0wp4",
  authDomain: "career-guidance-platform-78892.firebaseapp.com",
  projectId: "career-guidance-platform-78892",
  storageBucket: "career-guidance-platform-78892.firebasestorage.app",
  messagingSenderId: "467456748415",
  appId: "1:467456748415:web:6b475b270446985a6d084a",
  measurementId: "G-S780EREDH0"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const storage = getStorage(app);