import { redirect } from "next/navigation";

// The app has no marketing surface; "/" is just a doorway. Signed-out users
// are sent to /login by the proxy before this ever renders.
export default function Home() {
  redirect("/documents");
}
