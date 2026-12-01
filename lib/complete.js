// A member can reach Discover once the basics are in: name, photo, city, headline and the 18+ confirmation.
// Everything else (about, skills, what you offer and want to learn) is collected progressively and never blocks access.
export const missing = (p, image) => [!image && "profile photo", !p?.city && "city", !p?.headline && "headline", !p?.ageOk && "18+ confirmation"].filter(Boolean);
// Optional depth: used for gentle prompts and the profile strength meter, never to gate access.
export const depth = (p) => [
  !p?.about && { k: "about", label: "A few lines about you" },
  !(p?.skills || []).length && { k: "skills", label: "A skill or two" },
  !p?.canHelp && { k: "canHelp", label: "What you can help with" },
  !p?.lookingFor && { k: "lookingFor", label: "What you'd like to learn" },
  !(p?.availability || []).length && { k: "availability", label: "When you're free for coffee" },
].filter(Boolean);
export const strength = (p) => Math.round(((5 - depth(p).length) / 5) * 100);
