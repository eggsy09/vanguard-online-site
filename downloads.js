(function () {
  "use strict";
  const base = "https://godot.vanguard-online.space/beta/updates/";
  async function update(id, manifest, field) {
    const link = document.getElementById(id);
    if (!link) return;
    try {
      const response = await fetch(base + manifest, { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      if (typeof data[field] === "string" && data[field].startsWith(base + "packages/")) link.href = data[field];
    } catch (_) {}
  }
  update("windows-download", "windows.json", "starterUrl");
  update("android-download", "android.json", "url");
})();
