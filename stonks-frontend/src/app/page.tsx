// export default function Home() {
//   return (
//     <div>
//       <h1>Stonks homepage</h1>
//     </div>
//   );
// }
// app/page.tsx
import { redirect } from "next/navigation";

export default function Home() {
  redirect("/login");
}
