
/**
 * Configuration for external services. 
 * Firebase keys are dynamic and loaded from the database at runtime.
 * Supabase and EmailJS are static as per user request.
 */
export const config = {
  firebase: {
    // These values are strictly fetched from the 'firebase' table in Supabase during Google Login
    apiKey: "DYNAMIC_SECURE_LOAD",
    authDomain: "DYNAMIC_SECURE_LOAD",
    projectId: "DYNAMIC_SECURE_LOAD",
    storageBucket: "DYNAMIC_SECURE_LOAD",
    messagingSenderId: "DYNAMIC_SECURE_LOAD",
    appId: "DYNAMIC_SECURE_LOAD",
  },
  supabase: {
    url: "https://gaoltnrwipjnvysafyld.supabase.co",
    anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdhb2x0bnJ3aXBqbnZ5c2FmeWxkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU4NzA5OTgsImV4cCI6MjA4MTQ0Njk5OH0.nvdaQRJKUtsOwznQEYM3lOA9V8yGKIfu08Zx_-VDBpA",
  },
  emailjs: {
    serviceId: "service_6updz9j",
    templateId: "template_ncbdgw",
    publicKey: "_ZBMow7_ZR5VUt7Tw",
  }
};