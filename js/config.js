/**
 * config.js - Satu-satunya berkas konfigurasi publik frontend (R11).
 * Isi GAS_API_URL setelah deploy Google Apps Script (berakhiran /exec).
 * JANGAN PERNAH meletakkan service_role key, token Fonnte, atau API key rahasia di sini.
 */
window.CONFIG = {
  GAS_API_URL: 'https://script.google.com/macros/s/AKfycbxalR3Kk2ruInSoyucf_5Qd_6DMI56nAii9XCM80DSx5QnOkMZm1IDGxI_6o-POIZjj/exec',
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  USE_DEMO_FALLBACK: true,
  APP_VERSION: '1.2.0'
};
