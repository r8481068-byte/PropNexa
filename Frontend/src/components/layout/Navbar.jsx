
import { Building2 } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import Container from "../common/Container";
import Button from "../common/Button";

function Navbar() {
  const navLinkClass = ({ isActive }) =>
    `transition hover:text-blue-700 ${
      isActive ? "text-blue-700 font-semibold" : "text-slate-600"
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-slate-100 bg-white">
      <Container>
        <nav className="flex h-20 items-center justify-between">

          <Link to="/" className="flex items-center gap-2">
            <Building2 className="text-blue-700" size={30} />

            <span className="text-2xl font-bold text-slate-900">
              Prop<span className="text-blue-700">Nexa</span>
            </span>
          </Link>

          <div className="hidden items-center gap-8 md:flex">
            <NavLink to="/" className={navLinkClass}>
              Home
            </NavLink>

            <NavLink to="/properties" className={navLinkClass}>
              Properties
            </NavLink>

            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
          </div>

          <Button>Get Started</Button>

        </nav>
      </Container>
    </header>
  );
}

export default Navbar;
