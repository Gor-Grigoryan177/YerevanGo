/* Pure planning helpers, shared by the browser and optional Node.js tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.YerevanPlanner = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const MAX_STOPS = 4;
  function normalize(value) {
    return String(value || "").normalize("NFKC").toLocaleLowerCase().trim();
  }
  function sanitizePlan(value, places) {
    const allowed = new Set(places.map(place => place.id));
    return Array.isArray(value) ? [...new Set(value.filter(id => typeof id === "string" && allowed.has(id)))].slice(0, MAX_STOPS) : [];
  }
  function matches(place, query, region, category) {
    const text = normalize([place.id, place.query, ...place.name, ...place.address].join(" "));
    const terms = normalize(query).split(/\s+/).filter(Boolean);
    return (region === "all" || place.region === region) &&
      (category === "all" || place.category === category) && terms.every(term => text.includes(term));
  }
  function effectiveMode(ids, places, requested) {
    const regional = places.some(place => ids.includes(place.id) && place.region !== "yerevan");
    return regional || requested === "driving" ? "driving" : "walking";
  }
  function routeUrl(ids, places, mode, origin) {
    const plan = sanitizePlan(ids, places);
    if (!plan.length) return "";
    const queries = plan.map(id => places.find(place => place.id === id).query);
    const params = new URLSearchParams({api: "1", destination: queries[queries.length - 1], travelmode: effectiveMode(plan, places, mode)});
    if (String(origin || "").trim()) params.set("origin", String(origin).trim().slice(0, 200));
    if (queries.length > 1) params.set("waypoints", queries.slice(0, -1).join("|"));
    return "https://www.google.com/maps/dir/?" + params.toString();
  }
  function move(ids, id, offset) {
    const copy = ids.slice();
    const from = copy.indexOf(id), to = from + offset;
    if (from < 0 || to < 0 || to >= copy.length) return copy;
    [copy[from], copy[to]] = [copy[to], copy[from]];
    return copy;
  }
  return {MAX_STOPS, normalize, sanitizePlan, matches, effectiveMode, routeUrl, move};
});
