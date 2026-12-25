
import { Building2 } from "lucide-react";
import Container from "../common/Container";

function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white py-8">
      <Container>
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">

          <div className="flex items-center gap-2">
            <Building2 className="text-blue-700" size={24} />

            <span className="text-xl font-bold text-slate-900">
              Prop<span className="text-blue-700">Nexa</span>
            </span>
          </div>

          <p className="text-sm text-slate-500">
            © 2026 PropNexa. All rights reserved.
          </p>

        </div>
      </Container>
    </footer>
  );
}

export default Footer;
