// Achievements reward real participation: friends who joined and finished a profile, plus coffees that actually happened.
// Both are needed, so a pile of sign-ups alone never earns a badge. Computed live from real rows; nothing is stored.
export const ACHIEVEMENTS = [
  { slug: "connector", name: "Connector", friends: 2, coffees: 1, blurb: "Two friends joined and a coffee happened.", perk: "A Connector badge on your profile" },
  { slug: "community-builder", name: "Community Builder", friends: 5, coffees: 3, blurb: "Five friends joined and three coffees happened.", perk: "A Community Builder badge, and you're shown first to people nearby" },
  { slug: "ambassador", name: "Kave Ambassador", friends: 10, coffees: 5, blurb: "Ten friends joined and five coffees happened.", perk: "A Kave Ambassador badge, and a chance to be featured on Kave's LinkedIn page" },
];
export const COFFEE_MILESTONES = [1, 5, 10, 25];
export const earned = (i) => ACHIEVEMENTS.filter((a) => i.friends >= a.friends && i.coffees >= a.coffees);
export const nextAchievement = (i) => ACHIEVEMENTS.find((a) => !(i.friends >= a.friends && i.coffees >= a.coffees)) || null;
export const coffeeMilestone = (n) => [...COFFEE_MILESTONES].reverse().find((m) => n >= m) || 0;
