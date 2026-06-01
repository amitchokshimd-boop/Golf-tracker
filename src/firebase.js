import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyAry8GQ2dh9YQVyANYjIya4ZvMI470vW2M",
  authDomain: "golf-tracker-8da2e.firebaseapp.com",
  databaseURL: "https://golf-tracker-8da2e-default-rtdb.firebaseio.com",
  projectId: "golf-tracker-8da2e",
  storageBucket: "golf-tracker-8da2e.firebasestorage.app",
  messagingSenderId: "338827295704",
  appId: "1:338827295704:web:90dbd1f8bef890c02d90ad"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
