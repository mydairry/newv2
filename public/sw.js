// Financial data always requires an authenticated network response.
self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate")
    event.respondWith(
      fetch(event.request).catch(
        () =>
          new Response(
            '<meta name="viewport" content="width=device-width"><h1>MultiDairy</h1><p>Reconnect before entering transactions.</p><button onclick="location.reload()">Retry</button>',
            { headers: { "Content-Type": "text/html" } },
          ),
      ),
    );
});
