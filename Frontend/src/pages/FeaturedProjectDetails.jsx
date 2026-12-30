import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  MapPin,
  Home,
  Maximize,
  Tag,
  Info,
  ImageOff,
} from "lucide-react";
import Container from "../components/common/Container";
import Button from "../components/common/Button";
import { getFeaturedProjectBySlug } from "../data/featuredProjects";

const FeaturedProjectDetails = () => {
  const { slug } = useParams();
  const project = getFeaturedProjectBySlug(slug);
  const [imageBroken, setImageBroken] = useState(false);

  if (!project) {
    return (
      <div className="min-h-[65vh] bg-[#FFFFFF] py-24">
        <Container className="text-center">
          <h1 className="font-display text-3xl font-semibold text-[#252525]">
            Project Not Found
          </h1>
          <p className="mt-3 text-sm text-[#777777]">
            The requested featured reference project does not exist.
          </p>
          <div className="mt-7">
            <Link to="/">
              <Button>
                <ArrowLeft size={16} />
                Back to Home
              </Button>
            </Link>
          </div>
        </Container>
      </div>
    );
  }

  const isReady = project.status === "Ready to Move";

  return (
    <div className="min-h-screen bg-[#FFFFFF] pb-20">
      <div className="border-b border-[#E9E5DE] bg-[#F7F5F0] py-6">
        <Container>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#777777] transition hover:text-[#252525]"
          >
            <ArrowLeft size={15} />
            Back to Home
          </Link>
        </Container>
      </div>

      <Container className="pt-10">
        {/* Disclaimer Banner */}
        <div className="mb-8 flex items-start gap-3 rounded-xl border border-[#E9E5DE] bg-[#F2EEE6] px-5 py-4 text-sm text-[#252525]">
          <Info size={18} className="mt-0.5 shrink-0 text-[#B59A70]" />
          <p>
            <strong className="font-semibold">
              External Reference Development:
            </strong>{" "}
            This project is displayed purely as an external reference for
            exploration. It is not a PropNexa-verified or admin-approved
            listing. Please confirm current details directly on the original
            source website.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Large Project Image */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-[#E9E5DE] bg-[#F7F5F0]">
              {!imageBroken ? (
                <img
                  src={project.image}
                  alt={project.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImageBroken(true)}
                  className="aspect-[16/10] w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 text-[#777777]">
                  <ImageOff size={32} />
                  <span className="text-sm">Project image unavailable</span>
                </div>
              )}
            </div>
          </div>

          {/* Supplied Project Summary */}
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <span
                className={`inline-flex rounded-full border px-3.5 py-1 text-xs font-medium tracking-wide ${
                  isReady
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-[#E9E5DE] bg-[#F2EEE6] text-[#252525]"
                }`}
              >
                {project.status}
              </span>

              <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-[#252525] sm:text-4xl">
                {project.name}
              </h1>

              <p className="mt-2 flex items-center gap-2 text-sm text-[#777777]">
                <MapPin size={15} className="shrink-0 text-[#B59A70]" />
                {project.location}
              </p>

              <div className="mt-8 divide-y divide-[#E9E5DE] rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF]">
                <div className="flex items-center justify-between gap-4 px-5 py-4">
                  <span className="inline-flex items-center gap-2 text-sm text-[#777777]">
                    <Tag size={15} className="text-[#B59A70]" />
                    Price Range
                  </span>
                  <span className="text-right text-sm font-semibold text-[#252525]">
                    {project.price}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 px-5 py-4">
                  <span className="inline-flex items-center gap-2 text-sm text-[#777777]">
                    <Home size={15} className="text-[#B59A70]" />
                    Property Type
                  </span>
                  <span className="text-right text-sm font-medium text-[#252525]">
                    {project.type}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 px-5 py-4">
                  <span className="inline-flex items-center gap-2 text-sm text-[#777777]">
                    <Maximize size={15} className="text-[#B59A70]" />
                    Area Range
                  </span>
                  <span className="text-right text-sm font-medium text-[#252525]">
                    {project.area}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 px-5 py-4">
                  <span className="inline-flex items-center gap-2 text-sm text-[#777777]">
                    <MapPin size={15} className="text-[#B59A70]" />
                    Location
                  </span>
                  <span className="text-right text-sm font-medium text-[#252525]">
                    {project.location}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <Link to="/properties" className="block">
                <Button className="w-full py-3.5">
                  Browse PropNexa Verified Listings
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
};

export default FeaturedProjectDetails;
