export default function Milestone({ stats }) {
  // Evergreen: a plain count of members. No target, no countdown, no scarcity.
  return (
    <div className="card">
      <b>{stats.count} {stats.count === 1 ? "professional has" : "professionals have"} joined Kave.</b>
      <p style={{ margin: ".2rem 0" }}>Every coffee starts with one hello. <a href="/discover">Meet someone new</a></p>
    </div>
  );
}
