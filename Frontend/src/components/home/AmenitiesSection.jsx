import {
  Car,
  ArrowUpDown,
  ShieldCheck,
  Dumbbell,
  Waves,
  Trees,
  Zap,
  Wifi,
  Building2,
  Footprints,
  UtensilsCrossed,
  TreePine,
  Store,
  Bike,
  Smile,
} from "lucide-react";
import Container from "../common/Container";

const AMENITIES = [
  // First 9 Amenities
  { id: "parking", label: "Parking", Icon: Car },
  { id: "lift", label: "Lift", Icon: ArrowUpDown },
  { id: "security", label: "Security", Icon: ShieldCheck },
  { id: "gym", label: "Gym", Icon: Dumbbell },
  { id: "swimming-pool", label: "Swimming Pool", Icon: Waves },
  { id: "garden", label: "Garden", Icon: Trees },
  { id: "power-backup", label: "Power Backup", Icon: Zap },
  { id: "wifi", label: "Wi-Fi", Icon: Wifi },
  { id: "clubhouse", label: "Clubhouse", Icon: Building2 },
  // Additional 6 Amenities
  { id: "jogging-tracks", label: "Jogging & Walking Tracks", Icon: Footprints },
  { id: "picnic-areas", label: "Picnic Areas", Icon: UtensilsCrossed },
  { id: "green-parks", label: "Green Parks", Icon: TreePine },
  { id: "retail-hubs", label: "Retail & F&B Hubs", Icon: Store },
  { id: "bicycle-tracks", label: "Bicycle Tracks", Icon: Bike },
  { id: "kids-play-areas", label: "Kids Play Areas", Icon: Smile },
];

function AmenitiesSection() {
  return (
    <section
      id="amenities"
      aria-labelledby="amenities-heading"
      className="border-t border-[#E9E5DE] bg-[#F7F5F0] py-16 sm:py-20"
    >
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#B59A70]">
            Curated Comforts
          </p>
          <h2
            id="amenities-heading"
            className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#252525] sm:text-4xl"
          >
            Amenities
          </h2>
          <p className="mt-2 text-sm text-[#777777]">
            Thoughtfully designed lifestyle, wellness, and community conveniences
            featured across modern residences.
          </p>
        </div>

        {/* Desktop: 5 columns x 3 rows | Tablet: 3 columns | Mobile: 2 columns */}
        <ul className="mt-10 grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-5">
          {AMENITIES.map(({ id, label, Icon }) => (
            <li
              key={id}
              className="group flex flex-col items-center justify-center rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-5 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B59A70] hover:shadow-sm"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#F2EEE6] text-[#B59A70] transition-colors duration-200 group-hover:border-[#B59A70] group-hover:bg-[#B59A70] group-hover:text-white">
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="mt-3 text-xs font-medium leading-snug text-[#252525] sm:text-sm">
                {label}
              </span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

export default AmenitiesSection;
