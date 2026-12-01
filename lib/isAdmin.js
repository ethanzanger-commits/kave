// Admin check: ADMIN_EMAIL may hold one or several emails (comma separated). Case and stray spaces don't matter.
export const isAdmin = (email) => {
  const list = String(process.env.ADMIN_EMAIL || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  return !!email && list.includes(String(email).trim().toLowerCase());
};
