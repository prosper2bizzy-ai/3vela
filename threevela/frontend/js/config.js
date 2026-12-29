/* API target for the static site. Deployed pages call the Render web service.
   A page opened on localhost still talks to the local server so preview works.
   Supabase URL and the publishable key come from GET /api/auth/config.
   The secret key is never shipped to the browser. */
(function () {
  var PROD_API = "https://threevela-backend.onrender.com";
  var host = location.hostname;
  var local = host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0";
  window.THREEVELA = {
    apiBase: local ? location.origin.replace(/\/$/, "") : PROD_API,
    productionApi: PROD_API,
    supabaseUrl: "https://zyckrocnxwvpfemaieoi.supabase.co",
  };
})();
