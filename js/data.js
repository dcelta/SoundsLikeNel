export const BRAND = {
  name: "Sounds Like Nel",
  domain: "soundslikenel.com",
  location: "London, UK"
};

export const PHOTOS = {
  instruments: {
    src: "assets/images/SoundBowls.jpg",
    alt: "Crystal and Himalayan singing bowls used during Sounds Like Nel sessions",
    caption: "Crystal & Himalayan singing bowls for deep acoustic rest"
  },
  portrait: {
    src: "assets/images/NelPortrait.jpg",
    alt: "Nel, certified Yoga Sound practitioner in London",
    caption: "Nel — Yoga Sound practitioner & evening/weekend host in London"
  }
};

export const INSTRUCTOR = {
  name: "Nel",
  headline: "Certified Yoga Sound Practitioner in London",
  bio: "By day I work as an engineer; in the evenings and on weekends I hold space as an accredited Yoga Sound practitioner. My sessions bridge gentle restorative movement with the acoustics of crystal and Himalayan singing bowls—helping busy minds downshift after work.",
  credentials: [
    "Certified Yoga Sound Practitioner (Accredited Training)",
    "Restorative Movement & Breath-Led Relaxation",
    "Insured UK Sound & Yoga Practitioner",
    "Evidence-Informed Acoustic & Nervous System Focus"
  ]
};

export const OFFERINGS = [
  {
    title: "1-to-1 Evening Sound Reset",
    duration: "60 mins",
    tag: "Individual • In-Person or Online",
    description: "A private, tailored sound therapy session designed around your stress, sleep, or recovery needs after a demanding workday."
  },
  {
    title: "After-Work Group Sound Bath",
    duration: "75 mins",
    tag: "Small Group • Weekday Evenings",
    description: "Intimate London studio sessions combining guided breathwork with crystal bowls, chimes, and gong resonance."
  },
  {
    title: "Sunday Evening Unwind",
    duration: "90 mins",
    tag: "Small Group • Weekends",
    description: "Gentle floor-based restorative yoga followed by an extended sound immersion to prepare for the week ahead."
  },
  {
    title: "Private Group & Team Sessions",
    duration: "Custom",
    tag: "Bespoke • London & Online",
    description: "Private sound baths for small gatherings, birthdays, or workplace engineering and creative teams."
  }
];

export const INITIAL_SCHEDULE = [
  {
    id: "nel-201",
    type: "group",
    title: "After-Work Crystal Sound Bath",
    date: "Tue • 19:00 – 20:15",
    location: "London Studio (Location Confirmed on Booking)",
    pricingNote: "Introductory Rate",
    capacity: 10,
    bookedCount: 6
  },
  {
    id: "nel-202",
    type: "individual",
    title: "1-to-1 Evening Sound Reset",
    date: "Thu • 18:45 – 19:45",
    location: "London Practice Room or Online (Zoom)",
    pricingNote: "Introductory Rate",
    capacity: 1,
    bookedCount: 0
  },
  {
    id: "nel-203",
    type: "group",
    title: "Sunday Slow-Down: Restorative Yoga & Sound",
    date: "Sun • 17:30 – 19:00",
    location: "London Studio (Location Confirmed on Booking)",
    pricingNote: "Introductory Rate",
    capacity: 12,
    bookedCount: 9
  },
  {
    id: "nel-204",
    type: "individual",
    title: "1-to-1 Weekend Sound Immersion",
    date: "Sat • 11:00 – 12:00",
    location: "London Practice Room or Online (Zoom)",
    pricingNote: "Introductory Rate",
    capacity: 1,
    bookedCount: 0
  }
];