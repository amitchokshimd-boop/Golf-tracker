// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyAry8GQ2dh9YQVyANYjIya4ZvMI470vW2M",
  authDomain: "golf-tracker-8da2e.firebaseapp.com",
  databaseURL: "https://golf-tracker-8da2e-default-rtdb.firebaseio.com",
  projectId: "golf-tracker-8da2e",
  storageBucket: "golf-tracker-8da2e.firebasestorage.app",
  messagingSenderId: "338827295704",
  appId: "1:338827295704:web:90dbd1f8bef890c02d90ad"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);