// ── Layout ────────────────────────────────────────────────
import Navbar  from './Navbar';
import Sidebar from './Sidebar';
import '../styles/Layout.css';

export default function Layout({ children }) {
  return (
    <div className="layout">
      <Sidebar />
      <Navbar />
      <main className="main-content">{children}</main>
    </div>
  );
}
