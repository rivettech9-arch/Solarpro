import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, isFirebaseConfigured } from '../firebase';

/**
 * Fetch all documents from a Firestore collection
 * @param {string} collectionName
 * @returns {Promise<Array>} Array of documents with id included
 */
export async function getDocuments(collectionName) {
  if (!isFirebaseConfigured || !db) {
    console.warn(`Firestore is not configured. Falling back for collection "${collectionName}".`);
    return [];
  }
  try {
    const colRef = collection(db, collectionName);
    const snap = await getDocs(colRef);
    return snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
    }));
  } catch (error) {
    console.error(`Error fetching collection "${collectionName}":`, error);
    throw error;
  }
}

/**
 * Fetch a single document by ID from Firestore
 * @param {string} collectionName
 * @param {string} id
 * @returns {Promise<Object|null>}
 */
export async function getDocument(collectionName, id) {
  if (!isFirebaseConfigured || !db) return null;
  try {
    const docRef = doc(db, collectionName, id);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() };
  } catch (error) {
    console.error(`Error fetching document "${collectionName}/${id}":`, error);
    throw error;
  }
}

/**
 * Add a new document to a Firestore collection
 * @param {string} collectionName
 * @param {Object} data
 * @returns {Promise<Object>} Added document with id
 */
export async function addDocument(collectionName, data) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured. Please add your VITE_FIREBASE_* keys.');
  }
  try {
    const colRef = collection(db, collectionName);
    const docData = {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const docRef = await addDoc(colRef, docData);
    return { id: docRef.id, ...data };
  } catch (error) {
    console.error(`Error adding document to "${collectionName}":`, error);
    throw error;
  }
}

/**
 * Update an existing document in Firestore
 * @param {string} collectionName
 * @param {string} id
 * @param {Object} data
 */
export async function updateDocument(collectionName, id, data) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured. Please add your VITE_FIREBASE_* keys.');
  }
  try {
    const docRef = doc(db, collectionName, id);
    const updateData = {
      ...data,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(docRef, updateData);
    return { id, ...data };
  } catch (error) {
    console.error(`Error updating document "${collectionName}/${id}":`, error);
    throw error;
  }
}

/**
 * Delete a document from Firestore
 * @param {string} collectionName
 * @param {string} id
 */
export async function deleteDocument(collectionName, id) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured. Please add your VITE_FIREBASE_* keys.');
  }
  try {
    const docRef = doc(db, collectionName, id);
    await deleteDoc(docRef);
    return { id };
  } catch (error) {
    console.error(`Error deleting document "${collectionName}/${id}":`, error);
    throw error;
  }
}

/**
 * Subscribe to real-time updates for a collection
 * @param {string} collectionName
 * @param {Function} onUpdate Callback function receiving documents array
 * @returns {Function} Unsubscribe function
 */
export function subscribeToCollection(collectionName, onUpdate) {
  if (!isFirebaseConfigured || !db) {
    return () => {};
  }
  const colRef = collection(db, collectionName);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const docs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      onUpdate(docs);
    },
    (err) => {
      console.error(`Realtime subscription error for "${collectionName}":`, err);
    }
  );
}

/**
 * Upload a file to Firebase Cloud Storage and return its public download URL
 * @param {string} storagePath (e.g. 'logos/company-logo.png')
 * @param {File|Blob} file
 * @returns {Promise<string>} Download URL
 */
export async function uploadStorageFile(storagePath, file) {
  if (!isFirebaseConfigured || !storage) {
    throw new Error('Firebase Storage is not configured. Please add your VITE_FIREBASE_* keys.');
  }
  try {
    const fileRef = ref(storage, storagePath);
    const uploadResult = await uploadBytes(fileRef, file);
    const downloadUrl = await getDownloadURL(uploadResult.ref);
    return downloadUrl;
  } catch (error) {
    console.error(`Error uploading to storage path "${storagePath}":`, error);
    throw error;
  }
}
