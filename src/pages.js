// The planner's pages. Each one shows in the top menu and in the side menu, and
// one with `below: true` goes under Settings instead.
// To add a page, add a line here. `load` returns a module that exports
// createPage({ root, game, esc, ... }) and gives back { render() }. render() runs each
// time the page opens or the game changes. The squad planner lives in app.js.
export const PAGES = [
  { id: "squad", name: "Squad planner", icon: "⚔" },
  { id: "inventory", name: "Inventory", icon: "▦", load: () => import("./inventory-ui.js") },
  { id: "gacha", name: "Gacha planner", icon: "✦", load: () => import("./gacha/page.js") },
  { id: "changelog", name: "What's new", icon: "☰", below: true, load: () => import("./changelog-ui.js") },
  { id: "credits", name: "Tools used", icon: "♥", below: true, load: () => import("./credits-ui.js") },
];
