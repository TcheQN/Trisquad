// The planner's pages. Each one shows in the top menu and in the side menu.
// To add a page, add a line here. `load` returns a module that exports
// createPage({ root, game, esc }) and gives back { render() }. render() runs each
// time the page opens or the game changes. The squad planner lives in app.js.
export const PAGES = [
  { id: "squad", name: "Squad planner", icon: "⚔" },
  { id: "gacha", name: "Gacha planner", icon: "✦", load: () => import("./gacha/page.js") },
];
