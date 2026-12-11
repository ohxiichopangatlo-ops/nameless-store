// NameLess STore. - Supabase connection

const SUPABASE_URL = "https://sbqulwoatpjdnhiuedty.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_RqfVFi7bqHq_hWm9QaUiVw_nY0M-PhX";

if (!window.supabase) {
    console.error("Supabase library did not load. Check the CDN script in index.html.");
} else {
    window.supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY
    );
}