import { SaveNotice } from "@/components/ui/SaveNotice";
import "./globals.css";
export const metadata = { title: "Animation Studio", icons: "/favicon.svg" };
// theme before first paint: saved choice, else the system's, dark on error
const THEME = `try{var t=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");document.documentElement.classList.toggle("dark",t==="dark")}catch(e){document.documentElement.classList.add("dark")}`;
// Browser extensions (Bitdefender: bis_skin_checked / bis_register / __processed_*, ColorZilla: cz-shortcut-listen) stamp attributes
// on the page before React takes it over, which React reports as a hydration mismatch. Strip just those, as they appear.
const EXT = `(function(){var bad=/^(bis_|__processed_|cz-shortcut-listen)/;function clean(n){if(n.nodeType!==1)return;for(var a of Array.from(n.attributes))if(bad.test(a.name))n.removeAttribute(a.name)}new MutationObserver(function(ms){for(var m of ms){if(m.type==="attributes")clean(m.target);else m.addedNodes.forEach(function(x){clean(x);x.querySelectorAll&&x.querySelectorAll("*").forEach(clean)})}}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["bis_skin_checked","bis_register","cz-shortcut-listen"]});setTimeout(function(){document.querySelectorAll("*").forEach(clean)},0)})()`;
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME + ";" + EXT }} />
      </head>
      <body suppressHydrationWarning>
        {children}
        <SaveNotice />
      </body>
    </html>
  );
}
