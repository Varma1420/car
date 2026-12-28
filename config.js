/**
 * HUNTERZ CAR ACCESSORIES — Site & Store Configuration
 * All section heights, frame paths/counts, services, pricing, coupons,
 * shipping rules, payment demo config, and contact details live here.
 */

window.HUNTERZ_CONFIG = {
  brand: {
    name: "Hunterz Car Accessories",
    shortName: "HUNTERZ",
    tagline: "Car Accessories · Vijayawada",
    logoPath: "assets/logo/hunterz-logo.png",
    copyright: "Copyright © 2026 Hunterz Car Accessories."
  },

  // Scroll-scrubbed frame sequences
  frames: {
    mobileBreakpoint: 768,
    preloadBatchHero: 16, // Load initial b1 frames + pinned anchors across v1 & v2 before revealing home page
    hero: {
      videoSrc: "v1.mp4",
      videoSrc2: "v2.mp4",
      poster: "b1/ezgif-frame-001.jpg",
      poster2: "b2/ezgif-frame-001.jpg",
      count: 433,
      bridgeFrames: 18,
      b1ActiveEnd: 232,
      pullBackEndB2: 64,
      clips: [
        { dir: "b1", count: 240, prefix: "ezgif-frame-", pad: 3, ext: "jpg" },
        { dir: "b2", count: 193, prefix: "ezgif-frame-", pad: 3, ext: "jpg" }
      ]
    },
    dismantle: {
      videoSrc: "c1.mp4",
      poster: "f1/ezgif-frame-001.jpg",
      count: 174,
      desktopDir: "f1",
      mobileDir: "f1",
      prefix: "ezgif-frame-",
      pad: 3,
      ext: "jpg",
      reverse: false
    }
  },

  // Pinned section heights & chapter scroll ranges (0..1)
  sections: {
    heroHeightVh: 720,
    dismantleHeightVh: 420,
    heroFadeOutStart: 0.94,
    // Dismantle callouts appear sequentially after 70% progress
    dismantleCalloutsStart: 0.70,
    // Coordinates are percentages of the rendered wheel frame canvas (desktop stage)
    dismantleCallouts: [
      {
        id: "tyre",
        label: "TYRE",
        text: "Premium tyres, fitted and balanced",
        dotX: 15,
        dotY: 58,
        labelX: 5,
        labelY: 82
      },
      {
        id: "alloy",
        label: "ALLOY",
        text: "Alloy wheels in sizes and finishes for your car",
        dotX: 56,
        dotY: 24,
        labelX: 46,
        labelY: 11
      },
      {
        id: "brakes",
        label: "BRAKES",
        text: "Disc and caliper upgrades",
        dotX: 88,
        dotY: 46,
        labelX: 73,
        labelY: 21
      },
      {
        id: "alignment",
        label: "ALIGNMENT",
        text: "Precision wheel alignment after every fitting",
        dotX: 70,
        dotY: 50,
        labelX: 66,
        labelY: 82
      }
    ]
  },

  // Scroll-driven two-part cinematic hero transformation (v1.mp4/b1 -> v2.mp4/b2)
  heroShowcase: {
    videoSrc: "v1.mp4",
    videoSrc2: "v2.mp4",
    poster: "b1/ezgif-frame-001.jpg",
    poster2: "b2/ezgif-frame-001.jpg",
    stages: [
      {
        id: "01",
        code: "HUNTERZ STUDIO · VIJAYAWADA",
        taglineLead: "DRIVE IN STOCK.",
        taglineAccent: "LEAVE UNFORGETTABLE.",
        align: "left",
        start: 0.00,
        peakStart: 0.00,
        peakEnd: 0.20,
        end: 0.26,
        line1: "DRIVE IN STOCK.",
        accent: "LEAVE UNFORGETTABLE.",
        inline: true,
        subcopy: "Scroll to follow the complete Hunterz transformation.",
        showHeroCtas: true
      },
      {
        id: "02",
        code: "CUSTOMIZATION IN PROGRESS",
        taglineLead: "BEHIND CLOSED DOORS.",
        taglineAccent: "PRECISION TAKES OVER.",
        align: "left",
        start: 0.30,
        peakStart: 0.34,
        peakEnd: 0.46,
        end: 0.52,
        line1: "BEHIND CLOSED DOORS.",
        accent: "PRECISION TAKES OVER.",
        inline: true,
        subcopy: "Off-road armor, lighting, alloys, PPF & bespoke upgrades.",
        showHeroCtas: false
      },
      {
        id: "03",
        code: "THE REVEAL",
        taglineLead: "LIGHTS ON.",
        taglineAccent: "CRAFTED TO COMMAND.",
        align: "left",
        start: 0.56,
        peakStart: 0.60,
        peakEnd: 0.70,
        end: 0.76,
        line1: "LIGHTS ON.",
        accent: "CRAFTED TO COMMAND.",
        inline: true,
        subcopy: "Every detail engineered to stand apart on every road.",
        showHeroCtas: false
      },
      {
        id: "04",
        code: "BUILT BY HUNTERZ",
        taglineLead: "YOUR CAR.",
        taglineAccent: "YOUR SIGNATURE.",
        align: "left",
        start: 0.80,
        peakStart: 0.84,
        peakEnd: 1.00,
        end: 1.00,
        line1: "BUILT BY HUNTERZ.",
        accent: "OWN EVERY ROAD.",
        inline: true,
        subcopy: "Visit our Vijayawada studio or shop curated accessories nationwide.",
        showHeroCtas: true
      }
    ],
    bookingPackages: [
      {
        id: "detailing",
        name: "Car Detailing",
        tag: "DEEP DECON & POLISH",
        hatchSedan: "from ₹2,500",
        suvPickup: "from ₹4,000"
      },
      {
        id: "ceramic",
        name: "Ceramic Coating",
        tag: "HYDROPHOBIC GLOSS SHIELD",
        hatchSedan: "from ₹12,000",
        suvPickup: "from ₹18,000"
      },
      {
        id: "ppf",
        name: "Paint Protection Film (PPF)",
        tag: "SELF-HEALING ARMOR",
        hatchSedan: "from ₹55,000",
        suvPickup: "from ₹85,000"
      },
      {
        id: "makeover",
        name: "Full Studio Build",
        tag: "DETAIL + PROTECTION + MODS",
        hatchSedan: "from ₹25,000",
        suvPickup: "from ₹60,000"
      }
    ]
  },

  // Real studio images
  images: {
    shopfront: "assets/images/shopfront.jpg"
  },

  // All 13 studio services (01-08 featured in hover accordion, 09-13 in "And more" list)
  services: [
    {
      num: "01",
      id: "ppf",
      featured: true,
      name: "Paint Protection Film (PPF)",
      category: "PROTECTION",
      description: "Self-healing film against scratches, stone chips and fading.",
      startingFrom: "from ₹55,000",
      suits: "ALL VEHICLES",
      // Real photo from hunterzcaraccessories.com
      image: "assets/images/services/ppf-pro.jpg",
      alt: "Gloved detailing professional applying transparent paint protection film with a squeegee at Hunterz Car Accessories"
    },
    {
      num: "02",
      id: "ceramic",
      featured: true,
      name: "Ceramic Coating",
      category: "PROTECTION",
      description: "Long-lasting gloss and hydrophobic protection.",
      startingFrom: "from ₹12,000",
      suits: "NEW & USED CARS",
      // Real photo from hunterzcaraccessories.com
      image: "assets/images/services/ceramic-pro.jpg",
      alt: "Detailing specialist applying ceramic coating with a microfiber applicator block onto glossy black paintwork at Hunterz Car Accessories"
    },
    {
      num: "03",
      id: "alloys",
      featured: true,
      name: "Alloy Wheels & Tyres",
      category: "STYLE & PERFORMANCE",
      description: "Premium wheels and tyres with fitting and wheel alignment.",
      startingFrom: "from ₹20,000",
      suits: "HATCH · SEDAN · SUV",
      // Real photo from hunterzcaraccessories.com
      image: "assets/images/services/alloys-pro.jpg",
      alt: "Forged satin-black diamond-cut alloy wheel with performance tyre, drilled brake rotor and burnt-orange caliper at Hunterz Car Accessories"
    },
    {
      num: "04",
      id: "4x4",
      featured: true,
      name: "4×4 Modification",
      category: "OFF-ROAD",
      description: "Suspension, bumpers, lighting and off-road upgrades.",
      startingFrom: "from ₹60,000",
      suits: "4×4 & PICKUPS",
      // Real photo from hunterzcaraccessories.com
      image: "assets/images/services/4x4-pro.jpg",
      alt: "Modified lifted matte-black 4x4 pickup with steel winch bullbar, snorkel, roof LED bar and mud-terrain tyres at Hunterz Car Accessories"
    },
    {
      num: "05",
      id: "interior",
      featured: true,
      name: "Interior Upgrades",
      category: "COMFORT",
      description: "Seat covers, steering and cabin customization.",
      startingFrom: "from ₹8,000",
      suits: "CUSTOM CABINS",
      // Real photo from hunterzcaraccessories.com
      image: "assets/images/services/interior.png",
      alt: "Custom leather interior and steering upgrade at Hunterz Car Accessories"
    },
    {
      num: "06",
      id: "accessories",
      featured: true,
      name: "Car Accessories",
      category: "ACCESSORIES",
      description: "Everyday and premium accessories.",
      startingFrom: "from ₹500",
      suits: "ALL MAKES",
      // Studio showcase photography
      image: "assets/images/services/accessories-pro.jpg",
      alt: "Curated automotive accessories including Android infotainment screen, LED projector lights, component car audio speakers, sport steering wheel and 7D mats at Hunterz Car Accessories",
      shopLink: "#/shop",
      shopLinkLabel: "Shop accessories online →"
    },
    {
      num: "07",
      id: "thar",
      featured: true,
      name: "Thar Mods",
      category: "CUSTOM BUILDS",
      description: "Complete customization packages for the Mahindra Thar.",
      startingFrom: "from ₹30,000",
      suits: "MAHINDRA THAR",
      // Studio showcase photography
      image: "assets/images/services/thar-pro.jpg",
      alt: "Custom stealth-black modified Mahindra Thar with off-road steel bumper, LED halo headlamps, winch, snorkel, roof light bar and deep-dish alloy wheels at Hunterz Car Accessories"
    },
    {
      num: "08",
      id: "soundproofing",
      featured: true,
      name: "Sound Proofing",
      category: "COMFORT",
      description: "Insulation for a quieter, calmer cabin.",
      startingFrom: "from ₹10,000",
      suits: "DOORS & CABIN",
      // Real photo from hunterzcaraccessories.com
      image: "assets/images/services/soundproofing.png",
      alt: "Acoustic sound proofing insulation installed at Hunterz Car Accessories"
    },
    {
      num: "09",
      id: "audio",
      featured: false,
      name: "Premium Car Audio",
      category: "AUDIO",
      description: "Speakers, amplifiers, subwoofers and head units from Pioneer, Hertz, Blaupunkt and Audison.",
      startingFrom: "from ₹15,000",
      suits: "ALL VEHICLES"
    },
    {
      num: "10",
      id: "lighting",
      featured: false,
      name: "Lighting Upgrades",
      category: "LIGHTING",
      description: "Headlight, fog light and accent lighting for better visibility and style.",
      startingFrom: "from ₹3,000",
      suits: "ALL VEHICLES"
    },
    {
      num: "11",
      id: "alignment",
      featured: false,
      name: "Wheel Alignment",
      category: "PRECISION",
      description: "Computerised alignment and balancing for straight, even wear.",
      startingFrom: "from ₹800",
      suits: "ALL VEHICLES"
    },
    {
      num: "12",
      id: "performance",
      featured: false,
      name: "Performance Upgrades",
      category: "PERFORMANCE",
      description: "Intake, exhaust and tuning upgrades, recommended per vehicle.",
      startingFrom: "on enquiry",
      suits: "BY VEHICLE"
    },
    {
      num: "13",
      id: "detailing",
      featured: false,
      name: "Car Detailing",
      category: "DETAILING",
      description: "Deep interior and exterior cleaning, polish and finishing.",
      startingFrom: "from ₹2,500",
      suits: "ALL VEHICLES"
    }
  ],

  // Pricing table (TODO: confirm real rates before launch)
  pricing: [
    // TODO: confirm real rates
    { service: "Paint Protection Film (full body)", hatchSedan: "from ₹55,000", suvPickup: "from ₹85,000" },
    { service: "Ceramic Coating", hatchSedan: "from ₹12,000", suvPickup: "from ₹18,000" },
    { service: "Alloy Wheels (set of 4)", hatchSedan: "from ₹20,000", suvPickup: "from ₹40,000" },
    { service: "Tyres (set of 4)", hatchSedan: "from ₹18,000", suvPickup: "from ₹32,000" },
    { service: "Wheel Alignment & Balancing", hatchSedan: "from ₹800", suvPickup: "from ₹1,200" },
    { service: "4×4 Modification", hatchSedan: "from ₹25,000", suvPickup: "from ₹60,000" },
    { service: "Interior Upgrades (seat covers)", hatchSedan: "from ₹8,000", suvPickup: "from ₹15,000" },
    { service: "Car Accessories", hatchSedan: "from ₹500", suvPickup: "from ₹500" },
    { service: "Premium Car Audio System", hatchSedan: "from ₹15,000", suvPickup: "from ₹25,000" },
    { service: "Lighting Upgrades", hatchSedan: "from ₹3,000", suvPickup: "from ₹5,000" },
    { service: "Performance Upgrades", hatchSedan: "on enquiry", suvPickup: "on enquiry" },
    { service: "Car Detailing", hatchSedan: "from ₹2,500", suvPickup: "from ₹4,000" },
    { service: "Thar Mods package", hatchSedan: "not applicable", suvPickup: "from ₹30,000" },
    { service: "Sound Proofing (full cabin)", hatchSedan: "from ₹10,000", suvPickup: "from ₹18,000" }
  ],

  // Real studio contact details
  contact: {
    phoneDisplay: "+91 99598 95500",
    phoneTel: "+919959895500",
    whatsappNumber: "919959895500",
    email: "hunterzvijaywada@gmail.com",
    address: "Polyclinic Rd, beside Dhanalakshmi Bank, Municipal Employees Colony, Acharya Ranga Nagar, Vijayawada, Andhra Pradesh 520010",
    cityTag: "VIJAYAWADA · ANDHRA PRADESH",
    // TODO: add the opening time and weekly days once confirmed
    hours: "Open · Closes 9 PM",
    // Replace with exact Google Maps pin URL when available
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Hunterz+Car+Accessories,+Polyclinic+Rd,+Acharya+Ranga+Nagar,+Vijayawada+520010"
  },

  // Online store shipping, GST, coupons & checkout settings
  store: {
    currencySymbol: "₹",
    gstRate: 0.18, // Prices include 18% GST
    shipping: {
      freeAbovePaise: 200000, // Free delivery above ₹2,000
      flatFeePaise: 9900,     // ₹99 delivery below ₹2,000
      pickupFeePaise: 0
    },
    maxQtyPerLine: 10,
    // Set PAYMENT_MODE to "live" after integrating startRealPayment(order) with a backend
    PAYMENT_MODE: "demo",
    // Set DEMO_SIMULATE_FAILURE to true to test the failed payment + "Try again" flow
    DEMO_SIMULATE_FAILURE: false,
    DEMO_PROCESSING_MS: 2000,
    coupons: [
      // TODO: replace sample coupon codes with real promotional codes
      {
        code: "HUNTERZ10",
        type: "percent",
        value: 10,
        minOrder: 150000,    // ₹1,500 in paise
        maxDiscount: 100000, // ₹1,000 in paise
        expires: "2027-12-31",
        oncePerUser: false,
        requiresLogin: false,
        description: "10% off orders ₹1,500+ (up to ₹1,000)"
      },
      {
        code: "WELCOME5",
        type: "percent",
        value: 5,
        minOrder: 0,
        maxDiscount: 100000,
        expires: "2027-12-31",
        oncePerUser: true,
        requiresLogin: true,
        description: "5% off your first order (account required)"
      },
      {
        code: "FLAT300",
        type: "flat",
        value: 30000,        // ₹300 in paise
        minOrder: 300000,    // ₹3,000 in paise
        maxDiscount: 30000,
        expires: "2027-12-31",
        oncePerUser: false,
        requiresLogin: false,
        description: "Flat ₹300 off orders ₹3,000+"
      }
    ],
    upiApps: ["Google Pay", "PhonePe", "Paytm", "BHIM"],
    popularBanks: [
      "SBI",
      "HDFC Bank",
      "ICICI Bank",
      "Axis Bank",
      "Kotak Mahindra Bank",
      "Canara Bank",
      "Bank of Baroda",
      "Union Bank of India",
      "Indian Bank",
      "Punjab National Bank"
    ],
    otherBanks: [
      "IDFC FIRST Bank",
      "IndusInd Bank",
      "Yes Bank",
      "Federal Bank",
      "Karur Vysya Bank",
      "City Union Bank",
      "Andhra Pragathi Grameena Bank",
      "Central Bank of India",
      "UCO Bank"
    ],
    indianStates: [
      "Andhra Pradesh",
      "Arunachal Pradesh",
      "Assam",
      "Bihar",
      "Chhattisgarh",
      "Goa",
      "Gujarat",
      "Haryana",
      "Himachal Pradesh",
      "Jharkhand",
      "Karnataka",
      "Kerala",
      "Madhya Pradesh",
      "Maharashtra",
      "Manipur",
      "Meghalaya",
      "Mizoram",
      "Nagaland",
      "Odisha",
      "Punjab",
      "Rajasthan",
      "Sikkim",
      "Tamil Nadu",
      "Telangana",
      "Tripura",
      "Uttar Pradesh",
      "Uttarakhand",
      "West Bengal",
      "Andaman and Nicobar Islands",
      "Chandigarh",
      "Dadra and Nagar Haveli and Daman and Diu",
      "Delhi",
      "Jammu and Kashmir",
      "Ladakh",
      "Lakshadweep",
      "Puducherry"
    ]
  }
};
