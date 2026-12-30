export const FEATURED_PROJECTS = [
  {
    slug: "universal-city",
    id: "universal-city",
    name: "Universal City",
    image:
      "https://dynamic.realestateindia.com/proj_images/wh2/project56798/projGal-1.jpg",
    status: "Upcoming Projects",
    location: "Amer, Jaipur",
    type: "Residential Plots",
    area: "51 - 2000 Sq. Yards",
    price: "₹16.30 Lac - ₹6.85 Cr.",
    url: "https://www.realestateindia.com/projects/universal-city-by-rajbhoomi-buildestate-in-amer-jaipur-pjid-56798/",
  },
  {
    slug: "sanjeevni-sangam-city",
    id: "sanjeevni-sangam-city",
    name: "Sanjeevni Sangam City",
    image:
      "https://dynamic.realestateindia.com/proj_images/wh2/project57054/projGal-5.jpg",
    status: "Upcoming Projects",
    location: "Tonk Road, Jaipur",
    type: "Residential Plots",
    area: "53 - 500 Sq. Yards",
    price: "₹13.25 Lac - ₹1.25 Cr.",
    url: "https://www.realestateindia.com/projects/sanjeevni-sangam-city-by-sanjeevni-buildhome-in-tonk-road-jaipur-pjid-57054/",
  },
  {
    slug: "m3m-antalya-hills",
    id: "m3m-antalya-hills",
    name: "M3M Antalya Hills",
    image:
      "https://dynamic.realestateindia.com/proj_images/wh2/project40869/proj_img-40869_1.jpg",
    status: "Upcoming Projects",
    location: "Sector 79, Gurgaon",
    type: "2, 2.5, 3, 3.5, 4 BHK Builder Floors",
    area: "Up to 2,800 Sq.ft.",
    price: "₹16 Lac - ₹11.11 Cr.",
    url: "https://www.realestateindia.com/projects/m3m-antalya-hills-by-m3m-india-ltd-in-sector-79-gurgaon-pjid-40869/",
  },
  {
    slug: "chandrodaya-kutir",
    id: "chandrodaya-kutir",
    name: "Chandrodaya Kutir",
    image:
      "https://dynamic.realestateindia.com/proj_images/wh2/project52826/projGal-11.jpg",
    status: "Ready to Move",
    location: "NH-19, Vrindavan",
    type: "Residential Plots",
    area: "60 - 125 Sq. Yards",
    price: "₹16.80 - ₹35 Lac.",
    url: "https://www.realestateindia.com/projects/chandrodaya-kutir-by-vrindavan-property-in-in-nh-19-vrindavan-pjid-52826/",
  },
  {
    slug: "hero-homes",
    id: "hero-homes",
    name: "Hero Homes",
    image:
      "https://dynamic.realestateindia.com/proj_images/wh2/project14446/proj_img-14446_1.jpg",
    status: "Upcoming Projects",
    location: "Sector 88, Mohali",
    type: "2, 2.5, 3, 4 BHK Flats",
    area: "1095 - 3153 Sq.ft.",
    price: "₹46.48 Lac - ₹3.84 Cr.",
    url: "https://www.realestateindia.com/projects/hero-homes-by-hero-realty-private-limited-in-sector-88-mohali-pjid-14446/",
  },
];

export const getFeaturedProjectBySlug = (slug) =>
  FEATURED_PROJECTS.find((p) => p.slug === slug) || null;
