
import { createClient } from '@supabase/supabase-js';
import { config } from './config';

// Ensure the application fails gracefully if keys are missing
if (!config.supabase.url || config.supabase.url === "YOUR_SUPABASE_URL_PLACEHOLDER") {
    console.error("Supabase URL is not configured. Please check your environment variables.");
}

export const supabase = createClient(config.supabase.url, config.supabase.anonKey);
