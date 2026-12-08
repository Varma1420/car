/**
 * HUNTERZ CAR ACCESSORIES — Store Product Catalogue
 * Prices are in integer paise internally (e.g. ₹8,499 = 849900) and include 18% GST.
 * TODO: Confirm every product's price, stock count, and real product photo before launch.
 */

window.HUNTERZ_PRODUCTS = [
  {
    id: "dashcam-70mai-a400",
    name: "70mai Dash Cam A400 (Front + Rear, 2K)",
    brand: "70mai",
    category: "Audio & electronics",
    mrpPaise: 1099900,   // TODO: confirm price and stock
    pricePaise: 849900,  // TODO: confirm price and stock
    description: "Dual-channel 2K QHD front and 1080p rear dash cam with 145° wide angle, F2.0 night vision and 24-hour parking surveillance support.",
    image: "assets/images/products/dashcam-70mai-a400.png",
    stock: 6,
    featured: true,
    isAudio: false
  },
  {
    id: "dashcam-70mai-a510",
    name: "70mai A510 Dual Channel Dash Cam",
    brand: "70mai",
    category: "Audio & electronics",
    mrpPaise: 1499900,   // TODO: confirm price and stock
    pricePaise: 1229900, // TODO: confirm price and stock
    description: "Sony STARVIS 2 IMX675 sensor with 1944P HDR front recording, rear camera, built-in GPS and ADAS driver alerts.",
    image: "assets/images/products/dashcam-70mai-a510.png",
    stock: 4,
    featured: false,
    isAudio: false
  },
  {
    id: "speaker-pioneer-ts-a1670f",
    name: "Pioneer TS-A1670F 6.5\" 3-Way Coaxial Speakers",
    brand: "Pioneer",
    category: "Audio & electronics",
    mrpPaise: 650000,    // TODO: confirm price and stock
    pricePaise: 450000,  // TODO: confirm price and stock
    description: "6.5-inch 3-way coaxial speaker pair rated at 320W peak (70W RMS) with carbon and mica reinforced IMPP cone for clean mids and crisp highs.",
    image: "assets/images/products/speaker-pioneer-ts-a1670f.png",
    stock: 8,
    featured: true,
    isAudio: true
  },
  {
    id: "speaker-audison-apk-165",
    name: "Audison Prima APK 165 6.5\" Component Speaker Kit",
    brand: "Audison",
    category: "Audio & electronics",
    mrpPaise: 2600000,   // TODO: confirm price and stock
    pricePaise: 2200000, // TODO: confirm price and stock
    description: "Two-way 6.5-inch component system (300W peak / 100W RMS) with Tetolon dome tweeters and dedicated crossovers engineered for OEM upgrades.",
    image: "assets/images/products/speaker-audison-apk-165.jpg",
    stock: 3,
    featured: false,
    isAudio: true
  },
  {
    id: "care-armor-all-protectant-500",
    name: "Armor All Original Protectant, 500 ml",
    brand: "Armor All",
    category: "Car care",
    mrpPaise: 79900,     // TODO: confirm price and stock
    pricePaise: 65000,   // TODO: confirm price and stock
    description: "Non-greasy UV protectant for dashboards, vinyl door trims and rubber seals that guards against fading and cracking.",
    image: "assets/images/products/care-armor-all-protectant-500.png",
    stock: 15,
    featured: true,
    isAudio: false
  },
  {
    id: "care-meguiars-gold-class-473",
    name: "Meguiar's Gold Class Car Wash Shampoo & Conditioner, 473 ml",
    brand: "Meguiar's",
    category: "Car care",
    mrpPaise: 149900,    // TODO: confirm price and stock
    pricePaise: 119900,  // TODO: confirm price and stock
    description: "Rich, pH-balanced foaming shampoo and conditioner that lifts road grime gently while preserving wax and ceramic sealants.",
    image: "assets/images/products/care-meguiars-gold-class-473.jpg",
    stock: 10,
    featured: false,
    isAudio: false
  },
  {
    id: "wiper-bosch-aerotwin-pair",
    name: "Bosch Aerotwin Wiper Blades (Pair)",
    brand: "Bosch",
    category: "Car care",
    mrpPaise: 180000,    // TODO: confirm price and stock
    pricePaise: 145000,  // TODO: confirm price and stock
    description: "Frameless flat-blade wiper pair with dual-compound rubber and aerodynamic spoiler for streak-free wiping at highway speeds.",
    image: "assets/images/products/wiper-bosch-aerotwin-pair.jpg",
    stock: 12,
    featured: true,
    isAudio: false
  },
  {
    id: "utility-black-decker-adv1200",
    name: "Black+Decker ADV1200 12 V Car Vacuum Cleaner",
    brand: "Black+Decker",
    category: "Utility",
    mrpPaise: 320000,    // TODO: confirm price and stock
    pricePaise: 249900,  // TODO: confirm price and stock
    description: "Compact 12 V car socket vacuum with cyclonic action, 5 m cable, crevice nozzle and brush attachment for cabin floors and seats.",
    image: "assets/images/products/utility-black-decker-adv1200.jpg",
    stock: 5,
    featured: false,
    isAudio: false
  },
  {
    id: "utility-bergmann-typhoon-inflator",
    name: "Bergmann Typhoon Digital Tyre Inflator, 12 V",
    brand: "Bergmann",
    category: "Utility",
    mrpPaise: 280000,    // TODO: confirm price and stock
    pricePaise: 219900,  // TODO: confirm price and stock
    description: "Heavy-duty metal-cylinder 12 V digital tyre inflator with auto shut-off, backlit pressure gauge and braided air hose.",
    image: "assets/images/products/utility-bergmann-typhoon-inflator.jpg",
    stock: 7,
    featured: false,
    isAudio: false
  },
  {
    id: "utility-godrej-aer-twist",
    name: "Godrej aer Twist Car Freshener",
    brand: "Godrej",
    category: "Utility",
    mrpPaise: 22500,     // TODO: confirm price and stock
    pricePaise: 17500,   // TODO: confirm price and stock
    description: "Spill-proof gel car air freshener with adjustable twist cap for long-lasting cabin fragrance.",
    image: "assets/images/products/utility-godrej-aer-twist.jpg",
    stock: 20,
    featured: false,
    isAudio: false
  }
];
