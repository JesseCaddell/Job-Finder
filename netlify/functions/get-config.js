// netlify/functions/get-config.js
//
// Serves public config values to the frontend at boot.
// Secrets live in Netlify environment variables, never in source code.
//
// Set these in Netlify → Site settings → Environment variables:
//   SUPABASE_URL      your project URL  (https://xxxx.supabase.co)
//   SUPABASE_ANON_KEY your anon/public key (safe to expose to browsers,
//                     but still shouldn't be hardcoded in git)
//
// Note: the Supabase anon key is NOT a secret in the traditional sense —
// Supabase designed it to be used in browsers. But it identifies your
// project, so keeping it out of git is still the right call. RLS policies
// are what actually protect your data.

export async function handler() {
    const url     = process.env.SUPABASE_URL     || "";
    const anonKey = process.env.SUPABASE_ANON_KEY || "";
    const env     = process.env;

    // Which optional features have credentials — booleans only, never the
    // values. Lets the UI say "not configured" instead of failing on click.
    const features = {
        scoring: !!env.ANTHROPIC_API_KEY,
        feed: !!(env.GREENHOUSE_BOARDS || env.LEVER_COMPANIES || env.ASHBY_COMPANIES ||
                 (env.USAJOBS_KEY && env.USAJOBS_EMAIL) || (env.ADZUNA_APP_ID && env.ADZUNA_APP_KEY) ||
                 /^(1|true|yes|on)$/i.test((env.HN_FEEDS || "").trim()))
    };

    return {
        statusCode: 200,
        headers: {
            "Content-Type": "application/json",
            // Cache for 5 min — config rarely changes, avoids a fetch on every
            // page load while still picking up changes after a redeploy.
            "Cache-Control": "public, max-age=300"
        },
        body: JSON.stringify({
            supabase: { url, anonKey },
            scoringUrl: "/.netlify/functions/score-fit",
            improveUrl: "/.netlify/functions/improve-resume",
            parseJobUrl: "/.netlify/functions/parse-job",
            features
        })
    };
}