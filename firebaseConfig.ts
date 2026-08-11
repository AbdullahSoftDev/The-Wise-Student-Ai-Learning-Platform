
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';

/**
 * Initializes Firebase specifically for Google Login.
 * This is called at runtime with credentials fetched from the Supabase 'firebase' table.
 */
export const initializeFirebaseForGoogle = async (dbConfig: any) => {
    try {
        // Cleanup to prevent "duplicate-app" errors
        if (firebase.apps.length > 0) {
            await Promise.all(firebase.apps.map(app => app.delete()));
        }
        
        // Initialize with fresh DB credentials
        const app = firebase.initializeApp({
            apiKey: dbConfig.apiKey,
            authDomain: dbConfig.authDomain,
            projectId: dbConfig.projectId,
            storageBucket: dbConfig.storageBucket,
            messagingSenderId: dbConfig.messagingSenderId,
            appId: dbConfig.appId,
            measurementId: dbConfig.measurementId
        });
        
        console.log(`[AUTH] Firebase initialized dynamically for Google Login.`);
        return app;
    } catch (e) {
        console.error("[AUTH] Firebase Dynamic Init Error:", e);
        throw e;
    }
};

/**
 * Returns the Auth instance of the currently active dynamic Firebase app.
 */
export const getFirebaseAuth = (): firebase.auth.Auth => {
    if (firebase.apps.length === 0) {
        throw new Error("Ecosystem link inactive. System must fetch credentials first.");
    }
    return firebase.auth();
};
