"use client";
export default function Error({ reset }) {
  return <main><h1 className="title">Something went wrong</h1><p><button className="primary" onClick={() => reset()}>Try again</button></p><p><a href="/discover">Back to Discover</a></p></main>;
}
