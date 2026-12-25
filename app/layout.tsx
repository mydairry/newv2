import "./style.css";
export const metadata = {
  title: "MultiDairy • Dairy operations",
  manifest: "/manifest.webmanifest",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div role="note" style={{ padding: "8px 12px", background: "#fff3cd", color: "#3b2f00", fontSize: 12, textAlign: "center" }}>
          Personal, non-commercial demo · Fictional data only · Do not enter real customer information · Data resets
        </div>
        {children}
      </body>
    </html>
  );
}
