// Koppelt de knoppen automatisch aan je echte hoofddomein (bijv. info.jouwdomein.be -> todo.jouwdomein.be)
const parts = window.location.hostname.split(".");
const rootDomain =
parts.length > 2 ? parts.slice(1).join(".") : window.location.hostname;
document.querySelectorAll("a[data-sub]").forEach((link) => {
link.href = `${window.location.protocol}//${link.dataset.sub}.${rootDomain}`;
});