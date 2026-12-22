// Lo único de Firebase que usa la app. Para regenerar vendor/firebase.js:
//   npm i firebase esbuild && npx esbuild tools/firebase-entry.js --bundle --minify --format=iife --global-name=FB --outfile=vendor/firebase.js
export { initializeApp } from 'firebase/app'
export { initializeAuth, indexedDBLocalPersistence, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth'
export { getFirestore, collection, doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, FieldPath, onSnapshot, Bytes } from 'firebase/firestore'
